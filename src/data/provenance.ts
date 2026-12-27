import type { DatasetSnapshotRecord, FieldProvenanceRecord, PropertyObservation } from '../domain/types.js';
import {
  DATASET_VERSION,
  evidenceById,
  matterEntities,
  sourceById
} from './matter.js';

const DATASET_SHA256 = '63dbfeb9badd0bba5f57a7e836ee7ec73891b9ed1b586fe8bb4415427347e2f1';

function freezeSnapshot(record: DatasetSnapshotRecord): DatasetSnapshotRecord {
  return Object.freeze({
    ...record,
    paths: Object.freeze([...record.paths]),
    sourceIds: Object.freeze([...record.sourceIds])
  });
}

function freezeFieldProvenance(record: FieldProvenanceRecord): FieldProvenanceRecord {
  return Object.freeze({
    ...record,
    sourceIds: Object.freeze([...record.sourceIds])
  });
}

export const datasetSnapshots: readonly DatasetSnapshotRecord[] = Object.freeze([
  freezeSnapshot({
    id: 'snapshot-golden-matter-0.2.0',
    datasetVersion: DATASET_VERSION,
    kind: 'bundled-curated',
    capturedAt: '2026-09-23T19:06:18.000Z',
    datasetSha256: DATASET_SHA256,
    paths: ['src/data/matter.ts', 'src/data/periodic.ts'],
    sourceIds: ['src-curated'],
    description: 'Content-addressed snapshot of the bundled golden matter and periodic identity data accepted with scientific-trust hardening. This identifies Matter Lab curated bytes, not a raw export from an external source system.',
    licenseNote: 'Application-authored snapshot metadata follows the repository license. External source terms remain attached to the field-level source records.',
    externalRawDataIncluded: false
  })
]);

export const datasetSnapshotById = new Map(datasetSnapshots.map((snapshot) => [snapshot.id, snapshot]));

export const fieldProvenanceRecords: readonly FieldProvenanceRecord[] = Object.freeze([
  freezeFieldProvenance({
    id: 'prov-p-water-density-value',
    targetKind: 'property',
    targetId: 'p-water-density',
    fieldPath: 'value',
    snapshotId: 'snapshot-golden-matter-0.2.0',
    evidenceId: 'ev-phase-reference',
    sourceIds: ['src-nist'],
    method: 'Curated reference transcription into the golden dataset.',
    note: 'Representative liquid-water density near the property conditions; not a continuous equation of state.'
  }),
  freezeFieldProvenance({
    id: 'prov-p-water-melt-value',
    targetKind: 'property',
    targetId: 'p-water-melt',
    fieldPath: 'value',
    snapshotId: 'snapshot-golden-matter-0.2.0',
    evidenceId: 'ev-phase-reference',
    sourceIds: ['src-nist'],
    method: 'Curated rounded phase-threshold transcription.',
    note: 'Near atmospheric pressure only; does not encode supercooling, nucleation, or pressure dependence.'
  }),
  freezeFieldProvenance({
    id: 'prov-p-quartz-density-value',
    targetKind: 'property',
    targetId: 'p-quartz-density',
    fieldPath: 'value',
    snapshotId: 'snapshot-golden-matter-0.2.0',
    evidenceId: 'ev-mineral-reference',
    sourceIds: ['src-rruff'],
    method: 'Curated representative mineral-property transcription.',
    note: 'Representative pure-specimen value; natural samples vary with inclusions and defects.'
  }),
  freezeFieldProvenance({
    id: 'prov-p-quartz-transition-value',
    targetKind: 'property',
    targetId: 'p-quartz-transition',
    fieldPath: 'value',
    snapshotId: 'snapshot-golden-matter-0.2.0',
    evidenceId: 'ev-phase-reference',
    sourceIds: ['src-curated'],
    method: 'Matter Lab curated rounded transition threshold.',
    note: 'Demonstration threshold only; this record is not a complete silica phase diagram.'
  }),
  freezeFieldProvenance({
    id: 'prov-p-halite-density-value',
    targetKind: 'property',
    targetId: 'p-halite-density',
    fieldPath: 'value',
    snapshotId: 'snapshot-golden-matter-0.2.0',
    evidenceId: 'ev-mineral-reference',
    sourceIds: ['src-rruff'],
    method: 'Curated representative mineral-property transcription.',
    note: 'Representative halite density; specimen conditions and impurities remain relevant.'
  }),
  freezeFieldProvenance({
    id: 'prov-p-halite-melt-value',
    targetKind: 'property',
    targetId: 'p-halite-melt',
    fieldPath: 'value',
    snapshotId: 'snapshot-golden-matter-0.2.0',
    evidenceId: 'ev-phase-reference',
    sourceIds: ['src-nist'],
    method: 'Curated rounded phase-threshold transcription.',
    note: 'Nominal NaCl near atmospheric pressure; no heat-transfer or kinetic model is implied.'
  }),
  freezeFieldProvenance({
    id: 'prov-p-fe-number-value',
    targetKind: 'property',
    targetId: 'p-fe-number',
    fieldPath: 'value',
    snapshotId: 'snapshot-golden-matter-0.2.0',
    evidenceId: 'ev-periodic-identity',
    sourceIds: ['src-iupac'],
    method: 'Canonical periodic identity transcription.',
    note: 'Atomic number is an identity field rather than a condition-dependent material property.'
  }),
  freezeFieldProvenance({
    id: 'prov-p-fe-mass-value',
    targetKind: 'property',
    targetId: 'p-fe-mass',
    fieldPath: 'value',
    snapshotId: 'snapshot-golden-matter-0.2.0',
    evidenceId: 'ev-periodic-identity',
    sourceIds: ['src-iupac'],
    method: 'Canonical standard atomic-weight transcription.',
    note: 'Standard atomic weight can depend on isotopic composition and reference conventions.'
  }),
  freezeFieldProvenance({
    id: 'prov-p-fe-density-value',
    targetKind: 'property',
    targetId: 'p-fe-density',
    fieldPath: 'value',
    snapshotId: 'snapshot-golden-matter-0.2.0',
    evidenceId: 'ev-phase-reference',
    sourceIds: ['src-nist'],
    method: 'Curated representative reference-property transcription.',
    note: 'Near-room-temperature density for elemental iron; not an alloy or temperature-dependent density model.'
  }),
  freezeFieldProvenance({
    id: 'prov-p-diamond-hardness-value',
    targetKind: 'property',
    targetId: 'p-diamond-hardness',
    fieldPath: 'value',
    snapshotId: 'snapshot-golden-matter-0.2.0',
    evidenceId: 'ev-mineral-reference',
    sourceIds: ['src-rruff'],
    method: 'Curated mineral-reference transcription.',
    note: 'Mohs hardness is ordinal and should not be treated as a linear mechanical-strength scale.'
  }),
  freezeFieldProvenance({
    id: 'prov-p-diamond-density-value',
    targetKind: 'property',
    targetId: 'p-diamond-density',
    fieldPath: 'value',
    snapshotId: 'snapshot-golden-matter-0.2.0',
    evidenceId: 'ev-mineral-reference',
    sourceIds: ['src-rruff'],
    method: 'Curated representative mineral-property transcription.',
    note: 'Representative density for diamond; defects and inclusions can change specimen values.'
  }),
  freezeFieldProvenance({
    id: 'prov-p-granite-density-value',
    targetKind: 'property',
    targetId: 'p-granite-density',
    fieldPath: 'value',
    snapshotId: 'snapshot-golden-matter-0.2.0',
    evidenceId: 'ev-mineral-reference',
    sourceIds: ['src-curated'],
    method: 'Matter Lab curated representative bulk range.',
    note: 'Granite is polymineralic; density varies with modal composition, porosity, and specimen history.'
  })
]);

