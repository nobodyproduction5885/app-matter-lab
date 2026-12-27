const CACHE = 'matter-lab-v0.1.0-r7';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './assets/matter-lab-mark.svg',
  './app/main.js',
  './app/components/app.js',
  './app/components/builder-screen.js',
  './app/components/icons.js',
  './app/components/model-registry-panel.js',
  './app/components/project-library-panel.js',
  './app/components/screens.js',
  './app/components/structure-viewer.js',
  './app/components/workspace-persistence-panel.js',
  './app/data/matter.js',
  './app/data/periodic.js',
  './app/data/provenance.js',
  './app/domain/types.js',
  './app/domain/hypothetical-matter.js',
  './app/domain/ui.js',
  './app/lib/engine.js',
  './app/lib/format.js',
  './app/lib/model-registry.js',
  './app/lib/hypothetical-matter.js',
  './app/lib/hypothetical-project-repository.js',
  './app/lib/storage.js',
  './app/lib/transformation-models.js',
  './app/lib/transformation-models/carbon-optical.js',
  './app/lib/transformation-models/iron.js',
  './app/lib/transformation-models/salt.js',
  './app/lib/transformation-models/shared.js',
  './app/lib/transformation-models/silica.js',
  './app/lib/transformation-models/water.js',
  './app/lib/units.js',
  './app/lib/workspace-repository.js',
  './app/lib/workspace-schema.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(event.request, copy));
      return response;
    }))
  );
});
