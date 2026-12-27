import { DATASET_VERSION } from '../../data/matter.js';
import type {
  ExperimentOutcome,
  ModelApplicabilityResult,
  OutcomeCategory,
  TransformationModelContext,
  TransformationModelTraceEntry
} from '../../domain/types.js';

export const MODEL_VERSION = '1.1.0';
export const WATER_ENTITY_IDS = ['compound-water', 'phase-ice'] as const;
export const SILICA_ENTITY_IDS = ['mineral-quartz', 'phase-beta-quartz', 'compound-silicon-dioxide', 'material-silica-glass'] as const;
export const SALT_ENTITY_IDS = ['compound-sodium-chloride', 'mineral-halite'] as const;
export const IRON_OXIDATION_ENTITY_IDS = ['element-fe', 'material-steel'] as const;
export const CARBON_ALLOTROPE_IDS = ['material-diamond', 'material-graphite'] as const;

export function eligible(reason: string): ModelApplicabilityResult {
  return { status: 'eligible', reason };
}

export function ineligible(reason: string): ModelApplicabilityResult {
  return { status: 'ineligible', reason };
}

export function blocked(reason: string): ModelApplicabilityResult {
  return { status: 'blocked', reason };
}

function newId(prefix: string): string {
  const random = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${random}`;
}

export function outcomeBase(
  context: TransformationModelContext,
  modelId: string,
  modelVersion: string,
  category: OutcomeCategory,
  title: string,
  summary: string
): ExperimentOutcome {
  return {
    id: newId('outcome'),
    category,
    title,
    summary,
    evidenceClass: 'rule-based',
    evidenceIds: ['ev-curated-transformation'],
    resultingEntityIds: [],
    changes: [],
    unchanged: [],
    steps: [
      {
        label: 'Initial state normalized',
        detail: `${context.subject.name} and all condition units were validated.`,
        atMinute: 0
      }
    ],
    timingBasis: 'illustrative',
    assumptions: [
      'The subject is represented by the bundled default purity and morphology unless explicitly stated.',
      'The chamber is spatially uniform; gradients and transport limitations are not simulated.'
    ],
    limitations: [
      'This is a narrow educational rule, not a general thermodynamic, kinetic, quantum, or engineering solver.'
    ],
    confidence: 'moderate',
    reversible: null,
    modelId,
    modelVersion
  };
}

export function applyCommonConditionWarnings(
  outcome: ExperimentOutcome,
  context: TransformationModelContext
): ExperimentOutcome {
  const conditions = context.conditions;
  const next = {
    ...outcome,
    assumptions: [...outcome.assumptions],
    limitations: [...outcome.limitations]
  };

  if (conditions.mechanicalStressMPa > 0) {
    next.limitations.push('Mechanical stress was supplied, but the selected rule does not solve deformation or fracture.');
  }
  if (conditions.electricFieldKVPerM > 0) {
    next.limitations.push('Electric-field effects were not calculated by this rule.');
  }
  if (conditions.magneticFieldT > 0) {
    next.limitations.push('Applied-field response was not calculated by this rule.');
  }
  if (conditions.lightBand !== 'none' && conditions.lightIntensity > 0) {
    next.limitations.push('Optical absorption, penetration depth, and photochemistry were not spectrally resolved.');
  }
  if (conditions.notes.trim()) {
    next.assumptions.push(`User note retained: ${conditions.notes.trim()}`);
  }

  return next;
}

export function createUnknownOutcome(
  context: TransformationModelContext,
  _trace: readonly TransformationModelTraceEntry[]
): ExperimentOutcome {
  const conditions = context.conditions;
  return {
    id: newId('outcome'),
    category: 'unknown',
    title: 'No applicable model found',
    summary: `The bundled model registry does not support a defensible outcome for ${context.subject.name} under this complete condition profile.`,
    evidenceClass: 'unknown',
    evidenceIds: ['ev-unknown'],
    resultingEntityIds: [],
    changes: [],
    unchanged: [],
    steps: [
      {
        label: 'Inputs normalized',
        detail: `${context.subject.name} at ${Math.round(conditions.temperatureK)} K and ${conditions.pressureKPa.toFixed(1)} kPa.`,
        atMinute: 0
      },
      {
        label: 'Recorded outcomes searched',
        detail: 'No exact bundled observation matched every required condition.',
        atMinute: Math.max(0.1, conditions.durationMinutes * 0.25)
      },
      {
        label: 'Model registry exhausted',
        detail: 'All deterministic rules were rejected as inapplicable.',
        atMinute: conditions.durationMinutes
      }
    ],
    timingBasis: 'illustrative',
    assumptions: [],
    limitations: [
      'Unknown means unsupported by this dataset, not physically unchanged.',
      'External scientific solvers and live databases are intentionally not invoked by this offline build.'
    ],
    confidence: 'unknown',
    reversible: null,
    modelId: 'registry-no-match',
    modelVersion: DATASET_VERSION
  };
}

