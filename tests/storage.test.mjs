import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultWorkspace, exportWorkspace, importWorkspace, toggleFavorite } from '../dist/app/lib/storage.js';

test('workspace export and import preserve schema and favorites', () => {
  let workspace = createDefaultWorkspace();
  workspace = toggleFavorite(workspace, 'material-diamond');
  const raw = exportWorkspace(workspace);
  const imported = importWorkspace(raw);
  assert.equal(imported.schemaVersion, 1);
  assert.ok(imported.favorites.includes('material-diamond'));
});

test('workspace import rejects unrelated JSON', () => {
  assert.throws(() => importWorkspace('{"hello":"world"}'), /Unsupported workspace format/);
});
