export type EntityKind =
  | 'elementary-particle'
  | 'composite-particle'
  | 'isotope'
  | 'element'
  | 'ion'
  | 'molecule'
  | 'compound'
  | 'mineral'
  | 'phase'
  | 'allotrope'
  | 'mixture'
  | 'alloy'
  | 'glass'
  | 'rock'
  | 'material'
  | 'specimen'
  | 'hypothetical';

export type ScaleLevel =
  | 'macroscopic'
  | 'material'
  | 'crystal'
  | 'molecular'
  | 'atomic'
  | 'nuclear'
  | 'subatomic';

export type EvidenceClass =
  | 'measured'
  | 'computed'
  | 'interpolated'
  | 'rule-based'
  | 'hypothesis'
  | 'unknown';

export type PropertyCategory =
  | 'identity'
  | 'physical'
  | 'thermal'
  | 'mechanical'
  | 'optical'
  | 'electrical'
  | 'magnetic'
  | 'chemical'
  | 'structural'
  | 'nuclear';

export type RelationType =
  | 'is-composed-of'
  | 'contains'
  | 'has-phase'
  | 'has-isotope'
  | 'has-structure'
  | 'is-allotrope-of'
  | 'is-polymorph-of'
  | 'is-phase-of'
  | 'is-classified-as'
  | 'transforms-to'
  | 'reacts-with'
  | 'dissolves-in'
  | 'used-in'
  | 'derived-from';

export interface SourceRecord {
  id: string;
  name: string;
  organization: string;
  url: string;
  description: string;
  domains: string[];
  versionLabel: string;
  licenseNote: string;
  importedAt: string;
}

export interface EvidenceRecord {
  id: string;
  classification: EvidenceClass;
  title: string;
  summary: string;
  sourceIds: string[];
  method: string;
  applicability: string;
  uncertainty: string;
  reviewed: boolean;
}

export type DatasetSnapshotKind = 'bundled-curated';

export interface DatasetSnapshotRecord {
  id: string;
  datasetVersion: string;
  kind: DatasetSnapshotKind;
  capturedAt: string;
  datasetSha256: string;
  paths: readonly string[];
  sourceIds: readonly string[];
  description: string;
  licenseNote: string;
  externalRawDataIncluded: boolean;
}

export type FieldProvenanceTargetKind = 'property';

export interface FieldProvenanceRecord {
  id: string;
  targetKind: FieldProvenanceTargetKind;
  targetId: string;
  fieldPath: string;
  snapshotId: string;
  evidenceId: string;
  sourceIds: readonly string[];
  method: string;
  note: string;
}

export interface PropertyObservation {
  id: string;
  key: string;
  label: string;
  category: PropertyCategory;
  value: number | string;
  unit?: string;
  displayValue?: string;
  conditions?: string;
  evidenceId: string;
  significance?: 'primary' | 'secondary';
}

export interface CompositionEdge {
  entityId: string;
  amount: number | string;
  unit: string;
  basis: 'atomic-count' | 'molar-fraction' | 'mass-fraction' | 'volume-fraction' | 'variable' | 'conceptual';
  role?: string;
  note?: string;
}

export interface RelationEdge {
  type: RelationType;
  targetId: string;
  label: string;
  note?: string;
  evidenceId?: string;
}

export interface AtomSite {
  id: string;
  element: string;
  x: number;
  y: number;
  z: number;
  radius?: number;
  color?: string;
  label?: string;
}

export interface BondSite {
  from: string;
  to: string;
  order?: 1 | 2 | 3;
}

export interface StructureModel {
  kind: 'atom' | 'molecule' | 'crystal' | 'lattice' | 'schematic' | 'amorphous';
  label: string;
  representation: 'schematic' | 'structural' | 'calculated' | 'conceptual';
  atoms: AtomSite[];
  bonds: BondSite[];
  repeat?: { x: number; y: number; z: number };
  cameraScale?: number;
  note: string;
}

export interface MatterEntity {
  id: string;
  name: string;
  shortName?: string;
  symbol?: string;
  formula?: string;
  atomicNumber?: number;
  atomicMass?: number;
  group?: number;
  period?: number;
  kind: EntityKind;
  scale: ScaleLevel;
  summary: string;
  classification: string[];
  tags: string[];
  color: string;
  components: CompositionEdge[];
  relations: RelationEdge[];
  properties: PropertyObservation[];
  evidenceIds: string[];
  structure?: StructureModel;
  defaultState?: MatterStatePreset;
  curated: boolean;
}

export interface MatterStatePreset {
  phase: 'solid' | 'liquid' | 'gas' | 'plasma' | 'aqueous' | 'mixed' | 'unknown';
  temperatureK: number;
  pressureKPa: number;
  atmosphere: Atmosphere;
  purityPercent: number;
  morphology: 'bulk' | 'powder' | 'crystal' | 'film' | 'droplet' | 'gas' | 'solution' | 'unknown';
  note?: string;
}

