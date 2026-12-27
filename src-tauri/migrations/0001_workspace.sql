CREATE TABLE IF NOT EXISTS workspace_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  schema_version INTEGER NOT NULL CHECK (schema_version = 1),
  dataset_version TEXT NOT NULL,
  theme TEXT NOT NULL CHECK (theme IN ('dark', 'light')),
  compare_left_id TEXT NOT NULL,
  compare_right_id TEXT NOT NULL,
  last_entity_id TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS favorites (
  entity_id TEXT PRIMARY KEY,
  ordinal INTEGER NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS experiments (
  id TEXT PRIMARY KEY,
  ordinal INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  subject_entity_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  dataset_version TEXT NOT NULL,
  notes TEXT NOT NULL,
  conditions_json TEXT NOT NULL CHECK (json_valid(conditions_json))
);

CREATE TABLE IF NOT EXISTS experiment_outcomes (
  experiment_id TEXT PRIMARY KEY REFERENCES experiments(id) ON DELETE CASCADE,
  outcome_id TEXT NOT NULL,
  category TEXT NOT NULL,
  evidence_class TEXT NOT NULL,
  model_id TEXT NOT NULL,
  model_version TEXT NOT NULL,
  confidence TEXT NOT NULL,
  reversible INTEGER CHECK (reversible IN (0, 1) OR reversible IS NULL),
  outcome_json TEXT NOT NULL CHECK (json_valid(outcome_json))
);

CREATE TABLE IF NOT EXISTS outcome_steps (
  experiment_id TEXT NOT NULL REFERENCES experiments(id) ON DELETE CASCADE,
  ordinal INTEGER NOT NULL,
  label TEXT NOT NULL,
  detail TEXT NOT NULL,
  at_minute REAL NOT NULL,
  PRIMARY KEY (experiment_id, ordinal)
);

CREATE TABLE IF NOT EXISTS outcome_evidence (
  experiment_id TEXT NOT NULL REFERENCES experiments(id) ON DELETE CASCADE,
  ordinal INTEGER NOT NULL,
  evidence_id TEXT NOT NULL,
  PRIMARY KEY (experiment_id, ordinal)
);

CREATE TABLE IF NOT EXISTS migration_backups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_key TEXT NOT NULL,
  source_json TEXT NOT NULL CHECK (json_valid(source_json)),
  workspace_json TEXT NOT NULL CHECK (json_valid(workspace_json)),
  imported_at TEXT NOT NULL,
  UNIQUE (source_key, source_json)
);

CREATE INDEX IF NOT EXISTS idx_experiments_created_at ON experiments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_experiment_outcomes_model ON experiment_outcomes(model_id, model_version);
CREATE INDEX IF NOT EXISTS idx_outcome_evidence_id ON outcome_evidence(evidence_id);

PRAGMA user_version = 1;
