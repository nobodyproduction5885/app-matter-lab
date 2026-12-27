fn persist_workspace(
    connection: &mut Connection,
    workspace: &WorkspaceData,
    migrated_legacy: bool,
    backup: Option<(&str, &str)>,
) -> Result<WorkspaceWriteReceipt, String> {
    let saved_at = sqlite_now(connection)?;
    let transaction = connection
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(|error| format!("Could not begin the workspace transaction: {error}"))?;

    if let Some((source_key, source_json)) = backup {
        let parsed: Value = serde_json::from_str(source_json)
            .map_err(|error| format!("Legacy workspace backup is not valid JSON: {error}"))?;
        if !parsed.is_object() {
            return Err("Legacy workspace backup must be a JSON object.".into());
        }
        let workspace_json = serde_json::to_string(workspace)
            .map_err(|error| format!("Could not encode the normalized migration backup: {error}"))?;
        transaction
            .execute(
                "INSERT OR IGNORE INTO migration_backups (source_key, source_json, workspace_json, imported_at) VALUES (?1, ?2, ?3, ?4)",
                params![source_key, source_json, workspace_json, saved_at],
            )
            .map_err(|error| format!("Could not create the legacy workspace backup: {error}"))?;
    }

    write_workspace(&transaction, workspace, &saved_at)?;
    let verified = read_workspace(&transaction)?
        .ok_or_else(|| "Workspace verification returned no record.".to_string())?;
    if verified != *workspace {
        return Err("Workspace verification failed; the transaction was rolled back.".into());
    }
    transaction
        .commit()
        .map_err(|error| format!("Could not commit the workspace transaction: {error}"))?;

    Ok(WorkspaceWriteReceipt {
        backend: "tauri-sqlite",
        schema_version: workspace.schema_version,
        saved_at,
        favorite_count: workspace.favorites.len(),
        experiment_count: workspace.experiments.len(),
        migrated_legacy,
    })
}

#[tauri::command]
pub fn workspace_load(store: State<'_, WorkspaceStore>) -> Result<Option<WorkspaceData>, String> {
    let connection = store.open()?;
    read_workspace(&connection)
}

#[tauri::command]
pub fn workspace_save(
    store: State<'_, WorkspaceStore>,
    workspace: WorkspaceData,
) -> Result<WorkspaceWriteReceipt, String> {
    let mut connection = store.open()?;
    persist_workspace(&mut connection, &workspace, false, None)
}

#[tauri::command]
pub fn workspace_import_legacy(
    store: State<'_, WorkspaceStore>,
    workspace: WorkspaceData,
    source_key: String,
    source_json: String,
) -> Result<WorkspaceWriteReceipt, String> {
    let mut connection = store.open()?;
    if let Some(existing) = read_workspace(&connection)? {
        if existing != workspace {
            return Err("Native workspace already contains different data; legacy migration was not applied.".into());
        }
        return Ok(WorkspaceWriteReceipt {
            backend: "tauri-sqlite",
            schema_version: existing.schema_version,
            saved_at: sqlite_now(&connection)?,
            favorite_count: existing.favorites.len(),
            experiment_count: existing.experiments.len(),
            migrated_legacy: false,
        });
    }
    persist_workspace(
        &mut connection,
        &workspace,
        true,
        Some((&source_key, &source_json)),
    )
}

#[tauri::command]
pub fn workspace_reset(store: State<'_, WorkspaceStore>) -> Result<(), String> {
    let mut connection = store.open()?;
    let transaction = connection
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(|error| format!("Could not begin the workspace reset: {error}"))?;
    transaction
        .execute("DELETE FROM experiments", [])
        .map_err(|error| format!("Could not clear workspace experiments: {error}"))?;
    transaction
        .execute("DELETE FROM favorites", [])
        .map_err(|error| format!("Could not clear workspace favorites: {error}"))?;
    transaction
        .execute("DELETE FROM settings", [])
        .map_err(|error| format!("Could not clear workspace settings: {error}"))?;
    transaction
        .commit()
        .map_err(|error| format!("Could not commit the workspace reset: {error}"))?;
    Ok(())
}

#[tauri::command]
pub fn workspace_restore_latest_legacy_backup(
    store: State<'_, WorkspaceStore>,
) -> Result<Option<WorkspaceData>, String> {
    let mut connection = store.open()?;
    let source_json = connection
        .query_row(
            "SELECT workspace_json FROM migration_backups ORDER BY id DESC LIMIT 1",
            [],
            |row| row.get::<_, String>(0),
        )
        .optional()
        .map_err(|error| format!("Could not read the latest migration backup: {error}"))?;
    let Some(source_json) = source_json else {
        return Ok(None);
    };
    let workspace: WorkspaceData = serde_json::from_str(&source_json)
        .map_err(|error| format!("The latest normalized migration backup is invalid: {error}"))?;
    persist_workspace(&mut connection, &workspace, false, None)?;
    Ok(Some(workspace))
}

#[tauri::command]
pub fn workspace_diagnostics(
    store: State<'_, WorkspaceStore>,
) -> Result<WorkspaceDiagnostics, String> {
    let connection = store.open()?;
    let schema_version: i64 = connection
        .pragma_query_value(None, "user_version", |row| row.get(0))
        .map_err(|error| format!("Could not read workspace schema diagnostics: {error}"))?;
    let has_workspace = connection
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM settings WHERE singleton = 1)",
            [],
            |row| row.get::<_, i64>(0),
        )
        .map_err(|error| format!("Could not read workspace status: {error}"))?
        != 0;
    let favorite_count = connection
        .query_row("SELECT COUNT(*) FROM favorites", [], |row| row.get(0))
        .map_err(|error| format!("Could not count workspace favorites: {error}"))?;
    let experiment_count = connection
        .query_row("SELECT COUNT(*) FROM experiments", [], |row| row.get(0))
        .map_err(|error| format!("Could not count workspace experiments: {error}"))?;
    let backup_count = connection
        .query_row("SELECT COUNT(*) FROM migration_backups", [], |row| row.get(0))
        .map_err(|error| format!("Could not count workspace backups: {error}"))?;
    let size_bytes = fs::metadata(&store.path).map(|metadata| metadata.len()).unwrap_or(0);

    Ok(WorkspaceDiagnostics {
        backend: "tauri-sqlite",
        location: store.path.to_string_lossy().into_owned(),
        schema_version,
        has_workspace,
        favorite_count,
        experiment_count,
        backup_count,
        size_bytes,
    })
}
