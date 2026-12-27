struct NormalizedOutcomeMetadata<'a> {
    outcome_id: &'a str,
    category: &'a str,
    evidence_class: &'a str,
    model_id: &'a str,
    model_version: &'a str,
    confidence: &'a str,
    reversible: Option<i64>,
}

fn verify_outcome_projection(
    connection: &Connection,
    experiment_id: &str,
    outcome: &Value,
    metadata: NormalizedOutcomeMetadata<'_>,
) -> Result<(), String> {
    let expected_reversible = match outcome.get("reversible") {
        Some(Value::Bool(value)) => Some(if *value { 1 } else { 0 }),
        Some(Value::Null) => None,
        _ => return Err(format!("Experiment '{experiment_id}' outcome has invalid reversible metadata.")),
    };
    for (field, actual) in [
        ("id", metadata.outcome_id),
        ("category", metadata.category),
        ("evidenceClass", metadata.evidence_class),
        ("modelId", metadata.model_id),
        ("modelVersion", metadata.model_version),
        ("confidence", metadata.confidence),
    ] {
        let expected = required_string(outcome, field, "Experiment outcome")?;
        if expected != actual {
            return Err(format!(
                "Experiment '{experiment_id}' normalized outcome field '{field}' does not match outcome_json."
            ));
        }
    }
    if expected_reversible != metadata.reversible {
        return Err(format!(
            "Experiment '{experiment_id}' normalized reversible value does not match outcome_json."
        ));
    }

    let expected_steps = outcome
        .get("steps")
        .and_then(Value::as_array)
        .ok_or_else(|| format!("Experiment '{experiment_id}' outcome is missing steps."))?;
    let mut step_statement = connection
        .prepare("SELECT label, detail, at_minute FROM outcome_steps WHERE experiment_id = ?1 ORDER BY ordinal")
        .map_err(|error| format!("Could not prepare outcome-step verification: {error}"))?;
    let step_rows = step_statement
        .query_map([experiment_id], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, f64>(2)?,
            ))
        })
        .map_err(|error| format!("Could not read normalized outcome steps: {error}"))?;
    let mut actual_steps = Vec::new();
    for row in step_rows {
        actual_steps.push(row.map_err(|error| format!("Could not decode a normalized outcome step: {error}"))?);
    }
    if actual_steps.len() != expected_steps.len() {
        return Err(format!(
            "Experiment '{experiment_id}' normalized step count does not match outcome_json."
        ));
    }
    for (index, (label, detail, at_minute)) in actual_steps.iter().enumerate() {
        let expected = &expected_steps[index];
        let expected_label = required_string(expected, "label", "Outcome step")?;
        let expected_detail = required_string(expected, "detail", "Outcome step")?;
        let expected_minute = required_finite_number(expected, "atMinute", "Outcome step")?;
        if expected_label != label || expected_detail != detail || (expected_minute - at_minute).abs() > f64::EPSILON {
            return Err(format!(
                "Experiment '{experiment_id}' normalized step {index} does not match outcome_json."
            ));
        }
    }

    let expected_evidence = outcome
        .get("evidenceIds")
        .and_then(Value::as_array)
        .ok_or_else(|| format!("Experiment '{experiment_id}' outcome is missing evidenceIds."))?;
    let mut evidence_statement = connection
        .prepare("SELECT evidence_id FROM outcome_evidence WHERE experiment_id = ?1 ORDER BY ordinal")
        .map_err(|error| format!("Could not prepare outcome-evidence verification: {error}"))?;
    let evidence_rows = evidence_statement
        .query_map([experiment_id], |row| row.get::<_, String>(0))
        .map_err(|error| format!("Could not read normalized outcome evidence: {error}"))?;
    let mut actual_evidence = Vec::new();
    for row in evidence_rows {
        actual_evidence.push(row.map_err(|error| format!("Could not decode normalized outcome evidence: {error}"))?);
    }
    if actual_evidence.len() != expected_evidence.len() {
        return Err(format!(
            "Experiment '{experiment_id}' normalized evidence count does not match outcome_json."
        ));
    }
    for (index, actual) in actual_evidence.iter().enumerate() {
        let expected = expected_evidence[index]
            .as_str()
            .ok_or_else(|| format!("Experiment '{experiment_id}' evidence ID {index} is invalid."))?;
        if expected != actual {
            return Err(format!(
                "Experiment '{experiment_id}' normalized evidence {index} does not match outcome_json."
            ));
        }
    }
    Ok(())
}

