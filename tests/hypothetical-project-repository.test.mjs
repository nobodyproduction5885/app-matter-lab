import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BrowserHypotheticalProjectRepository,
  HYPOTHETICAL_LIBRARY_FORMAT,
  HYPOTHETICAL_LIBRARY_STORAGE_KEY,
  HYPOTHETICAL_LIBRARY_RECOVERY_KEY,
  HYPOTHETICAL_LIBRARY_MAX_PROJECTS,
  parseHypotheticalLibrary
} from '../dist/app/lib/hypothetical-project-repository.js';
import { createDefaultWorkspace } from '../dist/app/lib/workspace-schema.js';

const fixture = JSON.parse(readFileSync(
  'tests/fixtures/hypothetical-builder/valid-iron-carbon.json', 'utf8'
));

class MemoryStorage {
  data = new Map();
  failWriteTo = null;
  failRead = false;
  tamperOnce = null;

  get length() { return this.data.size; }
  key(index) { return [...this.data.keys()][index] ?? null; }
  getItem(key) {
    if (this.failRead) throw new Error('Storage denied');
    return this.data.has(key) ? this.data.get(key) : null;
  }
  setItem(key, value) {
    if (key === this.failWriteTo) throw new Error('QuotaExceededError');
    if (this.tamperOnce !== null && key === HYPOTHETICAL_LIBRARY_STORAGE_KEY) {
      this.data.set(key, this.tamperOnce);
      this.tamperOnce = null;
      return;
    }
    this.data.set(key, String(value));
  }
  removeItem(key) { this.data.delete(key); }
  clear() { this.data.clear(); }
}

function candidate(id='user-matter-acceptance-a') {
  return { ...structuredClone(fixture), id };
}

test('separate browser project library initializes empty without touching workspace or writing defaults', async () => {
  const storage = new MemoryStorage();
  const workspaceJson = JSON.stringify(createDefaultWorkspace());
  storage.setItem('app-matter-lab.workspace.v1', workspaceJson);
  const library = new BrowserHypotheticalProjectRepository(storage);
  const initial = await library.list();
  assert.equal(initial.format, HYPOTHETICAL_LIBRARY_FORMAT);
  assert.equal(initial.schemaVersion, 1);
  assert.equal(initial.revision, 0);
  assert.equal(initial.updatedAt, null);
  assert.deepEqual(initial.projects, []);
  assert.equal(storage.getItem(HYPOTHETICAL_LIBRARY_STORAGE_KEY), null);
  assert.equal(storage.getItem('app-matter-lab.workspace.v1'), workspaceJson);
  assert.deepEqual(await library.diagnostics(), {
    backend: 'browser-local-storage',
    location: HYPOTHETICAL_LIBRARY_STORAGE_KEY,
    schemaVersion: 1, revision: 0, projectCount: 0, sizeBytes: 0,
    hasRecovery: false, writeProtected: false
  });
});

test('explicit create has confirmed readback, survives fresh adapter and preserves source timestamps', async () => {
  const storage = new MemoryStorage();
  const library = new BrowserHypotheticalProjectRepository(storage);
  const project = candidate();
  const receipt = await library.save(project, { mode: 'create', expectedRevision: 0 });
  assert.equal(receipt.action, 'create');
  assert.equal(receipt.verifiedReadback, true);
  assert.equal(receipt.revision, 1);
  assert.equal(receipt.projectCount, 1);
  assert.equal(receipt.projectId, project.id);
  assert.match(receipt.savedAt, /^\d{4}-\d{2}-\d{2}T/);
  const reopened = new BrowserHypotheticalProjectRepository(storage);
  assert.deepEqual(await reopened.load(project.id), project);
  const snap = await reopened.list();
  assert.deepEqual(snap.projects, [project]);
  assert.equal(snap.revision, 1);
  assert.equal(snap.projects[0].createdAt, fixture.createdAt);
  assert.equal(snap.projects[0].datasetVersion, fixture.datasetVersion);
  assert.equal(snap.projects[0].evidenceClass, 'hypothesis');
  snap.projects[0].name = 'external mutation';
  assert.equal((await reopened.load(project.id)).name, project.name);
});

