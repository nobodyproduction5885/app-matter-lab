import { escapeHtml, titleCase } from '../lib/format.js';
import {
  exportBrowserRecoveryJson,
  getWorkspacePersistenceStatus,
  restoreLatestWorkspaceBackup,
  subscribeWorkspacePersistenceStatus,
  type WorkspacePersistenceStatus
} from '../lib/storage.js';

function backendLabel(status: Readonly<WorkspacePersistenceStatus>): string {
  return status.backend === 'tauri-sqlite' ? 'Tauri SQLite' : 'Browser local storage';
}

function renderPanel(status: Readonly<WorkspacePersistenceStatus>): string {
  const diagnostics = status.diagnostics;
  const memoryOnly = diagnostics?.location === 'memory-only session cache';
  const stateLabel = memoryOnly ? 'Session only' : status.state === 'ready' ? 'Ready' : titleCase(status.state);
  const hasBrowserRecovery = status.backend === 'browser-local-storage' && (diagnostics?.backupCount ?? 0) > 0;
  const migration = memoryOnly
    ? 'Browser storage is unavailable. Changes last only for this session; export JSON before closing the app.'
    : status.migratedLegacy
      ? 'Legacy workspace from this Tauri webview origin was verified and migrated; the original copy remains available for recovery.'
      : status.backend === 'tauri-sqlite'
        ? 'No same-origin webview workspace required migration. Standalone-browser workspaces move through JSON export/import.'
        : hasBrowserRecovery && status.state !== 'ready'
          ? 'The active browser workspace failed validation. Its original raw record is protected and a recovery snapshot is available below.'
          : hasBrowserRecovery
            ? 'Portable browser storage is active. A protected recovery snapshot from an earlier validation failure is still retained.'
            : 'Portable browser storage is active. Use JSON export/import when moving this workspace into the desktop app.';
  const lastSaved = status.lastSavedAt
    ? new Date(status.lastSavedAt).toLocaleString()
    : 'No queued write completed this session';
  const location = diagnostics?.location ?? 'Resolving storage location';
  const recoveryAction = status.backend === 'tauri-sqlite' && (diagnostics?.backupCount ?? 0) > 0
    ? '<button class="secondary-button" type="button" data-restore-workspace-backup>Restore latest migration backup</button>'
    : hasBrowserRecovery
      ? '<button class="secondary-button" type="button" data-download-browser-recovery>Download protected browser recovery snapshot</button>'
      : '';

  return `<div class="panel-header"><h2 class="panel-title">Workspace persistence</h2><span class="panel-kicker">${escapeHtml(backendLabel(status))} · ${escapeHtml(stateLabel)}</span></div>
    <div class="panel-body"><div class="metric-strip">
      <article class="metric"><div class="metric-value">${diagnostics?.favoriteCount ?? 0}</div><div class="metric-label">Saved matter records</div></article>
      <article class="metric"><div class="metric-value">${diagnostics?.experimentCount ?? 0}</div><div class="metric-label">Persisted experiments</div></article>
      <article class="metric"><div class="metric-value">${status.pendingWrites}</div><div class="metric-label">Queued writes</div></article>
      <article class="metric"><div class="metric-value">${diagnostics?.backupCount ?? 0}</div><div class="metric-label">Recovery backups</div></article>
    </div>
    <div class="source-list">
      <article class="source-item"><div><h3 class="source-name">${escapeHtml(backendLabel(status))}</h3><p>${escapeHtml(migration)}</p><div class="source-meta mono">${escapeHtml(location)}</div></div><span class="category-chip">${escapeHtml(stateLabel)}</span></article>
      <article class="source-item"><div><h3 class="source-name">Write state</h3><p>${escapeHtml(lastSaved)}</p>${status.lastError ? `<div class="source-meta" role="alert">Last error: ${escapeHtml(status.lastError)}</div>` : '<div class="source-meta">Writes are serialized to prevent stale saves from overtaking newer workspace state.</div>'}${recoveryAction}<button class="secondary-button" type="button" data-action="workspace-settings">Workspace settings</button></div><span class="category-chip">Schema ${diagnostics?.schemaVersion ?? 1}</span></article>
    </div></div>`;
}

export function mountWorkspacePersistencePanel(root: HTMLElement): void {
  const screen = root.querySelector<HTMLElement>('.screen');
  if (!screen) return;
  const evidencePanel = [...screen.querySelectorAll<HTMLElement>('section.panel')]
    .find((panel) => panel.textContent?.includes('Evidence vocabulary'));
  if (!evidencePanel) return;

  let panel = root.querySelector<HTMLElement>('[data-workspace-persistence="true"]');
  if (!panel) {
    const spacer = document.createElement('div');
    spacer.style.height = '18px';
    spacer.dataset.workspacePersistenceSpacer = 'true';
    panel = document.createElement('section');
    panel.className = 'panel';
    panel.dataset.workspacePersistence = 'true';
    screen.insertBefore(spacer, evidencePanel);
    screen.insertBefore(panel, evidencePanel);
  }
  const status = getWorkspacePersistenceStatus();
  const signature = JSON.stringify(status);
  if (panel.dataset.persistenceSignature === signature) return;
  panel.dataset.persistenceSignature = signature;
  panel.innerHTML = renderPanel(status);
}

function downloadRecoveryJson(raw: string): void {
  const blob = new Blob([raw], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `matter-lab-browser-recovery-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function installWorkspacePersistencePanel(root: HTMLElement): () => void {
  const mount = (): void => mountWorkspacePersistencePanel(root);
  const handleClick = (event: Event): void => {
    const target = event.target as Element | null;
    if (target?.closest('[data-restore-workspace-backup]')) {
      const confirmed = globalThis.confirm('Replace the current native workspace with the latest verified migration backup?');
      if (!confirmed) return;
      void restoreLatestWorkspaceBackup().then((workspace) => {
        if (!workspace) throw new Error('No migration backup is available.');
        globalThis.location.reload();
      }).catch((error: unknown) => {
        globalThis.alert(error instanceof Error ? error.message : 'Workspace recovery failed.');
      });
      return;
    }
    if (target?.closest('[data-download-browser-recovery]')) {
      void exportBrowserRecoveryJson().then((raw) => {
        if (!raw) throw new Error('No protected browser recovery snapshot is available.');
        downloadRecoveryJson(raw);
      }).catch((error: unknown) => {
        globalThis.alert(error instanceof Error ? error.message : 'Browser recovery export failed.');
      });
    }
  };
  const observer = new MutationObserver(mount);
  observer.observe(root, { childList: true, subtree: true });
  const unsubscribe = subscribeWorkspacePersistenceStatus(mount);
  root.addEventListener('click', handleClick);
  mount();
  return () => {
    root.removeEventListener('click', handleClick);
    unsubscribe();
    observer.disconnect();
  };
}
