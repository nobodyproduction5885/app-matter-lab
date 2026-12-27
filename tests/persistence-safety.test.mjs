import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  createDefaultWorkspace,
  initializeWorkspaceStorage,
  loadWorkspace,
  saveWorkspaceAndWait
} from '../dist/app/lib/storage.js';
import {
  BROWSER_RECOVERY_STORAGE_KEY,
  BrowserWorkspaceRepository
} from '../dist/app/lib/workspace-repository.js';
import { exportWorkspaceEnvelope, importWorkspaceEnvelope } from '../dist/app/lib/workspace-schema.js';

class MemoryStorage {
  #data = new Map();

  get length() { return this.#data.size; }
  clear() { this.#data.clear(); }
  getItem(key) { return this.#data.has(key) ? this.#data.get(key) : null; }
  key(index) { return [...this.#data.keys()][index] ?? null; }
  removeItem(key) { this.#data.delete(key); }
  setItem(key, value) { this.#data.set(key, String(value)); }
}

class RejectingRepository {
  kind = 'tauri-sqlite';

  async load() {
    return createDefaultWorkspace();
  }

  async save() {
    throw new Error('simulated durable-write failure');
  }

  async clear() {}

  async diagnostics() {
    return {
      backend: this.kind,
      location: 'rejecting.sqlite3',
      schemaVersion: 1,
      hasWorkspace: true,
      favoriteCount: 0,
      experimentCount: 0,
      backupCount: 0,
      sizeBytes: 0
    };
  }
}

function validExperiment() {
  return {
    id: 'experiment-safety-test',
    name: 'Safety test',
    subjectEntityId: 'compound-water',
    createdAt: '2026-09-07T12:00:00.000Z',
    updatedAt: '2026-09-07T12:00:00.000Z',
    datasetVersion: 'golden-matter-test',
    conditions: {
      temperatureK: 298.15,
      pressureKPa: 101.325,
      atmosphere: 'air',
      humidityPercent: 50,
      lightBand: 'none',
      lightIntensity: 0,
      durationMinutes: 10,
      additiveEntityId: null,
      additiveAmount: 0,
      additiveUnit: 'g',
      electricFieldKVPerM: 0,
      magneticFieldT: 0,
      mechanicalStressMPa: 0,
      notes: ''
    },
    outcome: {
      id: 'outcome-safety-test',
      category: 'unknown',
      title: 'Unknown',
      summary: 'Test outcome',
      evidenceClass: 'unknown',
      evidenceIds: ['ev-unknown'],
      resultingEntityIds: [],
      changes: [],
      unchanged: [],
      steps: [],
      assumptions: [],
      limitations: [],
      confidence: 'unknown',
      reversible: null,
      modelId: 'registry-no-match',
      modelVersion: '1.0.0'
    },
    notes: ''
  };
}

test('invalid browser workspace is preserved and protected from automatic overwrite', async () => {
  const storage = new MemoryStorage();
  const original = '{"schemaVersion":1,"broken":true}';
  storage.setItem('app-matter-lab.workspace.v1', original);
  const repository = new BrowserWorkspaceRepository(storage);

  await assert.rejects(repository.load(), /Unsupported workspace format/);
  assert.equal(storage.getItem('app-matter-lab.workspace.v1'), original);
  assert.equal(storage.getItem(BROWSER_RECOVERY_STORAGE_KEY), original);
  assert.equal((await repository.diagnostics()).backupCount, 1);
  await assert.rejects(repository.save(createDefaultWorkspace()), /protected from overwrite/);
  assert.equal(storage.getItem('app-matter-lab.workspace.v1'), original);

  await repository.clear();
  await repository.save(createDefaultWorkspace());
  assert.notEqual(storage.getItem('app-matter-lab.workspace.v1'), original);
  assert.equal(storage.getItem(BROWSER_RECOVERY_STORAGE_KEY), original, 'recovery copy remains until explicitly handled');
});

test('awaited workspace saves surface failures without advancing the loaded durable snapshot', { concurrency: false }, async () => {
  const repository = new RejectingRepository();
  await initializeWorkspaceStorage({ repository, legacyStorage: new MemoryStorage() });
  const attempted = loadWorkspace();
  attempted.lastEntityId = 'material-diamond';
  await assert.rejects(saveWorkspaceAndWait(attempted), /simulated durable-write failure/);
  assert.equal(loadWorkspace().lastEntityId, 'mineral-quartz');
});

test('portable workspace validation rejects out-of-range conditions', () => {
  const workspace = createDefaultWorkspace();
  const experiment = validExperiment();
  experiment.conditions.temperatureK = 0;
  workspace.experiments = [experiment];
  assert.throws(() => exportWorkspaceEnvelope(workspace), /Unsupported workspace format/);
});

test('portable workspace normalization preserves compatible timestamps and canonicalizes them', () => {
  const workspace = createDefaultWorkspace();
  const experiment = validExperiment();
  experiment.createdAt = '2026-09-07T12:00:00Z';
  workspace.experiments = [experiment];
  const envelope = {
    format: 'matterlab-workspace',
    schemaVersion: 1,
    exportedAt: '2026-09-07T12:00:00.000Z',
    workspace
  };
  const imported = importWorkspaceEnvelope(JSON.stringify(envelope));
  assert.equal(imported.experiments[0].createdAt, '2026-09-07T12:00:00.000Z');
});

test('success messaging for critical workspace mutations follows awaited durable writes', async () => {
  const root = path.resolve(import.meta.dirname, '..');
  const source = await readFile(path.join(root, 'src', 'components', 'app.ts'), 'utf8');
  assert.match(source, /await saveWorkspaceAndWait\(this\.state\.workspace\);\s*this\.toast\('Experiment saved'/s);
  assert.match(source, /await saveWorkspaceAndWait\(workspace\);\s*this\.toast\('Workspace imported'/s);
  assert.match(source, /await saveWorkspaceAndWait\(this\.state\.workspace\);\s*this\.toast\('Experiment deleted'/s);
  assert.match(source, /catch \(error\) \{\s*this\.state\.workspace = previous;/s);
});
