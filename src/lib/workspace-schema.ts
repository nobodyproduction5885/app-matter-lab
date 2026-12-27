import { DATASET_VERSION } from '../data/matter.js';
import type {
  Atmosphere,
  ConditionProfile,
  EvidenceClass,
  ExperimentOutcome,
  ExperimentRecord,
  LightBand,
  OutcomeCategory,
  WorkspaceData
} from '../domain/types.js';

export const WORKSPACE_SCHEMA_VERSION = 1 as const;
export const WORKSPACE_FORMAT = 'matterlab-workspace' as const;
export const LEGACY_WORKSPACE_STORAGE_KEY = 'app-matter-lab.workspace.v1';

const atmospheres = new Set<Atmosphere>(['air', 'oxygen', 'nitrogen', 'argon', 'vacuum', 'water', 'custom']);
const lightBands = new Set<LightBand>(['none', 'infrared', 'visible', 'ultraviolet', 'x-ray']);
const evidenceClasses = new Set<EvidenceClass>(['measured', 'computed', 'interpolated', 'rule-based', 'hypothesis', 'unknown']);
const outcomeCategories = new Set<OutcomeCategory>([
  'no-documented-change',
  'reversible-property-change',
  'irreversible-property-change',
  'phase-transition',
  'melting',
  'freezing',
  'vaporization',
  'condensation',
  'sublimation',
  'dissolution',
  'precipitation',
  'crystallization',
  'oxidation',
  'reduction',
  'chemical-reaction',
  'decomposition',
  'excitation',
  'emission',
  'electrical-response',
  'magnetic-response',
  'mechanical-deformation',
  'fracture',
  'surface-change',
  'nuclear-transformation',
  'unknown'
]);

const defaultWorkspace: WorkspaceData = {
  schemaVersion: WORKSPACE_SCHEMA_VERSION,
  datasetVersion: DATASET_VERSION,
  favorites: ['mineral-quartz', 'compound-water', 'element-fe'],
  experiments: [],
  compareLeftId: 'mineral-quartz',
  compareRightId: 'material-silica-glass',
  theme: 'dark',
  lastEntityId: 'mineral-quartz'
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNumberInRange(value: unknown, minimum: number, maximum: number): value is number {
  return isFiniteNumber(value) && value >= minimum && value <= maximum;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isNonEmptyString);
}

function isIsoDate(value: unknown): value is string {
  return isNonEmptyString(value) && Number.isFinite(Date.parse(value));
}

function isConditionProfile(value: unknown): value is ConditionProfile {
  if (!isRecord(value)) return false;
  return isNumberInRange(value.temperatureK, 1, 5000)
    && isNumberInRange(value.pressureKPa, 0.001, 100000)
    && typeof value.atmosphere === 'string'
    && atmospheres.has(value.atmosphere as Atmosphere)
    && isNumberInRange(value.humidityPercent, 0, 100)
    && typeof value.lightBand === 'string'
    && lightBands.has(value.lightBand as LightBand)
    && isNumberInRange(value.lightIntensity, 0, 100)
    && isNumberInRange(value.durationMinutes, 0, 525600)
    && (value.additiveEntityId === null || isNonEmptyString(value.additiveEntityId))
    && isNumberInRange(value.additiveAmount, 0, 1_000_000)
    && (value.additiveUnit === 'g' || value.additiveUnit === 'mol' || value.additiveUnit === 'mL' || value.additiveUnit === 'percent')
    && isNumberInRange(value.electricFieldKVPerM, 0, 1_000_000)
    && isNumberInRange(value.magneticFieldT, 0, 1000)
    && isNumberInRange(value.mechanicalStressMPa, 0, 1_000_000)
    && typeof value.notes === 'string'
    && value.notes.length <= 500;
}

function isOutcomeStep(value: unknown): boolean {
  return isRecord(value)
    && isNonEmptyString(value.label)
    && isNonEmptyString(value.detail)
    && isNumberInRange(value.atMinute, 0, 525600);
}