test('replace and delete require explicit mode and revision, and preserve unrelated project IDs', async () => {
  const storage = new MemoryStorage();
  const library = new BrowserHypotheticalProjectRepository(storage);
  const a = candidate('user-matter-alpha');
  const b = candidate('user-matter-beta');
  await library.save(a, { mode:'create', expectedRevision:0 });
  await library.save(b, { mode:'create', expectedRevision:1 });
  assert.equal((await library.list()).projects.length, 2);
  const edited = { ...a, name:'Reviewable edited hypothetical', updatedAt:'2026-10-15T10:00:00.000Z' };
  await assert.rejects(library.save(edited, { mode:'create', expectedRevision:2 }), /already exists/);
  await assert.rejects(library.save(edited, { mode:'replace', expectedRevision:1 }), /Stale/);
  const replaced = await library.save(edited, { mode:'replace', expectedRevision:2 });
  assert.equal(replaced.revision, 3);
  assert.equal(replaced.action, 'replace');
  assert.deepEqual(await library.load(a.id), edited);
  assert.deepEqual(await library.load(b.id), b);
  await assert.rejects(library.delete(b.id, 2), /Stale/);
  const removed = await library.delete(a.id, 3);
  assert.equal(removed.revision, 4);
  assert.equal(removed.action, 'delete');
  assert.equal(await library.load(a.id), null);
  assert.deepEqual((await library.list()).projects, [b]);
  await assert.rejects(library.delete(a.id, 4), /nonexistent/);
});

test('stale concurrent editors cannot overwrite a later library revision', async () => {
  const storage = new MemoryStorage();
  const one = new BrowserHypotheticalProjectRepository(storage);
  const two = new BrowserHypotheticalProjectRepository(storage);
  const revisionFromSecondEditor = (await two.list()).revision;
  await one.save(candidate('user-matter-latest'), { mode:'create', expectedRevision:0 });
  await assert.rejects(
    two.save(candidate('user-matter-overwrite'), {mode:'create', expectedRevision:revisionFromSecondEditor}),
    /Stale/
  );
  assert.deepEqual((await one.list()).projects.map(p=>p.id), ['user-matter-latest']);
});

test('save never silently replaces an ID, creation time, source dataset, or older update time', async () => {
  const storage=new MemoryStorage();
  const repo=new BrowserHypotheticalProjectRepository(storage);
  const project=candidate();
  await repo.save(project,{mode:'create',expectedRevision:0});
  await assert.rejects(repo.save(candidate('user-matter-unknown'),{mode:'replace',expectedRevision:1}),/unknown project/);
  await assert.rejects(repo.save({...project,createdAt:'2026-10-15T01:00:00.000Z',updatedAt:'2026-10-15T01:00:00.000Z'},{mode:'replace',expectedRevision:1}),/identity, source dataset/);
  await assert.rejects(repo.save({...project,datasetVersion:'golden-matter-0.1.0'},{mode:'replace',expectedRevision:1}),/identity, source dataset/);
  await assert.rejects(repo.save({...project,updatedAt:'2026-09-01T01:00:00.000Z'},{mode:'replace',expectedRevision:1}),/chronological|identity, source dataset/);
  assert.deepEqual(await repo.load(project.id),project);
});

test('invalid projects and hypothetical-to-measured promotion are refused without modifying library', async () => {
  const storage = new MemoryStorage();
  const repo = new BrowserHypotheticalProjectRepository(storage);
  const invalid = [
    { ...candidate(), evidenceClass:'measured' },
    { ...candidate(), components:[...fixture.components,fixture.components[0]] },
    { ...candidate(), components:[...fixture.components.slice(0,1),{...fixture.components[1],amount:0.5}] },
    { ...candidate(), components:[...fixture.components.slice(0,1),{...fixture.components[1],unit:'count'}] },
    { ...candidate(), schemaVersion:2 }
  ];
  for (const project of invalid) {
    await assert.rejects(repo.save(project,{mode:'create',expectedRevision:0}));
  }
  assert.equal(storage.getItem(HYPOTHETICAL_LIBRARY_STORAGE_KEY),null);
  assert.equal((await repo.list()).revision,0);
});

test('stored unknown/future schema, malformed JSON and duplicate IDs fail closed with raw recovery bytes', async () => {
  const corrupt = [
    '{"format":"matterlab-hypothetical-library",',
    JSON.stringify({format:HYPOTHETICAL_LIBRARY_FORMAT,schemaVersion:2,revision:0,updatedAt:null,projects:[]}),
    JSON.stringify({format:HYPOTHETICAL_LIBRARY_FORMAT,schemaVersion:1,revision:1,
      updatedAt:'2026-10-15T10:00:00.000Z',projects:[candidate(),candidate()]}),
    JSON.stringify({format:HYPOTHETICAL_LIBRARY_FORMAT,schemaVersion:1,revision:1,
      updatedAt:'2026-10-15T10:00:00.000Z',projects:[{...candidate(),evidenceClass:'measured'}]})
  ];
  for (const raw of corrupt) {
    const storage = new MemoryStorage();
    storage.setItem(HYPOTHETICAL_LIBRARY_STORAGE_KEY,raw);
    const repo=new BrowserHypotheticalProjectRepository(storage);
    await assert.rejects(repo.list());
    assert.equal(storage.getItem(HYPOTHETICAL_LIBRARY_STORAGE_KEY),raw);
    assert.equal(storage.getItem(HYPOTHETICAL_LIBRARY_RECOVERY_KEY),raw);
    assert.equal(await repo.readRecoveryJson(),raw);
    const status=await repo.diagnostics();
    assert.equal(status.writeProtected,true);
    assert.equal(status.hasRecovery,true);
    assert.equal(status.revision,null);
    await assert.rejects(repo.save(candidate(),{mode:'create',expectedRevision:0}),/write-protected|write-protected|protected/);
    assert.equal(storage.getItem(HYPOTHETICAL_LIBRARY_STORAGE_KEY),raw);
  }
});

