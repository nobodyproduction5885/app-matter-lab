import type { HypotheticalMatterProject } from '../domain/hypothetical-matter.js';
import {
  HYPOTHETICAL_PROJECT_MAX_BYTES,
  exportHypotheticalProject,
  importHypotheticalProject
} from './hypothetical-matter.js';

/**
 * the project Phase A: standalone browser-only storage contract. It is not
 * activated from the UI, and it never modifies WorkspaceData or MatterEntity.
 * Future native persistence must implement the same contract with its own
 * authorized typed Tauri commands and transactional readback.
 */
export const HYPOTHETICAL_LIBRARY_FORMAT = 'matterlab-hypothetical-library' as const;
export const HYPOTHETICAL_LIBRARY_SCHEMA_VERSION = 1 as const;
export const HYPOTHETICAL_LIBRARY_STORAGE_KEY = 'app-matter-lab.hypothetical-library.v1';
export const HYPOTHETICAL_LIBRARY_RECOVERY_KEY = 'app-matter-lab.hypothetical-library.recovery.v1';
export const HYPOTHETICAL_LIBRARY_MAX_PROJECTS = 64;
export const HYPOTHETICAL_LIBRARY_MAX_BYTES = 1_048_576;

export interface HypotheticalLibrarySnapshot {
  format: typeof HYPOTHETICAL_LIBRARY_FORMAT;
  schemaVersion: typeof HYPOTHETICAL_LIBRARY_SCHEMA_VERSION;
  revision: number;
  updatedAt: string | null;
  projects: HypotheticalMatterProject[];
}

export type HypotheticalProjectRepositoryKind = 'browser-local-storage' | 'tauri-sqlite';

export interface HypotheticalLibraryReceipt {
  backend: HypotheticalProjectRepositoryKind;
  schemaVersion: 1;
  revision: number;
  savedAt: string;
  projectId: string;
  projectCount: number;
  action: 'create' | 'replace' | 'delete';
  verifiedReadback: true;
}

export interface HypotheticalLibraryDiagnostics {
  backend: HypotheticalProjectRepositoryKind;
  location: string;
  schemaVersion: 1;
  revision: number | null;
  projectCount: number | null;
  sizeBytes: number;
  hasRecovery: boolean;
  writeProtected: boolean;
}

export interface HypotheticalProjectRepository {
  readonly kind: HypotheticalProjectRepositoryKind;
  list(): Promise<HypotheticalLibrarySnapshot>;
  load(id: string): Promise<HypotheticalMatterProject | null>;
  save(
    project: HypotheticalMatterProject,
    options: { mode: 'create' | 'replace'; expectedRevision: number }
  ): Promise<HypotheticalLibraryReceipt>;
  delete(id: string, expectedRevision: number): Promise<HypotheticalLibraryReceipt>;
  diagnostics(): Promise<HypotheticalLibraryDiagnostics>;
  readRecoveryJson(): Promise<string | null>;
}

function utf8Size(raw: string): number {
  return new TextEncoder().encode(raw).byteLength;
}

