import { DATASET_VERSION, entityById, matterEntities } from '../data/matter.js';
import type {
  HypotheticalBasis,
  HypotheticalComponent,
  HypotheticalKind,
  HypotheticalMaterialSuggestion,
  HypotheticalMatterProject,
  HypotheticalMorphology,
  HypotheticalPhase,
  HypotheticalProcessStep,
  HypotheticalProjectReview,
  HypotheticalRole,
  HypotheticalUnit
} from '../domain/hypothetical-matter.js';

export const HYPOTHETICAL_PROJECT_FORMAT = 'matterlab-hypothetical-project' as const;
export const HYPOTHETICAL_PROJECT_SCHEMA_VERSION = 1 as const;
export const HYPOTHETICAL_PROJECT_MAX_BYTES = 262_144;
export const HYPOTHETICAL_PROJECT_MAX_COMPONENTS = 32;
export const HYPOTHETICAL_PROJECT_MAX_STEPS = 20;

const bases = new Set<HypotheticalBasis>([
  'atomic-count', 'mass-fraction', 'molar-fraction', 'volume-fraction', 'conceptual'
]);
const roles = new Set<HypotheticalRole>(['constituent', 'impurity', 'dopant']);
const kinds = new Set<HypotheticalKind>(['material', 'mixture', 'alloy', 'compound']);
const phases = new Set<HypotheticalPhase>(['unknown', 'solid', 'liquid', 'gas', 'aqueous', 'mixed']);
const morphologies = new Set<HypotheticalMorphology>([
  'unknown', 'bulk', 'powder', 'crystal', 'film', 'droplet', 'gas', 'solution'
]);

const projectKeys = [
  'format', 'schemaVersion', 'id', 'name', 'kind', 'evidenceClass', 'datasetVersion',
  'createdAt', 'updatedAt', 'basis', 'components', 'phase', 'morphology',
  'purityPercent', 'processingSteps', 'notes'
];
const componentKeys = ['entityId', 'role', 'amount', 'unit'];
const stepKeys = ['id', 'description', 'status', 'conditions', 'sourceNote'];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasExactKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  const keys = Object.keys(value);
  return keys.length === allowed.length && keys.every((key) => allowed.includes(key));
}

function validText(value: unknown, max: number, allowEmpty = false): value is string {
  return typeof value === 'string'
    && value.length <= max
    && (allowEmpty || value.trim().length > 0);
}

function validIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
}

export function unitForHypotheticalBasis(basis: HypotheticalBasis): HypotheticalUnit {
  if (basis === 'atomic-count') return 'count';
  if (basis === 'conceptual') return 'unspecified';
  return 'fraction';
}

export function newHypotheticalComponent(basis: HypotheticalBasis): HypotheticalComponent {
  return { entityId: '', role: 'constituent', amount: null, unit: unitForHypotheticalBasis(basis) };
}

/**
 * Reset quantities when changing basis. A basis change never converts or reinterprets numbers.
 */
export function changeHypotheticalBasis(
  project: HypotheticalMatterProject,
  basis: HypotheticalBasis
): HypotheticalMatterProject {
  if (!bases.has(basis)) throw new Error('Unsupported composition basis.');
  if (basis === project.basis) return structuredClone(project);
  return {
    ...project,
    basis,
    updatedAt: new Date().toISOString(),
    components: project.components.map((component) => ({
      ...component,
      amount: null,
      unit: unitForHypotheticalBasis(basis)
    }))
  };
}

export function createHypotheticalProject(
  id: string = `user-matter-${globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`,
  now: string = new Date().toISOString()
): HypotheticalMatterProject {
  return {
    format: HYPOTHETICAL_PROJECT_FORMAT,
    schemaVersion: HYPOTHETICAL_PROJECT_SCHEMA_VERSION,
    id,
    name: '',
    kind: 'material',
    evidenceClass: 'hypothesis',
    datasetVersion: DATASET_VERSION,
    createdAt: now,
    updatedAt: now,
    basis: 'mass-fraction',
    components: [],
    phase: 'unknown',
    morphology: 'unknown',
    purityPercent: null,
    processingSteps: [],
    notes: ''
  };
}

/**
 * Reject unknown or inconsistent external project fields. Do not infer scientific
 * quantities, source quality, canonical identity, or conversion between bases.
 */
