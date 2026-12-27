import type { ExperimentRecord, WorkspaceData } from '../domain/types.js';
import {
  BrowserWorkspaceRepository,
  createWorkspaceRepository,
  type WorkspaceRepository,
  type WorkspaceRepositoryDiagnostics,
  type WorkspaceRepositoryKind,
  type WorkspaceWriteReceipt
} from './workspace-repository.js';
import {
  createDefaultWorkspace,
  LEGACY_WORKSPACE_STORAGE_KEY,
  exportWorkspaceEnvelope,
  importWorkspaceEnvelope,
  normalizeWorkspace,
  parseStoredWorkspace,
  serializeStoredWorkspace,
  workspaceContentEquals
} from './workspace-schema.js';

export interface WorkspacePersistenceStatus {
  backend: WorkspaceRepositoryKind;
  state: 'uninitialized' | 'ready' | 'degraded' | 'error';
  migratedLegacy: boolean;
  pendingWrites: number;
  lastSavedAt: string | null;
  lastError: string | null;
  diagnostics: WorkspaceRepositoryDiagnostics | null;
}

export interface WorkspaceStorageInitializationOptions {
  repository?: WorkspaceRepository;
  legacyStorage?: Storage | null;
}

type StatusListener = (status: Readonly<WorkspacePersistenceStatus>) => void;

let activeRepository: WorkspaceRepository | null = null;
let cachedWorkspace: WorkspaceData | null = null;
let writeQueue: Promise<void> = Promise.resolve();
const statusListeners = new Set<StatusListener>();
let status: WorkspacePersistenceStatus = {
  backend: 'browser-local-storage',
  state: 'uninitialized',
  migratedLegacy: false,
  pendingWrites: 0,
  lastSavedAt: null,
  lastError: null,
  diagnostics: null
};

function getGlobalLocalStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function cloneWorkspace(workspace: WorkspaceData): WorkspaceData {
  return structuredClone(workspace);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function publishStatus(patch: Partial<WorkspacePersistenceStatus>): void {
  status = { ...status, ...patch };
  const snapshot = getWorkspacePersistenceStatus();
  for (const listener of statusListeners) listener(snapshot);
}

async function refreshDiagnostics(): Promise<void> {
  if (!activeRepository) return;
  try {
    const diagnostics = await activeRepository.diagnostics();
    publishStatus({ diagnostics });
  } catch (error) {
    publishStatus({ lastError: errorMessage(error) });
  }
}

function enqueueWrite(operation: () => Promise<WorkspaceWriteReceipt | void>): Promise<WorkspaceWriteReceipt | void> {
  publishStatus({ pendingWrites: status.pendingWrites + 1 });
  const run = writeQueue.then(operation);
  const observed = run.then(
    (receipt) => {
      publishStatus({
        pendingWrites: Math.max(0, status.pendingWrites - 1),
        state: status.state === 'degraded' ? 'degraded' : 'ready',
        lastSavedAt: receipt && 'savedAt' in receipt ? receipt.savedAt : status.lastSavedAt,
        lastError: null
      });
      void refreshDiagnostics();
      return receipt;
    },
    (error) => {
      publishStatus({
        pendingWrites: Math.max(0, status.pendingWrites - 1),
        state: 'error',
        lastError: errorMessage(error)
      });
      throw error;
    }
  );
  writeQueue = observed.then(() => undefined, () => undefined);
  return observed;
}

export async function initializeWorkspaceStorage(
  options: WorkspaceStorageInitializationOptions = {}
): Promise<Readonly<WorkspacePersistenceStatus>> {
  const legacyStorage = options.legacyStorage === undefined ? getGlobalLocalStorage() : options.legacyStorage;
  const browserRepository = new BrowserWorkspaceRepository(legacyStorage);
  const preferredRepository = options.repository ?? createWorkspaceRepository(legacyStorage);
  let repository = preferredRepository;
  let workspace: WorkspaceData | null = null;
  let migratedLegacy = false;
  let degradedError: string | null = null;

  try {
    workspace = await repository.load();
    if (!workspace && repository.kind === 'tauri-sqlite' && repository.importLegacy) {
      const legacy = browserRepository.readLegacySnapshot();
      if (legacy) {
        await repository.importLegacy(legacy);
        const verified = await repository.load();
        if (!verified || !workspaceContentEquals(verified, legacy.workspace)) {
          throw new Error('SQLite migration verification failed; the browser recovery copy was retained.');
        }
        workspace = verified;
        migratedLegacy = true;
      }
    }
    if (!workspace) {
      workspace = createDefaultWorkspace();
      await repository.save(workspace);
    }
  } catch (error) {
    degradedError = errorMessage(error);
    if (repository.kind !== 'browser-local-storage') repository = browserRepository;
    try {
      workspace = await repository.load();
    } catch {
      workspace = null;
    }
    if (!workspace) workspace = createDefaultWorkspace();
  }

  activeRepository = repository;
  cachedWorkspace = normalizeWorkspace(workspace);
  publishStatus({
    backend: repository.kind,
    state: degradedError ? 'degraded' : 'ready',
    migratedLegacy,
    pendingWrites: 0,
    lastSavedAt: null,
    lastError: degradedError,
    diagnostics: null
  });
  await refreshDiagnostics();
  return getWorkspacePersistenceStatus();
}

export function getWorkspacePersistenceStatus(): Readonly<WorkspacePersistenceStatus> {
  return Object.freeze({
    ...status,
    diagnostics: status.diagnostics ? Object.freeze({ ...status.diagnostics }) : null
  });
}

export function subscribeWorkspacePersistenceStatus(listener: StatusListener): () => void {
  statusListeners.add(listener);
  listener(getWorkspacePersistenceStatus());
  return () => statusListeners.delete(listener);
}

export async function flushWorkspacePersistence(): Promise<void> {
  await writeQueue;
}

export async function restoreLatestWorkspaceBackup(): Promise<WorkspaceData | null> {
  if (!activeRepository?.restoreLatestLegacyBackup) return null;
  try {
    await flushWorkspacePersistence();
    const restored = await activeRepository.restoreLatestLegacyBackup();
    if (!restored) return null;
    cachedWorkspace = normalizeWorkspace(restored);
    publishStatus({ state: 'ready', lastError: null });
    await refreshDiagnostics();
    return cloneWorkspace(cachedWorkspace);
  } catch (error) {
    publishStatus({ state: 'error', lastError: errorMessage(error) });
    throw error;
  }
}

export async function exportBrowserRecoveryJson(): Promise<string | null> {
  return activeRepository?.readRecoveryJson ? activeRepository.readRecoveryJson() : null;
}

export { createDefaultWorkspace };

export function loadWorkspace(storage?: Storage | null): WorkspaceData {
  if (storage !== undefined) {
    const raw = storage?.getItem(LEGACY_WORKSPACE_STORAGE_KEY);
    if (!raw) return createDefaultWorkspace();
    try {
      return parseStoredWorkspace(raw);
    } catch {
      return createDefaultWorkspace();
    }
  }
  if (cachedWorkspace) return cloneWorkspace(cachedWorkspace);
  const raw = getGlobalLocalStorage()?.getItem(LEGACY_WORKSPACE_STORAGE_KEY);
  if (!raw) return createDefaultWorkspace();
  try {
    return parseStoredWorkspace(raw);
  } catch {
    return createDefaultWorkspace();
  }
}

export async function saveWorkspaceAndWait(
  workspace: WorkspaceData,
  storage?: Storage | null
): Promise<WorkspaceWriteReceipt | void> {
  const normalized = normalizeWorkspace(workspace, { useCurrentDatasetVersion: false });
  if (storage !== undefined) {
    storage?.setItem(LEGACY_WORKSPACE_STORAGE_KEY, serializeStoredWorkspace(normalized));
    return;
  }
  if (!activeRepository) {
    try {
      getGlobalLocalStorage()?.setItem(LEGACY_WORKSPACE_STORAGE_KEY, serializeStoredWorkspace(normalized));
      cachedWorkspace = cloneWorkspace(normalized);
      publishStatus({ state: 'ready', lastError: null });
      return;
    } catch (error) {
      publishStatus({ state: 'error', lastError: errorMessage(error) });
      throw error;
    }
  }
  const receipt = await enqueueWrite(() => activeRepository!.save(normalized));
  cachedWorkspace = cloneWorkspace(normalized);
  return receipt;
}

export function saveWorkspace(workspace: WorkspaceData, storage?: Storage | null): void {
  void saveWorkspaceAndWait(workspace, storage).catch(() => undefined);
}

export function addExperiment(workspace: WorkspaceData, record: ExperimentRecord): WorkspaceData {
  const experiments = [record, ...workspace.experiments.filter((item) => item.id !== record.id)];
  return { ...workspace, experiments };
}

export function deleteExperiment(workspace: WorkspaceData, id: string): WorkspaceData {
  return { ...workspace, experiments: workspace.experiments.filter((record) => record.id !== id) };
}

export function toggleFavorite(workspace: WorkspaceData, entityId: string): WorkspaceData {
  const exists = workspace.favorites.includes(entityId);
  return {
    ...workspace,
    favorites: exists
      ? workspace.favorites.filter((id) => id !== entityId)
      : [...workspace.favorites, entityId]
  };
}

export function exportWorkspace(workspace: WorkspaceData): string {
  return exportWorkspaceEnvelope(workspace);
}

export function importWorkspace(raw: string): WorkspaceData {
  return importWorkspaceEnvelope(raw);
}

export function resetWorkspace(storage?: Storage | null): WorkspaceData {
  const workspace = createDefaultWorkspace();
  if (storage !== undefined) {
    storage?.removeItem(LEGACY_WORKSPACE_STORAGE_KEY);
    return workspace;
  }
  if (!activeRepository) {
    getGlobalLocalStorage()?.removeItem(LEGACY_WORKSPACE_STORAGE_KEY);
    cachedWorkspace = cloneWorkspace(workspace);
    return workspace;
  }
  void enqueueWrite(() => activeRepository!.clear()).catch(() => undefined);
  return workspace;
}