fn read_workspace(connection: &Connection) -> Result<Option<WorkspaceData>, String> {
    let settings = connection
        .query_row(
            "SELECT schema_version, dataset_version, compare_left_id, compare_right_id, theme, last_entity_id FROM settings WHERE singleton = 1",
            [],
            |row| {
                Ok((
                    row.get::<_, u32>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                    row.get::<_, String>(3)?,
                    row.get::<_, String>(4)?,
                    row.get::<_, String>(5)?,
                ))
            },
        )
        .optional()
        .map_err(|error| format!("Could not read workspace settings: {error}"))?;

    let Some((schema_version, dataset_version, compare_left_id, compare_right_id, theme, last_entity_id)) = settings else {
        return Ok(None);
    };

    let mut favorite_statement = connection
        .prepare("SELECT entity_id FROM favorites ORDER BY ordinal")
        .map_err(|error| format!("Could not prepare the favorites query: {error}"))?;
    let favorite_rows = favorite_statement
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(|error| format!("Could not read workspace favorites: {error}"))?;
    let mut favorites = Vec::new();
    for favorite in favorite_rows {
        favorites.push(favorite.map_err(|error| format!("Could not decode a favorite: {error}"))?);
    }

    let stored_experiment_count: i64 = connection
        .query_row("SELECT COUNT(*) FROM experiments", [], |row| row.get(0))
        .map_err(|error| format!("Could not count stored experiments: {error}"))?;

    let mut experiment_statement = connection
        .prepare(
            "SELECT e.id, e.name, e.subject_entity_id, e.created_at, e.updated_at, e.dataset_version, e.notes, e.conditions_json,
                    o.outcome_id, o.category, o.evidence_class, o.model_id, o.model_version, o.confidence, o.reversible, o.outcome_json
             FROM experiments e
             JOIN experiment_outcomes o ON o.experiment_id = e.id
             ORDER BY e.ordinal",
        )
        .map_err(|error| format!("Could not prepare the experiment query: {error}"))?;
    let experiment_rows = experiment_statement
        .query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, String>(4)?,
                row.get::<_, String>(5)?,
                row.get::<_, String>(6)?,
                row.get::<_, String>(7)?,
                row.get::<_, String>(8)?,
                row.get::<_, String>(9)?,
                row.get::<_, String>(10)?,
                row.get::<_, String>(11)?,
                row.get::<_, String>(12)?,
                row.get::<_, String>(13)?,
                row.get::<_, Option<i64>>(14)?,
                row.get::<_, String>(15)?,
            ))
        })
        .map_err(|error| format!("Could not read workspace experiments: {error}"))?;
    let mut experiments = Vec::new();
    for row in experiment_rows {
        let (
            id,
            name,
            subject_entity_id,
            created_at,
            updated_at,
            experiment_dataset_version,
            notes,
            conditions_json,
            outcome_id,
            category,
            evidence_class,
            model_id,
            model_version,
            confidence,
            reversible,
            outcome_json,
        ) = row.map_err(|error| format!("Could not decode an experiment row: {error}"))?;
        let conditions = serde_json::from_str(&conditions_json)
            .map_err(|error| format!("Experiment '{id}' contains invalid conditions JSON: {error}"))?;
        let outcome = serde_json::from_str(&outcome_json)
            .map_err(|error| format!("Experiment '{id}' contains invalid outcome JSON: {error}"))?;
        verify_outcome_projection(
            connection,
            &id,
            &outcome,
            NormalizedOutcomeMetadata {
                outcome_id: &outcome_id,
                category: &category,
                evidence_class: &evidence_class,
                model_id: &model_id,
                model_version: &model_version,
                confidence: &confidence,
                reversible,
            },
        )?;
        experiments.push(ExperimentRecord {
            id,
            name,
            subject_entity_id,
            created_at,
            updated_at,
            dataset_version: experiment_dataset_version,
            conditions,
            outcome,
            notes,
        });
    }

    if experiments.len() as i64 != stored_experiment_count {
        return Err("Workspace corruption detected: one or more experiments are missing normalized outcome rows.".into());
    }

    let workspace = WorkspaceData {
        schema_version,
        dataset_version,
        favorites,
        experiments,
        compare_left_id,
        compare_right_id,
        theme,
        last_entity_id,
    };
    validate_workspace(&workspace)?;
    Ok(Some(workspace))
}

