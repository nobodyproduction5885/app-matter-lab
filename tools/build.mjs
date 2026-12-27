import './verify-dataset.mjs';
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const localTsc = path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'tsc.cmd' : 'tsc');
const compiler = existsSync(localTsc) ? localTsc : 'tsc';

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(path.join(root, 'public'), dist, { recursive: true });
if (existsSync(path.join(root,'docs'))) await cp(path.join(root,'docs'),path.join(dist,'docs'),{recursive:true});

const result = spawnSync(compiler, ['-p', path.join(root, 'tsconfig.json'), '--pretty', 'false'], {
  cwd: root,
  encoding: 'utf8',
  stdio: 'pipe',
  shell: process.platform === 'win32'
});

if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
if (result.status !== 0) process.exit(result.status ?? 1);

await writeFile(path.join(dist, 'build-info.json'), JSON.stringify({
  application: 'app-matter-lab',
  version: '0.1.0',
  dataset: 'golden-matter-0.2.0',
  builtAt: new Date().toISOString(),
  runtimeDependencies: 0
}, null, 2));

console.log(`Matter Lab production build created at ${dist}`);
