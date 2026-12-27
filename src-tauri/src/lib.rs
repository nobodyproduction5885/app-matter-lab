mod workspace;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let store = match workspace::WorkspaceStore::initialize(app.handle()) {
                Ok(store) => store,
                Err(message) => workspace::WorkspaceStore::unavailable(message),
            };
            app.manage(store);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            workspace::workspace_load,
            workspace::workspace_save,
            workspace::workspace_import_legacy,
            workspace::workspace_reset,
            workspace::workspace_restore_latest_legacy_backup,
            workspace::workspace_diagnostics,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Matter Lab");
}
