import { MatterLabApp } from './components/app.js';
import { installTransformationModelRegistryPanel } from './components/model-registry-panel.js';
import { installWorkspacePersistencePanel } from './components/workspace-persistence-panel.js';
import { initializeWorkspaceStorage } from './lib/storage.js';
import { isTauriRuntime } from './lib/workspace-repository.js';

const rootElement = document.getElementById('app');
if (!rootElement) throw new Error('Matter Lab root element was not found.');
const root: HTMLElement = rootElement;

async function bootstrap(): Promise<void> {
  const persistence = await initializeWorkspaceStorage();
  new MatterLabApp(root);
  installTransformationModelRegistryPanel(root);
  installWorkspacePersistencePanel(root);

  if (!isTauriRuntime()
    && persistence.backend === 'browser-local-storage'
    && 'serviceWorker' in navigator
    && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    const registerServiceWorker = (): void => {
      navigator.serviceWorker.register('./service-worker.js').catch((error: unknown) => {
        console.warn('Service worker registration skipped:', error);
      });
    };
    if (document.readyState === 'complete') registerServiceWorker();
    else window.addEventListener('load', registerServiceWorker, { once: true });
  }
}

void bootstrap().catch((error: unknown) => {
  console.error('Matter Lab bootstrap failed:', error);
  const main = document.createElement('main');
  main.className = 'fatal-screen';
  const heading = document.createElement('h1');
  heading.textContent = 'Matter Lab could not start';
  const detail = document.createElement('p');
  detail.textContent = error instanceof Error ? error.message : 'Unknown bootstrap error';
  main.append(heading, detail);
  root.replaceChildren(main);
});
