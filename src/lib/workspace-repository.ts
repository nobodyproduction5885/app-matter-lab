import type { WorkspaceData } from '../domain/types.js';
import {
  LEGACY_WORKSPACE_STORAGE_KEY,
  normalizeWorkspace,
  parseStoredWorkspace,
  serializeStoredWorkspace
} from './workspace-schema.js';

export const BROWSER_RECOVERY_STORAGE_KEY = 'app-matter-lab.workspace.recovery.v1';

export type WorkspaceRepositoryKind = 'browser-local-storage' | 'tauri-sqlite';

export interface WorkspaceWriteReceipt {
  backend: WorkspaceRepositoryKind;
  schemaVersion: number;
  savedAt: string;
  favoriteCount: number;
  experimentCount: number;
  migratedLegacy: boolean;
}

export interface WorkspaceRepositoryDiagnostics {
  backend: WorkspaceRepositoryKind;
  location: string;
  schemaVersion: number;
  hasWorkspace: boolean;
  favoriteCount: number;
  experimentCount: number;
  backupCount: number;
  sizeBytes: number;
}

export interface LegacyWorkspaceSnapshot {
  sourceKey: string;
  sourceJson: string;
  workspace: WorkspaceData;
}

export interface WorkspaceRepository {
  readonly kind: WorkspaceRepositoryKind;
  load(): Promise<WorkspaceData | null>;
  save(workspace: WorkspaceData): Promise<WorkspaceWriteReceipt>;
  clear(): Promise<void>;
  diagnostics(): Promise<WorkspaceRepositoryDiagnostics>;
  importLegacy?(snapshot: LegacyWorkspaceSnapshot): Promise<WorkspaceWriteReceipt>;
  restoreLatestLegacyBackup?(): Promise<WorkspaceData | null>;
  readRecoveryJson?(): Promise<string | null>;
}

interface TauriCoreApi {
  invoke<T>(command: string, args?: Record<string, unknown>): Promise<T>;
}

interface TauriGlobal {
  core?: TauriCoreApi;
}

function getGlobalLocalStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function getTauriCoreApi(): TauriCoreApi | null {
  const candidate = (globalThis as typeof globalThis & { __TAURI__?: TauriGlobal }).__TAURI__?.core;
  return candidate && typeof candidate.invoke === 'function' ? candidate : null;
}

export function isTauriRuntime(): boolean {
  return getTauriCoreApi() !== null;
}

export class BrowserWorkspaceRepository implements WorkspaceRepository {
  readonly kind = 'browser-local-storage' as const;
  private writeProtected = false;

  constructor(
    private readonly storage: Storage | null = getGlobalLocalStorage(),
    private readonly key = LEGACY_WORKSPACE_STORAGE_KEY,
    private readonly recoveryKey = BROWSER_RECOVERY_STORAGE_KEY
  ) {}

  private preserveInvalidWorkspace(raw: string): void {
    if (!this.storage) return;
    try {
      if (!this.storage.getItem(this.recoveryKey)) this.storage.setItem(this.recoveryKey, raw);
    } catch {
      // The original record remains untouched when recovery storage is unavailable.
    }
  }

  async load(): Promise<WorkspaceData | null> {
    const raw = this.storage?.getItem(this.key);
    if (!raw) {
      this.writeProtected = false;
      return null;
    }
    try {
      const workspace = parseStoredWorkspace(raw);
      this.writeProtected = false;
      return workspace;
    } catch (error) {
      this.preserveInvalidWorkspace(raw);
      this.writeProtected = true;
      throw error;
    }
  }

  async save(workspace: WorkspaceData): Promise<WorkspaceWriteReceipt> {
    if (this.writeProtected) {
      throw new Error('The existing browser workspace failed validation and is protected from overwrite. Export the recovery snapshot or reset the workspace before saving.');
    }
    const normalized = normalizeWorkspace(workspace, { useCurrentDatasetVersion: false });
    this.storage?.setItem(this.key, serializeStoredWorkspace(normalized));
    return {
      backend: this.kind,
      schemaVersion: normalized.schemaVersion,
      savedAt: new Date().toISOString(),
      favoriteCount: normalized.favorites.length,
      experimentCount: normalized.experiments.length,
      migratedLegacy: false
    };
  }

  async clear(): Promise<void> {
    this.storage?.removeItem(this.key);
    this.writeProtected = false;
  }

  async diagnostics(): Promise<WorkspaceRepositoryDiagnostics> {
    const raw = this.storage?.getItem(this.key) ?? '';
    const recoveryRaw = this.storage?.getItem(this.recoveryKey) ?? '';
    let workspace: WorkspaceData | null = null;
    if (raw) {
      try {
        workspace = parseStoredWorkspace(raw);
      } catch {
        workspace = null;
      }
    }
    return {
      backend: this.kind,
      location: this.storage ? this.key : 'memory-only session cache',
      schemaVersion: workspace?.schemaVersion ?? 1,
      hasWorkspace: workspace !== null,
      favoriteCount: workspace?.favorites.length ?? 0,
      experimentCount: workspace?.experiments.length ?? 0,
      backupCount: recoveryRaw ? 1 : 0,
      sizeBytes: new TextEncoder().encode(raw).byteLength + new TextEncoder().encode(recoveryRaw).byteLength
    };
  }

  async readRecoveryJson(): Promise<string | null> {
    return this.storage?.getItem(this.recoveryKey) ?? null;
  }

  readLegacySnapshot(): LegacyWorkspaceSnapshot | null {
    const sourceJson = this.storage?.getItem(this.key);
    if (!sourceJson) return null;
    try {
      return {
        sourceKey: this.key,
        sourceJson,
        workspace: parseStoredWorkspace(sourceJson)
      };
    } catch {
      return null;
    }
  }
}

export class TauriWorkspaceRepository implements WorkspaceRepository {
  readonly kind = 'tauri-sqlite' as const;

  constructor(private readonly core: TauriCoreApi) {}

  async load(): Promise<WorkspaceData | null> {
    const value = await this.core.invoke<unknown>('workspace_load');
    return value === null ? null : normalizeWorkspace(value);
  }

  async save(workspace: WorkspaceData): Promise<WorkspaceWriteReceipt> {
    return this.core.invoke<WorkspaceWriteReceipt>('workspace_save', {
      workspace: normalizeWorkspace(workspace, { useCurrentDatasetVersion: false })
    });
  }

  async clear(): Promise<void> {
    await this.core.invoke('workspace_reset');
  }

  async diagnostics(): Promise<WorkspaceRepositoryDiagnostics> {
    return this.core.invoke<WorkspaceRepositoryDiagnostics>('workspace_diagnostics');
  }

  async importLegacy(snapshot: LegacyWorkspaceSnapshot): Promise<WorkspaceWriteReceipt> {
    return this.core.invoke<WorkspaceWriteReceipt>('workspace_import_legacy', {
      workspace: normalizeWorkspace(snapshot.workspace, { useCurrentDatasetVersion: false }),
      sourceKey: snapshot.sourceKey,
      sourceJson: snapshot.sourceJson
    });
  }

  async restoreLatestLegacyBackup(): Promise<WorkspaceData | null> {
    const value = await this.core.invoke<unknown>('workspace_restore_latest_legacy_backup');
    return value === null ? null : normalizeWorkspace(value);
  }
}

export function createWorkspaceRepository(storage: Storage | null = getGlobalLocalStorage()): WorkspaceRepository {
  const tauriCore = getTauriCoreApi();
  return tauriCore ? new TauriWorkspaceRepository(tauriCore) : new BrowserWorkspaceRepository(storage);
}
