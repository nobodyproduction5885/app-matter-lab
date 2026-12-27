import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';

const build = spawnSync(process.execPath, ['tools/build.mjs'], { stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status ?? 1);

const testFiles = readdirSync('tests')
  .filter((file) => file.endsWith('.test.mjs'))
  .sort()
  .map((file) => path.join('tests', file));

if (testFiles.length === 0) {
  console.error('No test files found.');
  process.exit(1);
}

const tests = spawnSync(process.execPath, ['--test', ...testFiles], { stdio: 'inherit' });
process.exit(tests.status ?? 1);