export type Atmosphere = 'air' | 'oxygen' | 'nitrogen' | 'argon' | 'vacuum' | 'water' | 'custom';
export type LightBand = 'none' | 'infrared' | 'visible' | 'ultraviolet' | 'x-ray';

export interface ConditionProfile {
  temperatureK: number;
  pressureKPa: number;
  atmosphere: Atmosphere;
  humidityPercent: number;
  lightBand: LightBand;
  lightIntensity: number;
  durationMinutes: number;
  additiveEntityId: string | null;
  additiveAmount: number;
  additiveUnit: 'g' | 'mol' | 'mL' | 'percent';
  electricFieldKVPerM: number;
  magneticFieldT: number;
  mechanicalStressMPa: number;
  notes: string;
}

export type TransformationModelInput =
  | 'subject'
  | keyof ConditionProfile
  | 'nearAtmosphericPressure'
  | 'normalizedDurationMinutes';

export type ModelApplicabilityStatus = 'eligible' | 'ineligible' | 'blocked';

export interface ModelApplicabilityResult {
  status: ModelApplicabilityStatus;
  reason: string;
}

export interface TransformationModelContext {
  subject: MatterEntity;
  conditions: Readonly<ConditionProfile>;
  nearAtmosphericPressure: boolean;
  durationMinutes: number;
  temperatureK: number;
}

interface TransformationModelBase {
  id: string;
  version: string;
  title: string;
  description: string;
  priority: number;
  supportedEntityIds: readonly string[] | 'all';
  requiredInputs: readonly TransformationModelInput[];
  applicabilitySummary: string;
  limitations: readonly string[];
  applicability(context: TransformationModelContext): ModelApplicabilityResult;
}

export interface OutcomeTransformationModel extends TransformationModelBase {
  kind: 'outcome';
  evaluate(context: TransformationModelContext): ExperimentOutcome;
}

export interface GuardTransformationModel extends TransformationModelBase {
  kind: 'guard';
}

export type TransformationModel = OutcomeTransformationModel | GuardTransformationModel;

export interface TransformationModelDescriptor {
  kind: TransformationModel['kind'];
  id: string;
  version: string;
  title: string;
  description: string;
  priority: number;
  supportedEntityIds: readonly string[] | 'all';
  requiredInputs: readonly TransformationModelInput[];
  applicabilitySummary: string;
  limitations: readonly string[];
}

export interface TransformationModelTraceEntry {
  modelId: string;
  modelVersion: string;
  kind: TransformationModel['kind'];
  priority: number;
  status: ModelApplicabilityStatus;
  reason: string;
}

export interface TransformationRegistryEvaluation {
  outcome: ExperimentOutcome;
  selectedModelId: string | null;
  trace: readonly TransformationModelTraceEntry[];
}

export type OutcomeCategory =
  | 'no-documented-change'
  | 'reversible-property-change'
  | 'irreversible-property-change'
  | 'phase-transition'
  | 'melting'
  | 'freezing'
  | 'vaporization'
  | 'condensation'
  | 'sublimation'
  | 'dissolution'
  | 'precipitation'
  | 'crystallization'
  | 'oxidation'
  | 'reduction'
  | 'chemical-reaction'
  | 'decomposition'
  | 'excitation'
  | 'emission'
  | 'electrical-response'
  | 'magnetic-response'
  | 'mechanical-deformation'
  | 'fracture'
  | 'surface-change'
  | 'nuclear-transformation'
  | 'unknown';

export interface OutcomeStep {
  label: string;
  detail: string;
  atMinute: number;
}

export type OutcomeTimingBasis = 'illustrative' | 'calculated';

export interface ExperimentOutcome {
  id: string;
  category: OutcomeCategory;
  title: string;
  summary: string;
  evidenceClass: EvidenceClass;
  evidenceIds: string[];
  resultingEntityIds: string[];
  changes: string[];
  unchanged: string[];
  steps: OutcomeStep[];
  timingBasis?: OutcomeTimingBasis;
  assumptions: string[];
  limitations: string[];
  confidence: 'high' | 'moderate' | 'low' | 'unknown';
  reversible: boolean | null;
  modelId: string;
  modelVersion: string;
}

export interface ExperimentRecord {
  id: string;
  name: string;
  subjectEntityId: string;
  createdAt: string;
  updatedAt: string;
  datasetVersion: string;
  conditions: ConditionProfile;
  outcome: ExperimentOutcome;
  notes: string;
}

export interface WorkspaceData {
  schemaVersion: 1;
  datasetVersion: string;
  favorites: string[];
  experiments: ExperimentRecord[];
  compareLeftId: string;
  compareRightId: string;
  theme: 'dark' | 'light';
  lastEntityId: string;
}

export interface CompositionTreeNode {
  entity: MatterEntity;
  edge?: CompositionEdge;
  children: CompositionTreeNode[];
  cycle: boolean;
}

export interface ComparisonRow {
  key: string;
  label: string;
  left: PropertyObservation | null;
  right: PropertyObservation | null;
  comparable: boolean;
  warning?: string;
}

export interface SearchResult {
  entity: MatterEntity;
  score: number;
  reasons: string[];
}
