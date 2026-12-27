import type { ConditionProfile, ExperimentOutcome, WorkspaceData } from './types.js';
import type { HypotheticalMatterProject } from './hypothetical-matter.js';
import type { HypotheticalLibrarySnapshot } from '../lib/hypothetical-project-repository.js';

export type AppRoute = 'explorer' | 'elements' | 'minerals' | 'chamber' | 'compare' | 'experiments' | 'builder' | 'sources' | 'about';
export type ExplorerTab = 'overview' | 'composition' | 'properties' | 'relations' | 'sources';

export interface ToastMessage {
  id: string;
  title: string;
  detail: string;
  tone: 'neutral' | 'success' | 'warning' | 'danger';
}

export interface ProjectLibraryUiState {
  mode: 'browser' | 'native-unavailable' | 'unavailable';
  snapshot: HypotheticalLibrarySnapshot | null;
  selectedId: string;
  busy: boolean;
  error: string | null;
  hasRecovery: boolean;
}

export interface UiState {
  route: AppRoute;
  selectedEntityId: string;
  explorerTab: ExplorerTab;
  searchQuery: string;
  searchOpen: boolean;
  mobileNavOpen: boolean;
  workspace: WorkspaceData;
  builderDraft: HypotheticalMatterProject;
  projectLibrary: ProjectLibraryUiState;
  chamberSubjectId: string;
  chamberConditions: ConditionProfile;
  chamberOutcome: ExperimentOutcome | null;
  chamberHasRun: boolean;
  periodicCategory: string;
  mineralQuery: string;
  compareLeftId: string;
  compareRightId: string;
  modal: 'none' | 'import' | 'settings';
  toasts: ToastMessage[];
}
