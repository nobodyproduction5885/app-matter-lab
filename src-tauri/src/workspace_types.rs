use std::{
    collections::HashSet,
    fs,
    path::PathBuf,
    time::Duration,
};

use rusqlite::{params, Connection, OptionalExtension, Transaction, TransactionBehavior};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Manager, State};

const DATABASE_FILE_NAME: &str = "matter-lab.sqlite3";
const DATABASE_SCHEMA_VERSION: i64 = 1;
const INITIAL_SCHEMA: &str = include_str!("../migrations/0001_workspace.sql");

#[derive(Clone)]
pub struct WorkspaceStore {
    path: PathBuf,
    initialization_error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceData {
    schema_version: u32,
    dataset_version: String,
    favorites: Vec<String>,
    experiments: Vec<ExperimentRecord>,
    compare_left_id: String,
    compare_right_id: String,
    theme: String,
    last_entity_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
struct ExperimentRecord {
    id: String,
    name: String,
    subject_entity_id: String,
    created_at: String,
    updated_at: String,
    dataset_version: String,
    conditions: Value,
    outcome: Value,
    notes: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceWriteReceipt {
    backend: &'static str,
    schema_version: u32,
    saved_at: String,
    favorite_count: usize,
    experiment_count: usize,
    migrated_legacy: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceDiagnostics {
    backend: &'static str,
    location: String,
    schema_version: i64,
    has_workspace: bool,
    favorite_count: i64,
    experiment_count: i64,
    backup_count: i64,
    size_bytes: u64,
}

impl WorkspaceStore {
    pub fn initialize(app: &AppHandle) -> Result<Self, String> {
        let directory = app
            .path()
            .app_data_dir()
            .map_err(|error| format!("Could not resolve the Matter Lab application-data directory: {error}"))?;
        fs::create_dir_all(&directory)
            .map_err(|error| format!("Could not create the Matter Lab application-data directory: {error}"))?;
        let store = Self {
            path: directory.join(DATABASE_FILE_NAME),
            initialization_error: None,
        };

        let mut connection = Connection::open(&store.path)
            .map_err(|error| format!("Could not open the Matter Lab workspace database: {error}"))?;
        connection
            .busy_timeout(Duration::from_secs(5))
            .map_err(|error| format!("Could not configure the workspace database timeout: {error}"))?;

        let version: i64 = connection
            .pragma_query_value(None, "user_version", |row| row.get(0))
            .map_err(|error| format!("Could not read the workspace schema version: {error}"))?;
        if version > DATABASE_SCHEMA_VERSION {
            return Err(format!(
                "Workspace schema {version} is newer than this application supports ({DATABASE_SCHEMA_VERSION})."
            ));
        }

        connection
            .execute_batch(
                "PRAGMA foreign_keys = ON;\nPRAGMA journal_mode = WAL;\nPRAGMA synchronous = NORMAL;",
            )
            .map_err(|error| format!("Could not configure the workspace database: {error}"))?;
        apply_migrations(&mut connection)?;
        Ok(store)
    }

    pub fn unavailable(message: String) -> Self {
        Self {
            path: PathBuf::new(),
            initialization_error: Some(message),
        }
    }

    fn open(&self) -> Result<Connection, String> {
        if let Some(message) = &self.initialization_error {
            return Err(format!("Native workspace storage is unavailable: {message}"));
        }
        let connection = Connection::open(&self.path)
            .map_err(|error| format!("Could not open the Matter Lab workspace database: {error}"))?;
        connection
            .busy_timeout(Duration::from_secs(5))
            .map_err(|error| format!("Could not configure the workspace database timeout: {error}"))?;
        connection
            .execute_batch(
                "PRAGMA foreign_keys = ON;\nPRAGMA journal_mode = WAL;\nPRAGMA synchronous = NORMAL;",
            )
            .map_err(|error| format!("Could not configure the workspace database: {error}"))?;
        Ok(connection)
    }
}

fn apply_migrations(connection: &mut Connection) -> Result<(), String> {
    let version: i64 = connection
        .pragma_query_value(None, "user_version", |row| row.get(0))
        .map_err(|error| format!("Could not read the workspace schema version: {error}"))?;
    if version > DATABASE_SCHEMA_VERSION {
        return Err(format!(
            "Workspace schema {version} is newer than this application supports ({DATABASE_SCHEMA_VERSION})."
        ));
    }
    if version == DATABASE_SCHEMA_VERSION {
        return Ok(());
    }

    let transaction = connection
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(|error| format!("Could not begin the workspace migration: {error}"))?;
    transaction
        .execute_batch(INITIAL_SCHEMA)
        .map_err(|error| format!("Workspace migration failed and was rolled back: {error}"))?;
    transaction
        .commit()
        .map_err(|error| format!("Could not commit the workspace migration: {error}"))?;
    Ok(())
}

fn sqlite_now(connection: &Connection) -> Result<String, String> {
    connection
        .query_row(
            "SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now')",
            [],
            |row| row.get(0),
        )
        .map_err(|error| format!("Could not create a workspace timestamp: {error}"))
}

fn is_non_empty(value: &str) -> bool {
    !value.trim().is_empty()
}

fn is_canonical_iso_timestamp(value: &str) -> bool {
    if !value.is_ascii() || value.len() != 24 {
        return false;
    }
    let bytes = value.as_bytes();
    for (index, expected) in [(4, b'-'), (7, b'-'), (10, b'T'), (13, b':'), (16, b':'), (19, b'.'), (23, b'Z')] {
        if bytes[index] != expected {
            return false;
        }
    }
    for index in [0usize, 1, 2, 3, 5, 6, 8, 9, 11, 12, 14, 15, 17, 18, 20, 21, 22] {
        if !bytes[index].is_ascii_digit() {
            return false;
        }
    }

    let parse = |start: usize, end: usize| value[start..end].parse::<u32>().ok();
    let (Some(year), Some(month), Some(day), Some(hour), Some(minute), Some(second)) = (
        parse(0, 4),
        parse(5, 7),
        parse(8, 10),
        parse(11, 13),
        parse(14, 16),
        parse(17, 19),
    ) else {
        return false;
    };
    if !(1..=12).contains(&month) || hour > 23 || minute > 59 || second > 59 {
        return false;
    }
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let max_day = match month {
        2 if leap => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    };
    (1..=max_day).contains(&day)
}

fn required_string<'a>(value: &'a Value, key: &str, owner: &str) -> Result<&'a str, String> {
    value
        .get(key)
        .and_then(Value::as_str)
        .filter(|text| is_non_empty(text))
        .ok_or_else(|| format!("{owner} is missing required non-empty string field '{key}'."))
}

fn required_plain_string<'a>(
    value: &'a Value,
    key: &str,
    owner: &str,
) -> Result<&'a str, String> {
    value
        .get(key)
        .and_then(Value::as_str)
        .ok_or_else(|| format!("{owner} is missing required string field '{key}'."))
}

