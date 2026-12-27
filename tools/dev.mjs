import { spawn } from 'node:child_process';
import process from 'node:process';

const build = spawn(process.execPath, ['tools/build.mjs'], { stdio: 'inherit', shell: false });
build.on('exit', (code) => {
  if (code !== 0) process.exit(code ?? 1);
  const server = spawn(process.execPath, ['tools/serve.mjs', 'dist'], { stdio: 'inherit', shell: false });
  const watcher = spawn('tsc', ['-p', 'tsconfig.json', '--watch', '--preserveWatchOutput'], { stdio: 'inherit', shell: process.platform === 'win32' });
  const stop = () => { server.kill('SIGTERM'); watcher.kill('SIGTERM'); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
});