test('quota rejection and corrupted readback preserve the verified last good record', async () => {
  const storage=new MemoryStorage();
  const repo=new BrowserHypotheticalProjectRepository(storage);
  await repo.save(candidate(),{mode:'create',expectedRevision:0});
  const before=storage.getItem(HYPOTHETICAL_LIBRARY_STORAGE_KEY);
  storage.failWriteTo=HYPOTHETICAL_LIBRARY_STORAGE_KEY;
  await assert.rejects(repo.save(candidate('user-matter-quota'),{mode:'create',expectedRevision:1}),/previous record was preserved/);
  storage.failWriteTo=null;
  assert.equal(storage.getItem(HYPOTHETICAL_LIBRARY_STORAGE_KEY),before);
  storage.tamperOnce='{"broken":true}';
  await assert.rejects(repo.save(candidate('user-matter-readback'),{mode:'create',expectedRevision:1}),/readback|read back|previous record was preserved/);
  assert.equal(storage.getItem(HYPOTHETICAL_LIBRARY_STORAGE_KEY),before);
  assert.equal((await repo.list()).projects.length,1);
});

test('repository cannot be redirected to overwrite accepted workspace keys', () => {
  const storage=new MemoryStorage();
  assert.throws(
    () => new BrowserHypotheticalProjectRepository(storage,'app-matter-lab.workspace.v1',HYPOTHETICAL_LIBRARY_RECOVERY_KEY),
    /reserved archive\/recovery keys/
  );
  assert.throws(
    () => new BrowserHypotheticalProjectRepository(storage,HYPOTHETICAL_LIBRARY_STORAGE_KEY,'app-matter-lab.workspace.recovery.v1'),
    /reserved archive\/recovery keys/
  );
});

test('no browser storage never pretends to persist in memory', async () => {
  const repo=new BrowserHypotheticalProjectRepository(null);
  await assert.rejects(repo.list(),/Durable browser storage is unavailable/);
  await assert.rejects(repo.save(candidate(),{mode:'create',expectedRevision:0}),/Durable browser storage is unavailable/);
  await assert.rejects(repo.delete(fixture.id,0),/Durable browser storage is unavailable/);
});

test('stored exact schema survives a separate parse, rejecting unknown envelope properties', () => {
  const envelope={format:HYPOTHETICAL_LIBRARY_FORMAT,schemaVersion:1,revision:1,
    updatedAt:'2026-10-15T10:00:00.000Z',projects:[candidate()]};
  assert.deepEqual(parseHypotheticalLibrary(JSON.stringify(envelope)),envelope);
  assert.throws(()=>parseHypotheticalLibrary(JSON.stringify({...envelope,extra:true})),/unknown or missing/);
  assert.throws(()=>parseHypotheticalLibrary(JSON.stringify({...envelope,revision:-1})),/revision is invalid/);
  assert.throws(()=>parseHypotheticalLibrary(JSON.stringify({...envelope,updatedAt:'no'})),/timestamp/);
});

test('library project cap and one MiB envelope cap fail before changing previous data', async () => {
  const storage=new MemoryStorage();
  const repo=new BrowserHypotheticalProjectRepository(storage);
  const steps=Array.from({length:20},(_,i)=>({
    id:'step-'+i,description:'a'.repeat(240),status:'assumed',
    conditions:'b'.repeat(500),sourceNote:'c'.repeat(240)
  }));
  let rev=0;
  let wasRejected=false;
  for(let i=0;i<HYPOTHETICAL_LIBRARY_MAX_PROJECTS;i++){
    const project={...candidate('user-matter-sized-'+i),notes:'n'.repeat(2000),processingSteps:steps};
    try {
      const result=await repo.save(project,{mode:'create',expectedRevision:rev});
      rev=result.revision;
    }catch(error){
      assert.match(String(error),/1 MiB storage limit/);
      wasRejected=true;
      break;
    }
  }
  assert.equal(wasRejected,true);
  const snapshot=await repo.list();
  assert.equal(snapshot.revision,rev);
  assert.equal(snapshot.projects.length,rev);
});