fn required_finite_number(value: &Value, key: &str, owner: &str) -> Result<f64, String> {
    value
        .get(key)
        .and_then(Value::as_f64)
        .filter(|number| number.is_finite())
        .ok_or_else(|| format!("{owner} is missing finite numeric field '{key}'."))
}

fn required_number_in_range(
    value: &Value,
    key: &str,
    owner: &str,
    minimum: f64,
    maximum: f64,
) -> Result<f64, String> {
    let number = required_finite_number(value, key, owner)?;
    if number < minimum || number > maximum {
        return Err(format!(
            "{owner} field '{key}' must be between {minimum} and {maximum}."
        ));
    }
    Ok(number)
}

fn required_enum<'a>(
    value: &'a Value,
    key: &str,
    owner: &str,
    allowed: &[&str],
) -> Result<&'a str, String> {
    let selected = required_string(value, key, owner)?;
    if allowed.contains(&selected) {
        Ok(selected)
    } else {
        Err(format!(
            "{owner} field '{key}' contains unsupported value '{selected}'."
        ))
    }
}

fn required_non_empty_string_array(value: &Value, key: &str, owner: &str) -> Result<(), String> {
    let values = value
        .get(key)
        .and_then(Value::as_array)
        .ok_or_else(|| format!("{owner} is missing array field '{key}'."))?;
    if values
        .iter()
        .any(|item| item.as_str().is_none_or(|text| !is_non_empty(text)))
    {
        return Err(format!(
            "{owner} field '{key}' must contain only non-empty strings."
        ));
    }
    Ok(())
}

fn validate_condition_profile(value: &Value, owner: &str) -> Result<(), String> {
    if !value.is_object() {
        return Err(format!("{owner} must be a JSON object."));
    }

    required_number_in_range(value, "temperatureK", owner, 1.0, 5000.0)?;
    required_number_in_range(value, "pressureKPa", owner, 0.001, 100000.0)?;
    required_number_in_range(value, "humidityPercent", owner, 0.0, 100.0)?;
    required_number_in_range(value, "lightIntensity", owner, 0.0, 100.0)?;
    required_number_in_range(value, "durationMinutes", owner, 0.0, 525600.0)?;
    required_number_in_range(value, "additiveAmount", owner, 0.0, 1_000_000.0)?;
    required_number_in_range(value, "electricFieldKVPerM", owner, 0.0, 1_000_000.0)?;
    required_number_in_range(value, "magneticFieldT", owner, 0.0, 1000.0)?;
    required_number_in_range(value, "mechanicalStressMPa", owner, 0.0, 1_000_000.0)?;

    required_enum(
        value,
        "atmosphere",
        owner,
        &["air", "oxygen", "nitrogen", "argon", "vacuum", "water", "custom"],
    )?;
    required_enum(
        value,
        "lightBand",
        owner,
        &["none", "infrared", "visible", "ultraviolet", "x-ray"],
    )?;
    required_enum(
        value,
        "additiveUnit",
        owner,
        &["g", "mol", "mL", "percent"],
    )?;

    match value.get("additiveEntityId") {
        Some(Value::Null) => {}
        Some(Value::String(entity_id)) if is_non_empty(entity_id) => {}
        _ => {
            return Err(format!(
                "{owner} field 'additiveEntityId' must be null or a non-empty string."
            ));
        }
    }
    let notes = required_plain_string(value, "notes", owner)?;
    if notes.encode_utf16().count() > 500 {
        return Err(format!("{owner} field 'notes' cannot exceed 500 characters."));
    }
    Ok(())
}