fn write_workspace(
    transaction: &Transaction<'_>,
    workspace: &WorkspaceData,
    saved_at: &str,
) -> Result<(), String> {
    validate_workspace(workspace)?;

    transaction
        .execute(
            "INSERT INTO settings (singleton, schema_version, dataset_version, theme, compare_left_id, compare_right_id, last_entity_id, updated_at)
             VALUES (1, ?1, ?2, ?3, ?4, ?5, ?6, ?7)
             ON CONFLICT(singleton) DO UPDATE SET
               schema_version = excluded.schema_version,
               dataset_version = excluded.dataset_version,
               theme = excluded.theme,
               compare_left_id = excluded.compare_left_id,
               compare_right_id = excluded.compare_right_id,
               last_entity_id = excluded.last_entity_id,
               updated_at = excluded.updated_at",
            params![
                workspace.schema_version,
                workspace.dataset_version,
                workspace.theme,
                workspace.compare_left_id,
                workspace.compare_right_id,
                workspace.last_entity_id,
                saved_at,
            ],
        )
        .map_err(|error| format!("Could not write workspace settings: {error}"))?;

    transaction
        .execute("DELETE FROM favorites", [])
        .map_err(|error| format!("Could not replace workspace favorites: {error}"))?;
    for (ordinal, favorite) in workspace.favorites.iter().enumerate() {
        transaction
            .execute(
                "INSERT INTO favorites (entity_id, ordinal) VALUES (?1, ?2)",
                params![favorite, ordinal as i64],
            )
            .map_err(|error| format!("Could not write favorite '{favorite}': {error}"))?;
    }

    transaction
        .execute("DELETE FROM experiments", [])
        .map_err(|error| format!("Could not replace workspace experiments: {error}"))?;
    for (ordinal, experiment) in workspace.experiments.iter().enumerate() {
        let conditions_json = serde_json::to_string(&experiment.conditions)
            .map_err(|error| format!("Could not encode experiment conditions: {error}"))?;
        let outcome_json = serde_json::to_string(&experiment.outcome)
            .map_err(|error| format!("Could not encode experiment outcome: {error}"))?;
        transaction
            .execute(
                "INSERT INTO experiments (id, ordinal, name, subject_entity_id, created_at, updated_at, dataset_version, notes, conditions_json)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                params![
                    experiment.id,
                    ordinal as i64,
                    experiment.name,
                    experiment.subject_entity_id,
                    experiment.created_at,
                    experiment.updated_at,
                    experiment.dataset_version,
                    experiment.notes,
                    conditions_json,
                ],
            )
            .map_err(|error| format!("Could not write experiment '{}': {error}", experiment.id))?;

        let outcome_id = required_string(&experiment.outcome, "id", "Experiment outcome")?;
        let category = required_string(&experiment.outcome, "category", "Experiment outcome")?;
        let evidence_class = required_string(&experiment.outcome, "evidenceClass", "Experiment outcome")?;
        let model_id = required_string(&experiment.outcome, "modelId", "Experiment outcome")?;
        let model_version = required_string(&experiment.outcome, "modelVersion", "Experiment outcome")?;
        let confidence = required_string(&experiment.outcome, "confidence", "Experiment outcome")?;
        let reversible = match experiment.outcome.get("reversible") {
            Some(Value::Bool(value)) => Some(if *value { 1 } else { 0 }),
            Some(Value::Null) => None,
            _ => return Err("Experiment outcome reversible must be boolean or null.".into()),
        };
        transaction
            .execute(
                "INSERT INTO experiment_outcomes (experiment_id, outcome_id, category, evidence_class, model_id, model_version, confidence, reversible, outcome_json)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                params![
                    experiment.id,
                    outcome_id,
                    category,
                    evidence_class,
                    model_id,
                    model_version,
                    confidence,
                    reversible,
                    outcome_json,
                ],
            )
            .map_err(|error| format!("Could not write outcome for experiment '{}': {error}", experiment.id))?;

        if let Some(steps) = experiment.outcome.get("steps").and_then(Value::as_array) {
            for (step_ordinal, step) in steps.iter().enumerate() {
                let label = required_string(step, "label", "Outcome step")?;
                let detail = required_string(step, "detail", "Outcome step")?;
                let at_minute = step
                    .get("atMinute")
                    .and_then(Value::as_f64)
                    .ok_or_else(|| "Outcome step is missing numeric atMinute.".to_string())?;
                transaction
                    .execute(
                        "INSERT INTO outcome_steps (experiment_id, ordinal, label, detail, at_minute) VALUES (?1, ?2, ?3, ?4, ?5)",
                        params![experiment.id, step_ordinal as i64, label, detail, at_minute],
                    )
                    .map_err(|error| format!("Could not write an outcome step: {error}"))?;
            }
        }

        if let Some(evidence_ids) = experiment
            .outcome
            .get("evidenceIds")
            .and_then(Value::as_array)
        {
            for (evidence_ordinal, evidence_id) in evidence_ids.iter().enumerate() {
                let evidence_id = evidence_id
                    .as_str()
                    .filter(|value| !value.is_empty())
                    .ok_or_else(|| "Outcome evidence IDs must be non-empty strings.".to_string())?;
                transaction
                    .execute(
                        "INSERT INTO outcome_evidence (experiment_id, ordinal, evidence_id) VALUES (?1, ?2, ?3)",
                        params![experiment.id, evidence_ordinal as i64, evidence_id],
                    )
                    .map_err(|error| format!("Could not write outcome evidence: {error}"))?;
            }
        }
    }

    Ok(())
}
