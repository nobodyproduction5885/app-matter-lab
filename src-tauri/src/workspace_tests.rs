#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn sample_experiment() -> ExperimentRecord {
        ExperimentRecord {
            id: "experiment-water-freeze".into(),
            name: "Water freezing".into(),
            subject_entity_id: "compound-water".into(),
            created_at: "2026-08-31T00:00:00.000Z".into(),
            updated_at: "2026-08-31T00:00:00.000Z".into(),
            dataset_version: "golden-matter-test".into(),
            conditions: json!({
                "temperatureK": 260.0,
                "pressureKPa": 101.325,
                "atmosphere": "air",
                "humidityPercent": 50.0,
                "lightBand": "none",
                "lightIntensity": 0.0,
                "durationMinutes": 10.0,
                "additiveEntityId": null,
                "additiveAmount": 0.0,
                "additiveUnit": "g",
                "electricFieldKVPerM": 0.0,
                "magneticFieldT": 0.0,
                "mechanicalStressMPa": 0.0,
                "notes": ""
            }),
            outcome: json!({
                "id": "outcome-water-freeze",
                "category": "freezing",
                "title": "Water freezes",
                "summary": "The bundled rule selects solid ice near atmospheric pressure.",
                "evidenceClass": "measured",
                "evidenceIds": ["ev-water-phase"],
                "resultingEntityIds": ["phase-ice"],
                "changes": ["Phase changed from liquid to solid."],
                "unchanged": [],
                "steps": [{
                    "label": "Temperature lowered",
                    "detail": "The chamber reached 260 K.",
                    "atMinute": 10.0
                }],
                "assumptions": [],
                "limitations": ["This is a bounded educational rule."],
                "confidence": "high",
                "reversible": true,
                "modelId": "water-freeze-atm",
                "modelVersion": "1.0.0"
            }),
            notes: String::new(),
        }
    }

    fn sample_workspace() -> WorkspaceData {
        WorkspaceData {
            schema_version: 1,
            dataset_version: "golden-matter-test".into(),
            favorites: vec!["compound-water".into()],
            experiments: vec![sample_experiment()],
            compare_left_id: "compound-water".into(),
            compare_right_id: "phase-ice".into(),
            theme: "dark".into(),
            last_entity_id: "compound-water".into(),
        }
    }

    fn migrated_connection() -> Connection {
        let mut connection = Connection::open_in_memory().expect("open in-memory sqlite");
        connection
            .execute_batch("PRAGMA foreign_keys = ON;")
            .expect("enable foreign keys");
        apply_migrations(&mut connection).expect("apply migration");
        connection
    }

    #[test]
    fn migration_and_round_trip_are_transactional() {
        let mut connection = migrated_connection();
        let workspace = sample_workspace();
        persist_workspace(&mut connection, &workspace, false, None).expect("persist workspace");
        assert_eq!(read_workspace(&connection).expect("read workspace"), Some(workspace));
    }

    #[test]
    fn invalid_workspace_is_rejected_without_partial_rows() {
        let mut connection = migrated_connection();
        let mut workspace = sample_workspace();
        workspace.theme = "invalid".into();
        assert!(persist_workspace(&mut connection, &workspace, false, None).is_err());
        assert_eq!(read_workspace(&connection).expect("read workspace"), None);
    }

    #[test]
    fn nested_workspace_validation_matches_the_browser_contract() {
        let valid = sample_workspace();
        validate_workspace(&valid).expect("valid sample workspace");

        let mut empty_name = valid.clone();
        empty_name.experiments[0].name = "   ".into();
        assert!(validate_workspace(&empty_name).is_err());

        let mut bad_condition = valid.clone();
        bad_condition.experiments[0].conditions["atmosphere"] = json!("unsupported");
        assert!(validate_workspace(&bad_condition).is_err());

        let mut out_of_range = valid.clone();
        out_of_range.experiments[0].conditions["temperatureK"] = json!(0.0);
        assert!(validate_workspace(&out_of_range).is_err());

        let mut empty_evidence = valid.clone();
        empty_evidence.experiments[0].outcome["evidenceIds"] = json!([""]);
        assert!(validate_workspace(&empty_evidence).is_err());

        let mut empty_step = valid.clone();
        empty_step.experiments[0].outcome["steps"][0]["label"] = json!("");
        assert!(validate_workspace(&empty_step).is_err());

        let mut invalid_timing_basis = valid.clone();
        invalid_timing_basis.experiments[0].outcome["timingBasis"] = json!("kinetic-guess");
        assert!(validate_workspace(&invalid_timing_basis).is_err());

        let mut missing_reversible = valid.clone();
        missing_reversible.experiments[0]
            .outcome
            .as_object_mut()
            .expect("outcome object")
            .remove("reversible");
        assert!(validate_workspace(&missing_reversible).is_err());

        let mut noncanonical_timestamp = valid.clone();
        noncanonical_timestamp.experiments[0].created_at = "2026-08-31T00:00:00Z".into();
        assert!(validate_workspace(&noncanonical_timestamp).is_err());
    }

    #[test]
    fn normalized_projection_corruption_is_detected() {
        let mut connection = migrated_connection();
        let workspace = sample_workspace();
        persist_workspace(&mut connection, &workspace, false, None).expect("persist workspace");
        connection
            .execute(
                "UPDATE outcome_steps SET label = 'corrupt projection' WHERE experiment_id = ?1 AND ordinal = 0",
                ["experiment-water-freeze"],
            )
            .expect("corrupt normalized step");
        let error = read_workspace(&connection).expect_err("projection corruption should fail closed");
        assert!(error.contains("does not match outcome_json"));
    }

    #[test]
    fn missing_outcome_row_is_detected() {
        let mut connection = migrated_connection();
        let workspace = sample_workspace();
        persist_workspace(&mut connection, &workspace, false, None).expect("persist workspace");
        connection
            .execute(
                "DELETE FROM experiment_outcomes WHERE experiment_id = ?1",
                ["experiment-water-freeze"],
            )
            .expect("remove outcome row");
        let error = read_workspace(&connection).expect_err("orphan experiment should fail closed");
        assert!(error.contains("missing normalized outcome rows"));
    }

    #[test]
    fn newer_schema_version_is_rejected_without_downgrade() {
        let mut connection = Connection::open_in_memory().expect("open in-memory sqlite");
        connection
            .execute_batch("PRAGMA user_version = 2;")
            .expect("set future schema version");
        assert!(apply_migrations(&mut connection).is_err());
        let version: i64 = connection
            .pragma_query_value(None, "user_version", |row| row.get(0))
            .expect("read future schema version");
        assert_eq!(version, 2);
    }
}