fn validate_experiment_outcome(value: &Value, owner: &str) -> Result<(), String> {
    if !value.is_object() {
        return Err(format!("{owner} must be a JSON object."));
    }

    for field in ["id", "title", "summary", "modelId", "modelVersion"] {
        required_string(value, field, owner)?;
    }
    required_enum(
        value,
        "category",
        owner,
        &[
            "no-documented-change",
            "reversible-property-change",
            "irreversible-property-change",
            "phase-transition",
            "melting",
            "freezing",
            "vaporization",
            "condensation",
            "sublimation",
            "dissolution",
            "precipitation",
            "crystallization",
            "oxidation",
            "reduction",
            "chemical-reaction",
            "decomposition",
            "excitation",
            "emission",
            "electrical-response",
            "magnetic-response",
            "mechanical-deformation",
            "fracture",
            "surface-change",
            "nuclear-transformation",
            "unknown",
        ],
    )?;
    required_enum(
        value,
        "evidenceClass",
        owner,
        &[
            "measured",
            "computed",
            "interpolated",
            "rule-based",
            "hypothesis",
            "unknown",
        ],
    )?;
    required_enum(
        value,
        "confidence",
        owner,
        &["high", "moderate", "low", "unknown"],
    )?;

    if let Some(timing_basis) = value.get("timingBasis") {
        match timing_basis.as_str() {
            Some("illustrative") | Some("calculated") => {}
            Some(other) => {
                return Err(format!(
                    "{owner} field 'timingBasis' contains unsupported value '{other}'."
                ));
            }
            None => {
                return Err(format!(
                    "{owner} field 'timingBasis' must be a string when present."
                ));
            }
        }
    }

    for field in [
        "evidenceIds",
        "resultingEntityIds",
        "changes",
        "unchanged",
        "assumptions",
        "limitations",
    ] {
        required_non_empty_string_array(value, field, owner)?;
    }

    let steps = value
        .get("steps")
        .and_then(Value::as_array)
        .ok_or_else(|| format!("{owner} is missing array field 'steps'."))?;
    for (index, step) in steps.iter().enumerate() {
        let step_owner = format!("{owner} step {index}");
        if !step.is_object() {
            return Err(format!("{step_owner} must be a JSON object."));
        }
        required_string(step, "label", &step_owner)?;
        required_string(step, "detail", &step_owner)?;
        required_number_in_range(step, "atMinute", &step_owner, 0.0, 525600.0)?;
    }

    match value.get("reversible") {
        Some(Value::Bool(_)) | Some(Value::Null) => {}
        _ => {
            return Err(format!(
                "{owner} field 'reversible' must be boolean or null."
            ));
        }
    }
    Ok(())
}

fn validate_workspace(workspace: &WorkspaceData) -> Result<(), String> {
    if workspace.schema_version != 1 {
        return Err(format!(
            "Unsupported workspace schema version: {}.",
            workspace.schema_version
        ));
    }
    if !is_non_empty(&workspace.dataset_version)
        || !is_non_empty(&workspace.compare_left_id)
        || !is_non_empty(&workspace.compare_right_id)
        || !is_non_empty(&workspace.last_entity_id)
    {
        return Err("Workspace identity and comparison fields cannot be empty.".into());
    }
    if workspace.theme != "dark" && workspace.theme != "light" {
        return Err("Workspace theme must be either 'dark' or 'light'.".into());
    }

    let mut favorites = HashSet::new();
    for favorite in &workspace.favorites {
        if !is_non_empty(favorite) || !favorites.insert(favorite) {
            return Err("Workspace favorites must be non-empty and unique.".into());
        }
    }

    let mut experiment_ids = HashSet::new();
    for experiment in &workspace.experiments {
        if !is_non_empty(&experiment.id) || !experiment_ids.insert(&experiment.id) {
            return Err("Experiment IDs must be non-empty and unique.".into());
        }
        if !is_non_empty(&experiment.name)
            || !is_non_empty(&experiment.subject_entity_id)
            || !is_non_empty(&experiment.dataset_version)
        {
            return Err(format!(
                "Experiment '{}' contains an empty required field.",
                experiment.id
            ));
        }
        if !is_canonical_iso_timestamp(&experiment.created_at)
            || !is_canonical_iso_timestamp(&experiment.updated_at)
        {
            return Err(format!(
                "Experiment '{}' timestamps must use canonical UTC ISO-8601 form.",
                experiment.id
            ));
        }

        let conditions_owner = format!("Experiment '{}' conditions", experiment.id);
        validate_condition_profile(&experiment.conditions, &conditions_owner)?;
        let outcome_owner = format!("Experiment '{}' outcome", experiment.id);
        validate_experiment_outcome(&experiment.outcome, &outcome_owner)?;
    }
    Ok(())
}
