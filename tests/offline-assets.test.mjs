import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

async function listJavaScript(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listJavaScript(target));
    else if (entry.isFile() && entry.name.endsWith('.js')) files.push(target);
  }
  return files;
}

test('service-worker install list covers every compiled application module', async () => {
  const root = path.resolve(import.meta.dirname, '..');
  const appRoot = path.join(root, 'dist', 'app');
  const serviceWorker = await readFile(path.join(root, 'dist', 'service-worker.js'), 'utf8');
  const compiled = (await listJavaScript(appRoot))
    .map((file) => `./app/${path.relative(appRoot, file).split(path.sep).join('/')}`)
    .sort();
  const missing = compiled.filter((asset) => !serviceWorker.includes(`'${asset}'`));
  assert.deepEqual(missing, [], `Offline install list is missing: ${missing.join(', ')}`);
});