function utcDate(value: unknown): value is string {
  if (typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
}

function objectRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function emptyLibrary(): HypotheticalLibrarySnapshot {
  return {
    format: HYPOTHETICAL_LIBRARY_FORMAT,
    schemaVersion: HYPOTHETICAL_LIBRARY_SCHEMA_VERSION,
    revision: 0,
    updatedAt: null,
    projects: []
  };
}

/** Parse every external record before access. Never normalize a future schema. */
export function parseHypotheticalLibrary(raw: string): HypotheticalLibrarySnapshot {
  if (utf8Size(raw) > HYPOTHETICAL_LIBRARY_MAX_BYTES) {
    throw new Error('Hypothetical library exceeds the 1 MiB storage envelope limit.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new Error('Hypothetical library must be valid JSON.');
  }

  if (!objectRecord(parsed) ||
      Object.keys(parsed).length !== 5 ||
      !['format', 'schemaVersion', 'revision', 'updatedAt', 'projects']
        .every(key => Object.hasOwn(parsed, key))) {
    throw new Error('Hypothetical library has unknown or missing envelope fields.');
  }
  if (parsed.format !== HYPOTHETICAL_LIBRARY_FORMAT ||
      parsed.schemaVersion !== HYPOTHETICAL_LIBRARY_SCHEMA_VERSION) {
    throw new Error('Unsupported hypothetical library format or schema version.');
  }
  if (!Number.isSafeInteger(parsed.revision) || (parsed.revision as number) < 0) {
    throw new Error('Hypothetical library revision is invalid.');
  }
  if (parsed.revision === 0 ? parsed.updatedAt !== null : !utcDate(parsed.updatedAt)) {
    throw new Error('Hypothetical library revision timestamp is invalid.');
  }
  if (!Array.isArray(parsed.projects) ||
      parsed.projects.length > HYPOTHETICAL_LIBRARY_MAX_PROJECTS) {
    throw new Error('Hypothetical library requires a bounded project array.');
  }
  if (parsed.revision === 0 && parsed.projects.length !== 0) {
    throw new Error('Unversioned hypothetical library cannot contain saved projects.');
  }

  const ids = new Set<string>();
  const projects: HypotheticalMatterProject[] = [];
  for (const value of parsed.projects) {
    const encoded = JSON.stringify(value);
    if (!encoded || utf8Size(encoded) > HYPOTHETICAL_PROJECT_MAX_BYTES) {
      throw new Error('Stored hypothetical project exceeds its independent size limit.');
    }
    const project = importHypotheticalProject(encoded);
    if (ids.has(project.id)) {
      throw new Error('Hypothetical library contains a duplicate private project ID.');
    }
    ids.add(project.id);
    projects.push(project);
  }

  return {
    format: HYPOTHETICAL_LIBRARY_FORMAT,
    schemaVersion: HYPOTHETICAL_LIBRARY_SCHEMA_VERSION,
    revision: parsed.revision as number,
    updatedAt: parsed.updatedAt as string | null,
    projects
  };
}

/**
 * Browser-only opt-in adapter. Caller must supply a real Storage object;
 * absence or rejection NEVER becomes a falsely durable memory fallback.
 *
 * The revision check protects against stale serialized editors, but Web
 * Storage is not a cross-tab compare-and-swap transaction. Do not claim
 * concurrent cross-tab native-grade guarantees or wire this to UI yet.
 */
export class BrowserHypotheticalProjectRepository implements HypotheticalProjectRepository {
  readonly kind = 'browser-local-storage' as const;
  private writeProtected = false;

  constructor(
    private readonly storage: Storage | null,
    private readonly key = HYPOTHETICAL_LIBRARY_STORAGE_KEY,
    private readonly recoveryKey = HYPOTHETICAL_LIBRARY_RECOVERY_KEY
  ) {
    if (key !== HYPOTHETICAL_LIBRARY_STORAGE_KEY ||
        recoveryKey !== HYPOTHETICAL_LIBRARY_RECOVERY_KEY) {
      throw new Error('Hypothetical library can only write its own reserved archive/recovery keys.');
    }
  }

  private available(): Storage {
    if (!this.storage) throw new Error('Durable browser storage is unavailable; no memory-only save was attempted.');
    return this.storage;
  }

  private preserveInvalidRaw(raw: string): void {
    this.writeProtected = true;
    try {
      const storage = this.available();
      if (storage.getItem(this.recoveryKey) === null) {
        storage.setItem(this.recoveryKey, raw);
      }
    } catch {
      // Original content is still at its own key. Never overwrite it.
    }
  }

  private readCurrent(): HypotheticalLibrarySnapshot {
    const raw = this.available().getItem(this.key);
    if (raw === null) return emptyLibrary();
    try {
      return parseHypotheticalLibrary(raw);
    } catch (error) {
      this.preserveInvalidRaw(raw);
      throw error;
    }
  }

  async list(): Promise<HypotheticalLibrarySnapshot> {
    return structuredClone(this.readCurrent());
  }

  async load(id: string): Promise<HypotheticalMatterProject | null> {
    const current = this.readCurrent();
    const record = current.projects.find(project => project.id === id);
    return record ? structuredClone(record) : null;
  }

  private commit(
    current: HypotheticalLibrarySnapshot,
    projects: HypotheticalMatterProject[],
    projectId: string,
    action: HypotheticalLibraryReceipt['action']
  ): HypotheticalLibraryReceipt {
    if (this.writeProtected) {
      throw new Error('Hypothetical library has been write-protected because its stored data failed validation.');
    }
    if (current.revision >= Number.MAX_SAFE_INTEGER) {
      throw new Error('Hypothetical library revision limit reached.');
    }
    if (projects.length > HYPOTHETICAL_LIBRARY_MAX_PROJECTS) {
      throw new Error('Hypothetical library project count limit reached.');
    }

    const storage = this.available();
    const before = storage.getItem(this.key);
    const savedAt = new Date().toISOString();
    const next: HypotheticalLibrarySnapshot = {
      format: HYPOTHETICAL_LIBRARY_FORMAT,
      schemaVersion: HYPOTHETICAL_LIBRARY_SCHEMA_VERSION,
      revision: current.revision + 1,
      updatedAt: savedAt,
      projects
    };
    const raw = JSON.stringify(next);
    if (utf8Size(raw) > HYPOTHETICAL_LIBRARY_MAX_BYTES) {
      throw new Error('Hypothetical library exceeds its 1 MiB storage limit; original library was not replaced.');
    }

    // Browser setItem is atomic for normal Storage, but availability/quota,
    // inconsistent adapters and unexpected readback must fail closed.
    try {
      storage.setItem(this.key, raw);
      if (storage.getItem(this.key) !== raw) {
        throw new Error('Hypothetical library did not read back exactly after writing.');
      }
      const checked = parseHypotheticalLibrary(raw);
      if (checked.revision !== next.revision || checked.projects.length !== projects.length) {
        throw new Error('Hypothetical library readback differs from the requested write.');
      }
    } catch (error) {
      try {
        const actual = storage.getItem(this.key);
        if (actual !== before) {
          if (before === null) storage.removeItem(this.key);
          else storage.setItem(this.key, before);
          if (storage.getItem(this.key) !== before) {
            throw new Error('Rollback did not restore the original stored bytes.');
          }
        }
      } catch (rollbackError) {
        this.writeProtected = true;
        throw new Error(
          'Hypothetical library save failed and rollback could not be verified. Do not retry without recovery inspection. ' +
          String(rollbackError)
        );
      }
      throw new Error('Hypothetical library write was rejected and the previous record was preserved. ' + String(error));
    }
    return {
      backend: this.kind,
      schemaVersion: HYPOTHETICAL_LIBRARY_SCHEMA_VERSION,
      revision: next.revision,
      savedAt,
      projectId,
      projectCount: projects.length,
      action,
      verifiedReadback: true
    };
  }

  async save(
    value: HypotheticalMatterProject,
    options: { mode: 'create' | 'replace'; expectedRevision: number }
  ): Promise<HypotheticalLibraryReceipt> {
    if (this.writeProtected) throw new Error('Corrupt library is write-protected.');
    if (!options || (options.mode !== 'create' && options.mode !== 'replace')) {
      throw new Error('Save must explicitly choose create or replace.');
    }

    // The portable per-project contract remains the single validator.
    const project = importHypotheticalProject(exportHypotheticalProject(value));
    const current = this.readCurrent();
    if (!Number.isSafeInteger(options.expectedRevision) ||
        options.expectedRevision !== current.revision) {
      throw new Error('Stale hypothetical library revision; reload and review before changing projects.');
    }
    const index = current.projects.findIndex(candidate => candidate.id === project.id);
    if (options.mode === 'create' && index !== -1) {
      throw new Error('This private project ID already exists; explicit replace approval is required.');
    }
    if (options.mode === 'replace' && index === -1) {
      throw new Error('Cannot replace an unknown project; explicit create is required.');
    }
    if (index !== -1) {
      const previous = current.projects[index];
      if (!previous ||
          previous.createdAt !== project.createdAt ||
          previous.datasetVersion !== project.datasetVersion ||
          project.updatedAt < previous.updatedAt) {
        throw new Error('Project identity, source dataset version or update ordering changed; review before replacement.');
      }
    }

    const projects = [...current.projects];
    if (index === -1) projects.push(project);
    else projects[index] = project;
    return this.commit(current, projects, project.id, options.mode);
  }

  async delete(id: string, expectedRevision: number): Promise<HypotheticalLibraryReceipt> {
    if (this.writeProtected) throw new Error('Corrupt library is write-protected.');
    const current = this.readCurrent();
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== current.revision) {
      throw new Error('Stale hypothetical library revision; reload before deleting.');
    }
    if (!current.projects.some(project => project.id === id)) {
      throw new Error('Cannot delete a nonexistent hypothetical project.');
    }
    return this.commit(
      current,
      current.projects.filter(project => project.id !== id),
      id,
      'delete'
    );
  }

  async diagnostics(): Promise<HypotheticalLibraryDiagnostics> {
    const storage = this.available();
    const raw = storage.getItem(this.key);
    let current: HypotheticalLibrarySnapshot | null = null;
    if (raw !== null) {
      try {
        current = parseHypotheticalLibrary(raw);
      } catch {
        this.preserveInvalidRaw(raw);
      }
    } else {
      current = emptyLibrary();
    }
    return {
      backend: this.kind,
      location: this.key,
      schemaVersion: HYPOTHETICAL_LIBRARY_SCHEMA_VERSION,
      revision: current?.revision ?? null,
      projectCount: current?.projects.length ?? null,
      sizeBytes: utf8Size(raw ?? ''),
      hasRecovery: storage.getItem(this.recoveryKey) !== null,
      writeProtected: this.writeProtected
    };
  }

  async readRecoveryJson(): Promise<string | null> {
    return this.available().getItem(this.recoveryKey);
  }
}