export const fieldProvenanceById = new Map(fieldProvenanceRecords.map((record) => [record.id, record]));

const propertyById = new Map<string, PropertyObservation>();
for (const entity of matterEntities) {
  for (const property of entity.properties) propertyById.set(property.id, property);
}

export function fieldProvenanceFor(targetId: string, fieldPath?: string): readonly FieldProvenanceRecord[] {
  return fieldProvenanceRecords.filter((record) =>
    record.targetId === targetId && (fieldPath === undefined || record.fieldPath === fieldPath)
  );
}

export function validateProvenanceRegistry(): void {
  if (new Set(datasetSnapshots.map((snapshot) => snapshot.id)).size !== datasetSnapshots.length) {
    throw new Error('Duplicate dataset snapshot ID.');
  }
  if (new Set(fieldProvenanceRecords.map((record) => record.id)).size !== fieldProvenanceRecords.length) {
    throw new Error('Duplicate field provenance ID.');
  }

  for (const snapshot of datasetSnapshots) {
    if (!/^golden-matter-\d+\.\d+\.\d+$/.test(snapshot.datasetVersion)) {
      throw new Error(`Invalid dataset snapshot version: ${snapshot.id}`);
    }
    if (!/^[0-9a-f]{64}$/.test(snapshot.datasetSha256)) {
      throw new Error(`Dataset snapshot revision must be a dataset SHA-256: ${snapshot.id}`);
    }
    if (snapshot.paths.length === 0 || snapshot.paths.some((path) => !path.trim())) {
      throw new Error(`Dataset snapshot must declare repository paths: ${snapshot.id}`);
    }
    for (const sourceId of snapshot.sourceIds) {
      if (!sourceById.has(sourceId)) throw new Error(`Dataset snapshot ${snapshot.id} references unknown source ${sourceId}.`);
    }
  }

  for (const record of fieldProvenanceRecords) {
    const snapshot = datasetSnapshotById.get(record.snapshotId);
    if (!snapshot) throw new Error(`Field provenance ${record.id} references unknown snapshot ${record.snapshotId}.`);
    if (snapshot.datasetVersion !== DATASET_VERSION) {
      throw new Error(`Field provenance ${record.id} points to snapshot from a different bundled dataset version.`);
    }
    if (record.targetKind !== 'property') throw new Error(`Unsupported provenance target kind: ${record.id}`);
    const property = propertyById.get(record.targetId);
    if (!property) throw new Error(`Field provenance ${record.id} references unknown property ${record.targetId}.`);
    if (!(record.fieldPath in property)) {
      throw new Error(`Field provenance ${record.id} references missing field ${record.fieldPath} on ${record.targetId}.`);
    }
    const evidence = evidenceById.get(record.evidenceId);
    if (!evidence) throw new Error(`Field provenance ${record.id} references unknown evidence ${record.evidenceId}.`);
    if (property.evidenceId !== record.evidenceId) {
      throw new Error(`Field provenance ${record.id} evidence does not match the property's declared evidence.`);
    }
    if (record.sourceIds.length === 0) throw new Error(`Field provenance ${record.id} must declare at least one source.`);
    for (const sourceId of record.sourceIds) {
      if (!sourceById.has(sourceId)) throw new Error(`Field provenance ${record.id} references unknown source ${sourceId}.`);
      if (!evidence.sourceIds.includes(sourceId)) {
        throw new Error(`Field provenance ${record.id} source ${sourceId} is not declared by evidence ${record.evidenceId}.`);
      }
    }
  }
}

validateProvenanceRegistry();
