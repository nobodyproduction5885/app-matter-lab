import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultConditions, evaluateExperiment } from '../dist/app/lib/engine.js';
import {
  createDefaultWorkspace,
  exportWorkspace,
  flushWorkspacePersistence,
  getWorkspacePersistenceStatus,
  importWorkspace,
  initializeWorkspaceStorage,
  loadWorkspace,
  resetWorkspace,
  restoreLatestWorkspaceBackup,
  saveWorkspace
} from '../dist/app/lib/storage.js';
import { BrowserWorkspaceRepository } from '../dist/app/lib/workspace-repository.js';

class MemoryStorage {
  #data = new Map();

  get length() { return this.#data.size; }
  clear() { this.#data.clear(); }
  getItem(key) { return this.#data.has(key) ? this.#data.get(key) : null; }
  key(index) { return [...this.#data.keys()][index] ?? null; }
  removeItem(key) { this.#data.delete(key); }
  setItem(key, value) { this.#data.set(key, String(value)); }
}

function receipt(workspace, migratedLegacy = false, backend = 'tauri-sqlite') {
  return {
    backend,
    schemaVersion: workspace.schemaVersion,
    savedAt: new Date().toISOString(),
    favoriteCount: workspace.favorites.length,
    experimentCount: workspace.experiments.length,
    migratedLegacy
  };
}

class FakeTauriRepository {
  kind = 'tauri-sqlite';
  workspace = null;
  backups = [];
  latestBackup = null;
  operations = [];
  saveDelays = [];
  failLoad = false;

  async load() {
    if (this.failLoad) throw new Error('native database unavailable');
    return this.workspace ? structuredClone(this.workspace) : null;
  }

  async save(workspace) {
    const delay = this.saveDelays.shift() ?? 0;
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    this.workspace = structuredClone(workspace);
    this.operations.push(`save:${workspace.lastEntityId}`);
    return receipt(workspace);
  }

  async clear() {
    this.workspace = null;
    this.operations.push('clear');
  }

  async diagnostics() {
    return {
      backend: this.kind,
      location: 'test.sqlite3',
      schemaVersion: 1,
      hasWorkspace: this.workspace !== null,
      favoriteCount: this.workspace?.favorites.length ?? 0,
      experimentCount: this.workspace?.experiments.length ?? 0,
      backupCount: this.backups.length,
      sizeBytes: 128
    };
  }

  async importLegacy(snapshot) {
    this.backups.push(snapshot.sourceJson);
    this.latestBackup = structuredClone(snapshot.workspace);
    this.workspace = structuredClone(snapshot.workspace);
    this.operations.push('migrate');
    return receipt(snapshot.workspace, true);
  }

  async restoreLatestLegacyBackup() {
    if (!this.latestBackup) return null;
    this.workspace = structuredClone(this.latestBackup);
    this.operations.push('restore');
    return structuredClone(this.workspace);
  }
}

function workspaceWithExperiment() {
  const workspace = createDefaultWorkspace();
  const conditions = defaultConditions({
    id: 'compound-water',
    name: 'Water',
    defaultState: { temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air' }
  });
  const outcome = evaluateExperiment('compound-water', { ...conditions, temperatureK: 260 });
  workspace.experiments = [{
    id: 'experiment-version-test',
    name: 'Water version preservation',
    subjectEntityId: 'compound-water',
    createdAt: '2026-08-31T00:00:00.000Z',
    updatedAt: '2026-08-31T00:00:00.000Z',
    datasetVersion: 'historic-dataset-0.0.7',
    conditions,
    outcome: { ...outcome, modelVersion: 'historic-model-0.4.2' },
    notes: ''
  }];
  return workspace;
}

test('browser repository round-trips and clears a workspace', { concurrency: false }, async () => {
  const storage = new MemoryStorage();
  const repository = new BrowserWorkspaceRepository(storage);
  const workspace = createDefaultWorkspace();
  workspace.lastEntityId = 'element-fe';

  await repository.save(workspace);
  assert.equal((await repository.load()).lastEntityId, 'element-fe');
  assert.equal((await repository.diagnostics()).hasWorkspace, true);

  await repository.clear();
  assert.equal(await repository.load(), null);
});

test('initialization migrates legacy browser state once and verifies the native copy', { concurrency: false }, async () => {
  await flushWorkspacePersistence();
  const storage = new MemoryStorage();
  const legacy = workspaceWithExperiment();
  storage.setItem('app-matter-lab.workspace.v1', JSON.stringify(legacy));
  const repository = new FakeTauriRepository();

  const first = await initializeWorkspaceStorage({ repository, legacyStorage: storage });
  assert.equal(first.backend, 'tauri-sqlite');
  assert.equal(first.migratedLegacy, true);
  assert.equal(repository.backups.length, 1);
  assert.equal(loadWorkspace().experiments[0].outcome.modelVersion, 'historic-model-0.4.2');

  const second = await initializeWorkspaceStorage({ repository, legacyStorage: storage });
  assert.equal(second.migratedLegacy, false);
  assert.equal(repository.backups.length, 1);
  assert.notEqual(storage.getItem('app-matter-lab.workspace.v1'), null, 'legacy recovery copy should be retained');
});

test('failed native initialization degrades to the intact browser workspace', { concurrency: false }, async () => {
  await flushWorkspacePersistence();
  const storage = new MemoryStorage();
  const legacy = createDefaultWorkspace();
  legacy.lastEntityId = 'material-diamond';
  storage.setItem('app-matter-lab.workspace.v1', JSON.stringify(legacy));
  const repository = new FakeTauriRepository();
  repository.failLoad = true;

  const status = await initializeWorkspaceStorage({ repository, legacyStorage: storage });
  assert.equal(status.backend, 'browser-local-storage');
  assert.equal(status.state, 'degraded');
  assert.match(status.lastError, /native database unavailable/);
  assert.equal(loadWorkspace().lastEntityId, 'material-diamond');
});

test('queued saves preserve invocation order even when the first write is slower', { concurrency: false }, async () => {
  await flushWorkspacePersistence();
  const repository = new FakeTauriRepository();
  repository.workspace = createDefaultWorkspace();
  repository.saveDelays = [25, 0];
  await initializeWorkspaceStorage({ repository, legacyStorage: new MemoryStorage() });

  const first = loadWorkspace();
  first.lastEntityId = 'element-fe';
  saveWorkspace(first);
  const second = loadWorkspace();
  second.lastEntityId = 'material-diamond';
  saveWorkspace(second);
  await flushWorkspacePersistence();

  assert.deepEqual(repository.operations.slice(-2), ['save:element-fe', 'save:material-diamond']);
  assert.equal(repository.workspace.lastEntityId, 'material-diamond');
  assert.equal(getWorkspacePersistenceStatus().pendingWrites, 0);
});

test('reset followed by the app save writes defaults after the clear transaction', { concurrency: false }, async () => {
  await flushWorkspacePersistence();
  const repository = new FakeTauriRepository();
  repository.workspace = workspaceWithExperiment();
  await initializeWorkspaceStorage({ repository, legacyStorage: new MemoryStorage() });

  const defaults = resetWorkspace();
  saveWorkspace(defaults);
  await flushWorkspacePersistence();

  assert.deepEqual(repository.operations.slice(-2), ['clear', 'save:mineral-quartz']);
  assert.equal(repository.workspace.experiments.length, 0);
});

test('workspace import rejects malformed nested experiment data', () => {
  const baseline = JSON.parse(exportWorkspace(workspaceWithExperiment()));
  const invalidCases = [
    (value) => { delete value.workspace.experiments[0].outcome.modelVersion; },
    (value) => { value.workspace.experiments[0].name = ''; },
    (value) => { value.workspace.experiments[0].outcome.evidenceIds = ['']; },
    (value) => { value.workspace.experiments[0].outcome.steps[0].label = ''; },
    (value) => { value.workspace.experiments[0].conditions.atmosphere = 'unsupported'; },
    (value) => { value.workspace.experiments[0].conditions.additiveEntityId = ''; },
    (value) => { value.workspace.experiments[0].outcome.category = 'unsupported'; },
    (value) => { value.workspace.experiments[0].outcome.timingBasis = 'kinetic-guess'; },
    (value) => { delete value.workspace.experiments[0].outcome.reversible; },
    (value) => { value.workspace.compareLeftId = ''; }
  ];

  for (const invalidate of invalidCases) {
    const candidate = structuredClone(baseline);
    invalidate(candidate);
    assert.throws(() => importWorkspace(JSON.stringify(candidate)), /Unsupported workspace format/);
  }
});

test('workspace round-trip preserves saved dataset and model versions', () => {
  const workspace = workspaceWithExperiment();
  const imported = importWorkspace(exportWorkspace(workspace));
  assert.equal(imported.experiments[0].datasetVersion, 'historic-dataset-0.0.7');
  assert.equal(imported.experiments[0].outcome.modelVersion, 'historic-model-0.4.2');
});


test('latest verified migration backup can replace the native workspace', { concurrency: false }, async () => {
  await flushWorkspacePersistence();
  const repository = new FakeTauriRepository();
  const backup = createDefaultWorkspace();
  backup.lastEntityId = 'compound-water';
  repository.latestBackup = structuredClone(backup);
  repository.workspace = createDefaultWorkspace();
  repository.workspace.lastEntityId = 'material-diamond';
  await initializeWorkspaceStorage({ repository, legacyStorage: new MemoryStorage() });

  const restored = await restoreLatestWorkspaceBackup();
  assert.equal(restored.lastEntityId, 'compound-water');
  assert.equal(loadWorkspace().lastEntityId, 'compound-water');
  assert.equal(repository.operations.at(-1), 'restore');
});

test('browser repository remains usable as an in-memory session when Storage is unavailable', async () => {
  const repository = new BrowserWorkspaceRepository(null);
  const workspace = createDefaultWorkspace();
  const write = await repository.save(workspace);
  assert.equal(write.backend, 'browser-local-storage');
  assert.equal(await repository.load(), null);
  assert.equal((await repository.diagnostics()).location, 'memory-only session cache');
});