export function reviewHypotheticalProject(value: unknown): HypotheticalProjectReview {
  const errors: string[] = [];
  const warnings: string[] = [];
  let fractionTotal: number | null = null;

  if (!isObject(value) || !hasExactKeys(value, projectKeys)) {
    return { valid: false, errors: ['Project must have exactly the version-one hypothetical project fields.'], warnings, fractionTotal };
  }

  if (value.format !== HYPOTHETICAL_PROJECT_FORMAT || value.schemaVersion !== HYPOTHETICAL_PROJECT_SCHEMA_VERSION) {
    errors.push('Unsupported hypothetical project format or schema version.');
  }
  if (!validText(value.id, 128) || !/^user-matter-[a-zA-Z0-9-]+$/.test(value.id)) {
    errors.push('Project ID must use the private user-matter- namespace.');
  }
  if (!validText(value.name, 100)) errors.push('Enter a project name (up to 100 characters).');
  if (!kinds.has(value.kind as HypotheticalKind)) errors.push('Unsupported project kind.');
  if (value.evidenceClass !== 'hypothesis') errors.push('User matter must remain evidenceClass=hypothesis.');
  if (!validText(value.datasetVersion, 100) || !/^golden-matter-\d+\.\d+\.\d+$/.test(value.datasetVersion)) {
    errors.push('A versioned golden dataset reference is required.');
  } else if (value.datasetVersion !== DATASET_VERSION) {
    warnings.push('This project names a different dataset version; current identities may not resolve identically and current-dataset reference suggestions are withheld.');
  }
  if (!validIsoDate(value.createdAt) || !validIsoDate(value.updatedAt) ||
      (validIsoDate(value.createdAt) && validIsoDate(value.updatedAt) && value.updatedAt < value.createdAt)) {
    errors.push('Created/updated timestamps must be valid chronological UTC timestamps.');
  }

  const basis = value.basis;
  if (!bases.has(basis as HypotheticalBasis)) errors.push('Unsupported composition basis.');
  if (!phases.has(value.phase as HypotheticalPhase)) errors.push('Unsupported assumed physical phase.');
  if (!morphologies.has(value.morphology as HypotheticalMorphology)) errors.push('Unsupported assumed morphology.');
  if (value.purityPercent !== null &&
    (typeof value.purityPercent !== 'number' || !Number.isFinite(value.purityPercent) ||
      value.purityPercent < 0 || value.purityPercent > 100)) {
    errors.push('Purity must be unknown or a finite percentage from 0 to 100.');
  }
  if (!validText(value.notes, 2000, true)) errors.push('Project notes must not exceed 2,000 characters.');

  if (!Array.isArray(value.components) ||
      value.components.length === 0 || value.components.length > HYPOTHETICAL_PROJECT_MAX_COMPONENTS) {
    errors.push('A project requires 1 to 32 component references.');
  } else {
    const seen = new Set<string>();
    let sum = 0;
    let allAmountsValid = true;
    for (const [index, component] of value.components.entries()) {
      const label = `Component ${index + 1}`;
      if (!isObject(component) || !hasExactKeys(component, componentKeys)) {
        errors.push(`${label} has invalid fields.`);
        allAmountsValid = false;
        continue;
      }
      if (typeof component.entityId !== 'string' || entityById.get(component.entityId)?.curated !== true) {
        errors.push(`${label} must reference an existing curated matter identity.`);
      } else if (seen.has(component.entityId)) {
        errors.push(`${label} duplicates a component ID; consolidate the amounts explicitly.`);
      } else {
        seen.add(component.entityId);
      }
      if (!roles.has(component.role as HypotheticalRole)) errors.push(`${label} has an invalid role.`);
      const expectedUnit = bases.has(basis as HypotheticalBasis)
        ? unitForHypotheticalBasis(basis as HypotheticalBasis)
        : null;
      if (component.unit !== expectedUnit) errors.push(`${label} has a unit inconsistent with its composition basis.`);
      if (basis === 'conceptual') {
        if (component.amount !== null) errors.push(`${label} must have an unknown quantity in conceptual mode.`);
      } else if (typeof component.amount !== 'number' || !Number.isFinite(component.amount)) {
        errors.push(`${label} requires a finite numeric amount.`);
        allAmountsValid = false;
      } else if (basis === 'atomic-count') {
        if (!Number.isSafeInteger(component.amount) || component.amount < 1) {
          errors.push(`${label} atomic count must be a positive safe integer.`);
          allAmountsValid = false;
        }
      } else if (typeof component.amount === 'number') {
        if (component.amount <= 0 || component.amount > 1) {
          errors.push(`${label} fraction must be greater than 0 and at most 1.`);
          allAmountsValid = false;
        } else {
          sum += component.amount;
        }
      }
    }

    if (basis === 'mass-fraction' || basis === 'molar-fraction' || basis === 'volume-fraction') {
      if (allAmountsValid) {
        fractionTotal = sum;
        if (sum > 1 + 1e-9) errors.push('Component fractions exceed 1; their sum cannot exceed 100%.');
        else if (sum < 1 - 1e-9) {
          warnings.push('Fractions do not total 1; the remainder is unknown and is not silently assigned.');
        }
      }
    }
  }

  if (!Array.isArray(value.processingSteps) || value.processingSteps.length > HYPOTHETICAL_PROJECT_MAX_STEPS) {
    errors.push('Processing history may contain at most 20 steps.');
  } else {
    const seen = new Set<string>();
    for (const [index, step] of value.processingSteps.entries()) {
      const label = `Processing step ${index + 1}`;
      if (!isObject(step) || !hasExactKeys(step, stepKeys)) {
        errors.push(`${label} has invalid fields.`);
        continue;
      }
      if (!validText(step.id, 80) || seen.has(step.id)) errors.push(`${label} has an empty or duplicate step ID.`);
      else seen.add(step.id);
      if (!validText(step.description, 240)) errors.push(`${label} requires a description up to 240 characters.`);
      if (step.status !== 'assumed' && step.status !== 'user-reported') errors.push(`${label} has an unsupported status.`);
      if (!validText(step.conditions, 500, true)) errors.push(`${label} conditions exceed 500 characters.`);
      if (!validText(step.sourceNote, 240, true)) errors.push(`${label} source note exceeds 240 characters.`);
    }
  }

  if (value.phase === 'unknown' || value.morphology === 'unknown' || value.purityPercent === null) {
    warnings.push('Phase, morphology, or purity remains explicitly unknown; no values have been inferred.');
  }
  if (value.basis === 'conceptual') {
    warnings.push('Conceptual constituents are not quantitative composition or chemical-bond evidence.');
  }
  warnings.push('User-authored matter remains hypothetical, not measured, canonical, simulated, or engineering-approved.');

  return { valid: errors.length === 0, errors, warnings, fractionTotal };
}

