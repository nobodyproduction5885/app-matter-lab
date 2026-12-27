import type { EvidenceClass } from './types.js';

export type HypotheticalBasis =
  | 'atomic-count'
  | 'mass-fraction'
  | 'molar-fraction'
  | 'volume-fraction'
  | 'conceptual';

export type HypotheticalRole = 'constituent' | 'impurity' | 'dopant';
export type HypotheticalKind = 'material' | 'mixture' | 'alloy' | 'compound';
export type HypotheticalPhase = 'unknown' | 'solid' | 'liquid' | 'gas' | 'aqueous' | 'mixed';
export type HypotheticalMorphology = 'unknown' | 'bulk' | 'powder' | 'crystal' | 'film' | 'droplet' | 'gas' | 'solution';
export type HypotheticalUnit = 'count' | 'fraction' | 'unspecified';

export interface HypotheticalComponent {
  entityId: string;
  role: HypotheticalRole;
  amount: number | null;
  unit: HypotheticalUnit;
}

export interface HypotheticalProcessStep {
  id: string;
  description: string;
  status: 'assumed' | 'user-reported';
  conditions: string;
  sourceNote: string;
}

/** Private project data. This does not extend or canonize MatterEntity. */
export interface HypotheticalMatterProject {
  format: 'matterlab-hypothetical-project';
  schemaVersion: 1;
  id: string;
  name: string;
  kind: HypotheticalKind;
  evidenceClass: Extract<EvidenceClass, 'hypothesis'>;
  datasetVersion: string;
  createdAt: string;
  updatedAt: string;
  basis: HypotheticalBasis;
  components: HypotheticalComponent[];
  phase: HypotheticalPhase;
  morphology: HypotheticalMorphology;
  purityPercent: number | null;
  processingSteps: HypotheticalProcessStep[];
  notes: string;
}

export interface HypotheticalProjectReview {
  valid: boolean;
  errors: string[];
  warnings: string[];
  fractionTotal: number | null;
}

export interface HypotheticalMaterialSuggestion {
  entityId: string;
  name: string;
  sharedComponentIds: string[];
  note: string;
}