function isExperimentOutcome(value: unknown): value is ExperimentOutcome {
  if (!isRecord(value)) return false;
  return isNonEmptyString(value.id)
    && typeof value.category === 'string'
    && outcomeCategories.has(value.category as OutcomeCategory)
    && isNonEmptyString(value.title)
    && isNonEmptyString(value.summary)
    && typeof value.evidenceClass === 'string'
    && evidenceClasses.has(value.evidenceClass as EvidenceClass)
    && isStringArray(value.evidenceIds)
    && isStringArray(value.resultingEntityIds)
    && isStringArray(value.changes)
    && isStringArray(value.unchanged)
    && Array.isArray(value.steps)
    && value.steps.every(isOutcomeStep)
    && (value.timingBasis === undefined || value.timingBasis === 'illustrative' || value.timingBasis === 'calculated')
    && isStringArray(value.assumptions)
    && isStringArray(value.limitations)
    && (value.confidence === 'high' || value.confidence === 'moderate' || value.confidence === 'low' || value.confidence === 'unknown')
    && (typeof value.reversible === 'boolean' || value.reversible === null)
    && isNonEmptyString(value.modelId)
    && isNonEmptyString(value.modelVersion);
}

function isExperimentRecord(value: unknown): value is ExperimentRecord {
  if (!isRecord(value)) return false;
  return isNonEmptyString(value.id)
    && isNonEmptyString(value.name)
    && isNonEmptyString(value.subjectEntityId)
    && isIsoDate(value.createdAt)
    && isIsoDate(value.updatedAt)
    && isNonEmptyString(value.datasetVersion)
    && isConditionProfile(value.conditions)
    && isExperimentOutcome(value.outcome)
    && typeof value.notes === 'string';
}

export function isWorkspaceData(value: unknown): value is WorkspaceData {
  if (!isRecord(value)) return false;
  return value.schemaVersion === WORKSPACE_SCHEMA_VERSION
    && isNonEmptyString(value.datasetVersion)
    && isStringArray(value.favorites)
    && Array.isArray(value.experiments)
    && value.experiments.every(isExperimentRecord)
    && isNonEmptyString(value.compareLeftId)
    && isNonEmptyString(value.compareRightId)
    && (value.theme === 'dark' || value.theme === 'light')
    && isNonEmptyString(value.lastEntityId);
}

export function createDefaultWorkspace(): WorkspaceData {
  return structuredClone(defaultWorkspace);
}

export function normalizeWorkspace(value: unknown, options: { useCurrentDatasetVersion?: boolean } = {}): WorkspaceData {
  if (!isWorkspaceData(value)) throw new Error('Unsupported workspace format or schema version.');
  const experimentIds = new Set<string>();
  for (const experiment of value.experiments) {
    if (experimentIds.has(experiment.id)) throw new Error(`Duplicate experiment ID: ${experiment.id}`);
    experimentIds.add(experiment.id);
  }

  const workspace = structuredClone(value);
  workspace.favorites = [...new Set(workspace.favorites)];
  workspace.experiments = workspace.experiments.map((experiment) => ({
    ...experiment,
    createdAt: new Date(experiment.createdAt).toISOString(),
    updatedAt: new Date(experiment.updatedAt).toISOString()
  }));
  if (options.useCurrentDatasetVersion ?? true) workspace.datasetVersion = DATASET_VERSION;
  return workspace;
}

export function serializeStoredWorkspace(workspace: WorkspaceData): string {
  return JSON.stringify(normalizeWorkspace(workspace, { useCurrentDatasetVersion: false }));
}

export function parseStoredWorkspace(raw: string): WorkspaceData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Stored workspace JSON is malformed.');
  }
  return normalizeWorkspace(parsed);
}

export function exportWorkspaceEnvelope(workspace: WorkspaceData): string {
  return JSON.stringify({
    format: WORKSPACE_FORMAT,
    schemaVersion: WORKSPACE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    workspace: normalizeWorkspace(workspace, { useCurrentDatasetVersion: false })
  }, null, 2);
}

export function importWorkspaceEnvelope(raw: string): WorkspaceData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }
  if (!isRecord(parsed) || parsed.format !== WORKSPACE_FORMAT) {
    throw new Error('Unsupported workspace format: the selected file is not a Matter Lab workspace.');
  }
  if (parsed.schemaVersion !== undefined && parsed.schemaVersion !== WORKSPACE_SCHEMA_VERSION) {
    throw new Error('Unsupported workspace format or schema version.');
  }
  return normalizeWorkspace(parsed.workspace);
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (!isRecord(value)) return value;
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(value).sort()) result[key] = canonicalize(value[key]);
  return result;
}

export function workspaceContentEquals(left: WorkspaceData, right: WorkspaceData): boolean {
  return JSON.stringify(canonicalize(normalizeWorkspace(left, { useCurrentDatasetVersion: false })))
    === JSON.stringify(canonicalize(normalizeWorkspace(right, { useCurrentDatasetVersion: false })));
}