export function exportHypotheticalProject(project: HypotheticalMatterProject): string {
  const review = reviewHypotheticalProject(project);
  if (!review.valid) throw new Error(review.errors.join(' '));
  return JSON.stringify(project, null, 2) + '\n';
}

export function importHypotheticalProject(raw: string): HypotheticalMatterProject {
  if (new TextEncoder().encode(raw).length > HYPOTHETICAL_PROJECT_MAX_BYTES) {
    throw new Error('Hypothetical project exceeds the 256 KiB import limit.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new Error('Hypothetical project must be valid JSON.');
  }
  const review = reviewHypotheticalProject(parsed);
  if (!review.valid) throw new Error(review.errors.join(' '));
  return structuredClone(parsed as HypotheticalMatterProject);
}

/** Similar *source IDs* only. This is not a match of chemistry, fractions, phase or evidence. */
export function suggestKnownMatter(project: HypotheticalMatterProject): HypotheticalMaterialSuggestion[] {
  if (!reviewHypotheticalProject(project).valid || project.datasetVersion !== DATASET_VERSION) return [];
  const wanted = new Set(project.components.map((component) => component.entityId));
  if (wanted.size < 2) return [];
  return matterEntities
    .filter((candidate) => candidate.curated && candidate.components.length >= 2)
    .map((candidate) => ({
      entityId: candidate.id,
      name: candidate.name,
      sharedComponentIds: [...new Set(candidate.components.map((edge) => edge.entityId))].filter((id) => wanted.has(id)),
      note: 'Shared constituent references only; no equivalence of amount, basis, structure, phase, history, or evidence is established.'
    }))
    .filter((result) => result.sharedComponentIds.length >= 2)
    .sort((a, b) => b.sharedComponentIds.length - a.sharedComponentIds.length || a.entityId.localeCompare(b.entityId))
    .slice(0, 5);
}

export function newHypotheticalProcessStep(id: string = `step-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)}`): HypotheticalProcessStep {
  return { id, description: '', status: 'assumed', conditions: '', sourceNote: '' };
}
