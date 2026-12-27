import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const test = spawnSync(process.execPath, ['tools/test.mjs'], { stdio: 'inherit' });
if (test.status !== 0) process.exit(test.status ?? 1);

function walk(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const full = path.join(directory, entry);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const required = ['dist/index.html', 'dist/styles.css', 'dist/app/main.js', 'dist/service-worker.js', 'dist/build-info.json'];
for (const file of required) {
  try { readFileSync(file); } catch { console.error(`Missing required build artifact: ${file}`); process.exit(1); }
}

const sourceFiles = walk('src').filter((file) => file.endsWith('.ts'));
const forbidden = sourceFiles.flatMap((file) => {
  const text = readFileSync(file, 'utf8');
  return ['TODO_PLACEHOLDER', 'FAKE_SCIENCE_RESULT'].filter((token) => text.includes(token)).map((token) => `${file}: ${token}`);
});
if (forbidden.length) {
  console.error(forbidden.join('\n'));
  process.exit(1);
}

console.log(`Static acceptance checks passed (${sourceFiles.length} TypeScript source files).`);
