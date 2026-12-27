import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(process.cwd(), process.argv[2] ?? 'dist');
const port = Number(process.env.PORT ?? 3180);
const host = process.env.HOST ?? '127.0.0.1';

const mime = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.webmanifest', 'application/manifest+json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png']
]);

function resolveRequest(urlValue) {
  const url = new URL(urlValue ?? '/', `http://${host}:${port}`);
  const decoded = decodeURIComponent(url.pathname);
  const safe = path.normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, '');
  let candidate = path.join(root, safe);
  if (!candidate.startsWith(root)) return null;
  if (existsSync(candidate) && statSync(candidate).isDirectory()) candidate = path.join(candidate, 'index.html');
  if (!existsSync(candidate)) candidate = path.join(root, 'index.html');
  return candidate;
}

const server = createServer((request, response) => {
  const file = resolveRequest(request.url);
  if (!file || !existsSync(file)) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
    return;
  }
  response.writeHead(200, {
    'Content-Type': mime.get(path.extname(file)) ?? 'application/octet-stream',
    'Cache-Control': file.endsWith('service-worker.js') ? 'no-cache' : 'no-store',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'X-Content-Type-Options': 'nosniff'
  });
  createReadStream(file).pipe(response);
});

server.listen(port, host, () => {
  console.log(`Matter Lab: http://${host}:${port}`);
  console.log(`Serving: ${root}`);
});

process.on('SIGINT', () => server.close(() => process.exit(0)));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
