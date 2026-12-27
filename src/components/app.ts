import {
  DATASET_VERSION,
  entityById
} from '../data/matter.js';
import type { AppRoute, ExplorerTab, ToastMessage, UiState } from '../domain/ui.js';
import type { HypotheticalBasis, HypotheticalMatterProject, HypotheticalRole } from '../domain/hypothetical-matter.js';
import type {
  Atmosphere,
  ConditionProfile,
  ExperimentRecord,
  LightBand,
  ScaleLevel
} from '../domain/types.js';
import {
  defaultConditions,
  evaluateExperiment,
  findLinkedScalePath
} from '../lib/engine.js';
import { clamp } from '../lib/format.js';
import {
  addExperiment,
  deleteExperiment,
  exportWorkspace,
  importWorkspace,
  loadWorkspace,
  resetWorkspace,
  saveWorkspace,
  saveWorkspaceAndWait,
  toggleFavorite
} from '../lib/storage.js';
import { normalizeConditionNumber } from '../lib/units.js';
import {
  changeHypotheticalBasis,
  createHypotheticalProject,
  exportHypotheticalProject,
  importHypotheticalProject,
  newHypotheticalComponent,
  newHypotheticalProcessStep,
  HYPOTHETICAL_PROJECT_MAX_COMPONENTS,
  HYPOTHETICAL_PROJECT_MAX_STEPS
} from '../lib/hypothetical-matter.js';
import { renderApplication } from './screens.js';
import { isTauriRuntime } from '../lib/workspace-repository.js';
import {
  BrowserHypotheticalProjectRepository,
  type HypotheticalLibrarySnapshot
} from '../lib/hypothetical-project-repository.js';
import { StructureViewer } from './structure-viewer.js';

const validRoutes = new Set<AppRoute>(['explorer', 'elements', 'minerals', 'chamber', 'compare', 'experiments', 'builder', 'sources', 'about']);
const validTabs = new Set<ExplorerTab>(['overview', 'composition', 'properties', 'relations', 'sources']);

export class MatterLabApp {
  private readonly root: HTMLElement;
  private state: UiState;
  private viewer: StructureViewer | null = null;
  private toastTimers = new Map<string, number>();
  private readonly projectLibraryRepository: BrowserHypotheticalProjectRepository | null;

  constructor(root: HTMLElement) {
    this.root = root;
    const workspace = loadWorkspace();
    const routeState = this.parseHash();
    const selectedEntityId = entityById.has(routeState.entityId ?? '')
      ? routeState.entityId!
      : entityById.has(workspace.lastEntityId)
        ? workspace.lastEntityId
        : 'mineral-quartz';
    const initialSubject = entityById.get('compound-water')!;
    // Do not silently substitute browser storage for Tauri's native authority.
    const native = isTauriRuntime();
    let browserStore: Storage | null = null;
    if (!native) {
      try { browserStore = window.localStorage; } catch { /* storage unavailable */ }
    }
    this.projectLibraryRepository = browserStore
      ? new BrowserHypotheticalProjectRepository(browserStore)
      : null;
    this.state = {
      route: routeState.route ?? 'explorer',
      selectedEntityId,
      explorerTab: routeState.tab ?? 'overview',
      searchQuery: '',
      searchOpen: false,
      mobileNavOpen: false,
      workspace,
      builderDraft: createHypotheticalProject(),
      projectLibrary: {
        mode: native ? 'native-unavailable' : browserStore ? 'browser' : 'unavailable',
        snapshot: null,
        selectedId: '',
        busy: false,
        error: null,
        hasRecovery: false
      },
      chamberSubjectId: initialSubject.id,
      chamberConditions: defaultConditions(initialSubject),
      chamberOutcome: null,
      chamberHasRun: false,
      periodicCategory: 'all',
      mineralQuery: '',
      compareLeftId: workspace.compareLeftId,
      compareRightId: workspace.compareRightId,
      modal: 'none',
      toasts: []
    };
    this.applyTheme();
    this.bind();
    this.render();
    if (this.state.route === 'builder' && this.projectLibraryRepository) {
      void this.refreshProjectLibrary();
    }
  }

  private bind(): void {
    this.root.addEventListener('click', (event) => this.handleClick(event));
    this.root.addEventListener('input', (event) => this.handleInput(event));
    this.root.addEventListener('change', (event) => this.handleChange(event));
    document.addEventListener('keydown', (event) => this.handleKeydown(event));
    window.addEventListener('hashchange', () => this.handleHashChange());
  }

  private render(options: { preserveFocusId?: string; caret?: number } = {}): void {
    this.viewer?.destroy();
    this.viewer = null;
    this.root.innerHTML = renderApplication(this.state);
    this.applyTheme();
    this.initializeViewer();

    if (options.preserveFocusId) {
      const input = document.getElementById(options.preserveFocusId) as HTMLInputElement | null;
      if (input) {
        input.focus();
        if (typeof options.caret === 'number' && input.setSelectionRange) input.setSelectionRange(options.caret, options.caret);
      }
    }
  }

  private initializeViewer(): void {
    if (this.state.route !== 'explorer' || this.state.explorerTab !== 'overview') return;
    const canvas = document.getElementById('structure-canvas') as HTMLCanvasElement | null;
    const entity = entityById.get(this.state.selectedEntityId);
    if (!canvas || !entity) return;
    this.viewer = new StructureViewer(canvas, entity);
  }

  private handleClick(event: MouseEvent): void {
    const target = event.target as Element | null;
    if (!target) return;
    const actionElement = target.closest<HTMLElement>('[data-action]');
    if (!actionElement) {
      if (!target.closest('.search-wrap') && this.state.searchOpen) {
        this.state.searchOpen = false;
        this.render();
      }
      return;
    }
    const action = actionElement.dataset.action;

    if (action === 'navigate') {
      const route = actionElement.dataset.route as AppRoute | undefined;
      if (route && validRoutes.has(route)) this.navigate(route);
      return;
    }
    if (action === 'builder-library-refresh') {
      void this.refreshProjectLibrary();
      return;
    }
    if (action === 'builder-library-create' || action === 'builder-library-replace' ||
        action === 'builder-library-load' || action === 'builder-library-delete' ||
        action === 'builder-library-recovery-export') {
      void this.handleProjectLibraryAction(action);
      return;
    }
    if (action === 'builder-new') {
      const project = this.state.builderDraft;
      if ((project.name.trim() || project.components.length || project.processingSteps.length || project.notes.trim() ||
           project.kind !== 'material' || project.basis !== 'mass-fraction' ||
           project.phase !== 'unknown' || project.morphology !== 'unknown' || project.purityPercent !== null) &&
          !window.confirm('Discard the current session-only hypothetical draft? Export it first if you need to keep it.')) return;
      this.state.builderDraft = createHypotheticalProject();
      this.render();
      return;
    }
    if (action === 'builder-add-component') {
      const draft = this.state.builderDraft;
      if (draft.components.length < HYPOTHETICAL_PROJECT_MAX_COMPONENTS) {
        this.state.builderDraft = {
          ...draft,
          updatedAt: new Date().toISOString(),
          components: [...draft.components, newHypotheticalComponent(draft.basis)]
        };
        this.render();
      }
      return;
    }
    if (action === 'builder-remove-component') {
      const index = Number(actionElement.dataset.builderIndex);
      const draft = this.state.builderDraft;
      if (Number.isInteger(index) && index >= 0 && index < draft.components.length) {
        this.state.builderDraft = {
          ...draft, updatedAt: new Date().toISOString(),
          components: draft.components.filter((_, i) => i !== index)
        };
        this.render();
      }
      return;
    }
    if (action === 'builder-add-step') {
      const draft = this.state.builderDraft;
      if (draft.processingSteps.length < HYPOTHETICAL_PROJECT_MAX_STEPS) {
        this.state.builderDraft = {
          ...draft, updatedAt: new Date().toISOString(),
          processingSteps: [...draft.processingSteps, newHypotheticalProcessStep()]
        };
        this.render();
      }
      return;
    }
    if (action === 'builder-remove-step') {
      const index = Number(actionElement.dataset.builderIndex);
      const draft = this.state.builderDraft;
      if (Number.isInteger(index) && index >= 0 && index < draft.processingSteps.length) {
        this.state.builderDraft = {
          ...draft, updatedAt: new Date().toISOString(),
          processingSteps: draft.processingSteps.filter((_, i) => i !== index)
        };
        this.render();
      }
      return;
    }
    if (action === 'builder-review') {
      this.render();
      this.root.querySelector<HTMLElement>('#builder-review-content')?.focus();
      return;
    }
    if (action === 'builder-export') {
      this.downloadHypotheticalProject();
      return;
    }
    if (action === 'builder-import') {
      document.getElementById('builder-project-file')?.click();
      return;
    }
    if (action === 'toggle-mobile-nav') {
      this.state.mobileNavOpen = !this.state.mobileNavOpen;
      this.render();
      return;
    }
    if (action === 'select-entity' || action === 'select-search-result') {
      const id = actionElement.dataset.entityId;
      if (id) this.openEntity(id);
      return;
    }
    if (action === 'select-periodic-element') {
      const id = actionElement.dataset.entityId;
      if (id && entityById.has(id)) {
        this.state.selectedEntityId = id;
        this.state.workspace = { ...this.state.workspace, lastEntityId: id };
        this.persist();
        this.render();
      }
      return;
    }
    if (action === 'filter-periodic') {
      this.state.periodicCategory = actionElement.dataset.category ?? 'all';
      this.render();
      return;
    }
    if (action === 'set-explorer-tab') {
      const tab = actionElement.dataset.tab as ExplorerTab | undefined;
      if (tab && validTabs.has(tab)) {
        this.state.explorerTab = tab;
        this.updateHash();
        this.render();
      }
      return;
    }
    if (action === 'toggle-favorite') {
      const id = actionElement.dataset.entityId;
      if (id) void this.toggleFavoritePersisted(id);
      return;
    }
    if (action === 'open-in-chamber') {
      const id = actionElement.dataset.entityId;
      if (id) this.openInChamber(id);
      return;
    }
    if (action === 'run-experiment') {
      this.runExperiment();
      return;
    }
    if (action === 'save-experiment') {
      void this.saveExperiment();
      return;
    }
    if (action === 'reopen-experiment') {
      const id = actionElement.dataset.experimentId;
      if (id) this.reopenExperiment(id);
      return;
    }
    if (action === 'delete-experiment') {
      const id = actionElement.dataset.experimentId;
      if (id) void this.deleteExperimentPersisted(id);
      return;
    }
    if (action === 'toggle-theme') {
      const theme = this.state.workspace.theme === 'dark' ? 'light' : 'dark';
      this.state.workspace = { ...this.state.workspace, theme };
      this.persist();
      this.render();
      return;
    }
    if (action === 'workspace-settings') {
      this.state.modal = 'settings';
      this.render();
      this.root.querySelector<HTMLButtonElement>('[role=dialog] [data-action=close-modal]')?.focus();
      return;
    }
    if (action === 'import-workspace') {
      this.state.modal = 'import';
      this.render();
      return;
    }
    if (action === 'choose-workspace-file') {
      document.getElementById('workspace-file-input')?.click();
      return;
    }
    if (action === 'export-workspace') {
      this.downloadWorkspace();
      return;
    }
    if (action === 'close-modal') {
      if (actionElement.classList.contains('modal-backdrop') && target.closest('[data-modal-content]')) return;
      this.state.modal = 'none';
      this.render();
      return;
    }
    if (action === 'reset-workspace') {
      this.state.workspace = resetWorkspace();
      this.state.compareLeftId = this.state.workspace.compareLeftId;
      this.state.compareRightId = this.state.workspace.compareRightId;
      this.state.selectedEntityId = this.state.workspace.lastEntityId;
      this.state.modal = 'none';
      this.persist();
      this.toast('Workspace reset requested', 'Persistence diagnostics will confirm whether the reset was durably stored.', 'warning');
      this.render();
      return;
    }
    if (action === 'select-scale') {
      const scale = actionElement.dataset.scale as ScaleLevel | undefined;
      if (scale) this.selectScale(scale);
      return;
    }
    if (action === 'viewer-rotate') {
      const active = this.viewer?.toggleAutoRotate() ?? false;
      actionElement.classList.toggle('active', active);
      return;
    }
    if (action === 'viewer-zoom-in') {
      this.viewer?.zoom(0.16);
      return;
    }
    if (action === 'viewer-reset') {
      this.viewer?.reset();
      return;
    }
  }

  private handleInput(event: Event): void {
    const target = event.target as HTMLInputElement | HTMLTextAreaElement | null;
    if (!target) return;
    if (target.dataset.builderField === 'name' || target.dataset.builderField === 'notes') {
      const field = target.dataset.builderField;
      this.state.builderDraft = {
        ...this.state.builderDraft,
        [field]: target.value,
        updatedAt: new Date().toISOString()
      };
      return;
    }
    if (target.dataset.builderField === 'purityPercent') {
      this.state.builderDraft = {
        ...this.state.builderDraft,
        purityPercent: target.value.trim() === '' ? null : Number(target.value),
        updatedAt: new Date().toISOString()
      };
      return;
    }
    if (target.dataset.builderComponentField === 'amount') {
      const index = Number(target.dataset.builderComponentIndex);
      const current = this.state.builderDraft;
      if (Number.isInteger(index) && index >= 0 && index < current.components.length) {
        this.state.builderDraft = {
          ...current,
          updatedAt: new Date().toISOString(),
          components: current.components.map((component, i) => i === index
            ? { ...component, amount: target.value.trim() === '' ? null : Number(target.value) }
            : component)
        };
      }
      return;
    }
    const stepField = target.dataset.builderStepField;
    if (stepField === 'description' || stepField === 'conditions' || stepField === 'sourceNote') {
      const index = Number(target.dataset.builderStepIndex);
      const draft = structuredClone(this.state.builderDraft);
      const step = Number.isInteger(index) && index >= 0 ? draft.processingSteps[index] : undefined;
      if (!step) return;
      step[stepField] = target.value;
      draft.updatedAt = new Date().toISOString();
      this.state.builderDraft = draft;
      return;
    }
    if (target.id === 'global-search') {
      this.state.searchQuery = target.value;
      this.state.searchOpen = true;
      this.render({ preserveFocusId: 'global-search', caret: target.selectionStart ?? target.value.length });
      return;
    }
    if (target.id === 'mineral-search') {
      this.state.mineralQuery = target.value;
      this.render({ preserveFocusId: 'mineral-search', caret: target.selectionStart ?? target.value.length });
    }
  }

  private handleChange(event: Event): void {
    const target = event.target as HTMLInputElement | HTMLSelectElement | null;
    if (!target) return;
    if (target.dataset.librarySelect === 'project') {
      const selectedId = target.value;
      if (selectedId && !this.state.projectLibrary.snapshot?.projects.some(project => project.id === selectedId)) {
        return;
      }
      this.state.projectLibrary.selectedId = selectedId;
      this.render();
      return;
    }
    if (target.id === 'builder-project-file' && target instanceof HTMLInputElement) {
      const file = target.files?.[0];
      // Clear the selection before asynchronous review. Cancel/reject must not
      // prevent choosing the same project file again later.
      target.value = '';
      if (file) void this.readHypotheticalFile(file);
      return;
    }
    if (target.dataset.builderField) {
      if (target.dataset.builderField === 'name' ||
          target.dataset.builderField === 'notes' ||
          target.dataset.builderField === 'purityPercent') return;
      this.updateBuilderField(target.dataset.builderField, target.value);
      return;
    }
    if (target.dataset.builderComponentField) {
      if (target.dataset.builderComponentField === 'amount') return;
      const index = Number(target.dataset.builderComponentIndex);
      const draft = structuredClone(this.state.builderDraft);
      const component = Number.isInteger(index) ? draft.components[index] : undefined;
      if (!component) return;
      switch (target.dataset.builderComponentField) {
        case 'entityId': component.entityId = target.value; break;
        case 'role': component.role = target.value as HypotheticalRole; break;
        default: return;
      }
      draft.updatedAt = new Date().toISOString();
      this.state.builderDraft = draft;
      this.render();
      return;
    }
    if (target.dataset.builderStepField) {
      if (target.dataset.builderStepField !== 'status') return;
      const index = Number(target.dataset.builderStepIndex);
      const draft = structuredClone(this.state.builderDraft);
      const step = Number.isInteger(index) ? draft.processingSteps[index] : undefined;
      if (!step) return;
      switch (target.dataset.builderStepField) {
        case 'status': step.status = target.value as typeof step.status; break;
        default: return;
      }
      draft.updatedAt = new Date().toISOString();
      this.state.builderDraft = draft;
      this.render();
      return;
    }
    if (target.id === 'workspace-file-input' && target instanceof HTMLInputElement) {
      const file = target.files?.[0];
      if (file) void this.readWorkspaceFile(file);
      return;
    }
    const control = target.dataset.control;
    if (!control) return;

    if (control === 'subject') {
      this.openInChamber(target.value, false);
      return;
    }
    if (control === 'compare-left' || control === 'compare-right') {
      if (!entityById.has(target.value)) return;
      if (control === 'compare-left') this.state.compareLeftId = target.value;
      else this.state.compareRightId = target.value;
      this.state.workspace = {
        ...this.state.workspace,
        compareLeftId: this.state.compareLeftId,
        compareRightId: this.state.compareRightId
      };
      this.persist();
      this.render();
      return;
    }

    this.updateCondition(control, target.value);
    this.state.chamberOutcome = null;
    this.state.chamberHasRun = false;
    this.render();
  }

  private updateBuilderField(field: string, value: string): void {
    const current = this.state.builderDraft;
    if (field === 'basis') {
      if (value === current.basis) return;
      if (current.components.some((component) => component.amount !== null) &&
          !window.confirm('Switching the composition basis clears every component amount. No conversion will be performed. Continue?')) {
        this.render();
        return;
      }
      try {
        this.state.builderDraft = changeHypotheticalBasis(current, value as HypotheticalBasis);
      } catch (error) {
        this.toast('Basis change rejected', error instanceof Error ? error.message : 'Invalid basis', 'danger');
      }
      this.render();
      return;
    }
    const draft = structuredClone(current);
    switch (field) {
      case 'kind': draft.kind = value as HypotheticalMatterProject['kind']; break;
      case 'phase': draft.phase = value as HypotheticalMatterProject['phase']; break;
      case 'morphology': draft.morphology = value as HypotheticalMatterProject['morphology']; break;
      default: return;
    }
    draft.updatedAt = new Date().toISOString();
    this.state.builderDraft = draft;
    this.render();
  }

  private updateCondition(key: string, rawValue: string): void {
    const current = this.state.chamberConditions;
    const number = Number(rawValue);
    let next: ConditionProfile = { ...current };
    switch (key) {
      case 'temperatureK': next.temperatureK = normalizeConditionNumber(number, 1, 5000); break;
      case 'pressureKPa': next.pressureKPa = normalizeConditionNumber(number, 0.001, 100000); break;
      case 'humidityPercent': next.humidityPercent = normalizeConditionNumber(number, 0, 100); break;
      case 'lightIntensity': next.lightIntensity = normalizeConditionNumber(number, 0, 100); break;
      case 'durationMinutes': next.durationMinutes = normalizeConditionNumber(number, 0, 525600); break;
      case 'additiveAmount': next.additiveAmount = normalizeConditionNumber(number, 0, 1_000_000); break;
      case 'electricFieldKVPerM': next.electricFieldKVPerM = normalizeConditionNumber(number, 0, 1_000_000); break;
      case 'magneticFieldT': next.magneticFieldT = normalizeConditionNumber(number, 0, 1000); break;
      case 'mechanicalStressMPa': next.mechanicalStressMPa = normalizeConditionNumber(number, 0, 1_000_000); break;
      case 'atmosphere': next.atmosphere = rawValue as Atmosphere; break;
      case 'lightBand': next.lightBand = rawValue as LightBand; break;
      case 'additiveEntityId': next.additiveEntityId = rawValue || null; break;
      case 'additiveUnit': next.additiveUnit = rawValue as ConditionProfile['additiveUnit']; break;
      case 'notes': next.notes = rawValue.slice(0, 500); break;
      default: return;
    }
    this.state.chamberConditions = next;
  }

  private handleKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.state.searchOpen = true;
      this.render({ preserveFocusId: 'global-search', caret: this.state.searchQuery.length });
      return;
    }
    if (event.key === 'Escape') {
      if (this.state.modal !== 'none') {
        this.state.modal = 'none';
        this.render();
      } else if (this.state.searchOpen) {
        this.state.searchOpen = false;
        this.render();
      } else if (this.state.mobileNavOpen) {
        this.state.mobileNavOpen = false;
        this.render();
      }
    }
  }

  private navigate(route: AppRoute): void {
    this.state.route = route;
    this.state.mobileNavOpen = false;
    this.state.searchOpen = false;
    this.updateHash();
    this.render();
    document.getElementById('main-content')?.focus();
    if (route === 'builder' && this.projectLibraryRepository && !this.state.projectLibrary.busy) {
      void this.refreshProjectLibrary();
    }
  }

  private openEntity(id: string): void {
    if (!entityById.has(id)) return;
    this.state.selectedEntityId = id;
    this.state.route = 'explorer';
    this.state.explorerTab = 'overview';
    this.state.searchOpen = false;
    this.state.searchQuery = '';
    this.state.mobileNavOpen = false;
    this.state.workspace = { ...this.state.workspace, lastEntityId: id };
    this.persist();
    this.updateHash();
    this.render();
  }

  private openInChamber(id: string, navigate = true): void {
    const entity = entityById.get(id);
    if (!entity) return;
    this.state.chamberSubjectId = id;
    this.state.chamberConditions = defaultConditions(entity);
    this.state.chamberOutcome = null;
    this.state.chamberHasRun = false;
    if (navigate) {
      this.state.route = 'chamber';
      this.state.mobileNavOpen = false;
      this.updateHash();
    }
    this.render();
  }

  private runExperiment(): void {
    try {
      this.state.chamberOutcome = evaluateExperiment(this.state.chamberSubjectId, this.state.chamberConditions);
      this.state.chamberHasRun = true;
      this.toast('Experiment evaluated', this.state.chamberOutcome.title, this.state.chamberOutcome.category === 'unknown' || this.state.chamberOutcome.evidenceClass === 'unknown' ? 'warning' : 'success');
      this.render();
    } catch (error) {
      this.toast('Experiment failed', error instanceof Error ? error.message : 'Unknown error', 'danger');
      this.render();
    }
  }

  private async toggleFavoritePersisted(id: string): Promise<void> {
    const previous = this.state.workspace;
    const wasFavorite = previous.favorites.includes(id);
    this.state.workspace = toggleFavorite(previous, id);
    this.render();
    try {
      await saveWorkspaceAndWait(this.state.workspace);
      this.toast(wasFavorite ? 'Removed from saved matter' : 'Saved matter', entityById.get(id)?.name ?? id, 'success');
    } catch (error) {
      this.state.workspace = previous;
      this.toast('Save failed', error instanceof Error ? error.message : 'The favorite change was not stored.', 'danger');
    }
    this.render();
  }

  private async deleteExperimentPersisted(id: string): Promise<void> {
    const previous = this.state.workspace;
    this.state.workspace = deleteExperiment(previous, id);
    this.render();
    try {
      await saveWorkspaceAndWait(this.state.workspace);
      this.toast('Experiment deleted', 'The persisted experiment record was removed.', 'neutral');
    } catch (error) {
      this.state.workspace = previous;
      this.toast('Delete failed', error instanceof Error ? error.message : 'The experiment deletion was not stored.', 'danger');
    }
    this.render();
  }

  private async saveExperiment(): Promise<void> {
    const outcome = this.state.chamberOutcome;
    const subject = entityById.get(this.state.chamberSubjectId);
    if (!outcome || !subject) return;
    const now = new Date().toISOString();
    const record: ExperimentRecord = {
      id: globalThis.crypto?.randomUUID?.() ?? `experiment-${Date.now()}`,
      name: `${subject.name} — ${outcome.title}`,
      subjectEntityId: subject.id,
      createdAt: now,
      updatedAt: now,
      datasetVersion: DATASET_VERSION,
      conditions: structuredClone(this.state.chamberConditions),
      outcome: structuredClone(outcome),
      notes: this.state.chamberConditions.notes
    };
    const previous = this.state.workspace;
    this.state.workspace = addExperiment(previous, record);
    this.toast('Saving experiment', 'Waiting for durable workspace storage to confirm the write.', 'neutral');
    this.render();
    try {
      await saveWorkspaceAndWait(this.state.workspace);
      this.toast('Experiment saved', 'The complete condition and evidence record is durably stored.', 'success');
    } catch (error) {
      this.state.workspace = previous;
      this.toast('Experiment save failed', error instanceof Error ? error.message : 'The experiment was not stored.', 'danger');
    }
    this.render();
  }

  private reopenExperiment(id: string): void {
    const record = this.state.workspace.experiments.find((experiment) => experiment.id === id);
    if (!record) return;
    this.state.chamberSubjectId = record.subjectEntityId;
    this.state.chamberConditions = structuredClone(record.conditions);
    this.state.chamberOutcome = structuredClone(record.outcome);
    this.state.chamberHasRun = true;
    this.state.route = 'chamber';
    this.updateHash();
    this.render();
  }

  private selectScale(scale: ScaleLevel): void {
    const current = entityById.get(this.state.selectedEntityId);
    if (!current) return;
    if (current.scale === scale) {
      this.toast('Already at this scale', current.name, 'neutral');
      this.render();
      return;
    }
    const path = findLinkedScalePath(current.id, scale);
    if (!path) {
      this.toast(
        'Unsupported scale path',
        `No forward composition or structural relation path connects ${current.name} to that scale in the current dataset.`,
        'warning'
      );
      this.render();
      return;
    }
    this.openEntity(path.entity.id);
  }

  /** List/refresh are read-only; corruption never triggers a reset or save. */
  private async refreshProjectLibrary(): Promise<void> {
    const repo = this.projectLibraryRepository;
    if (!repo || this.state.projectLibrary.busy) return;
    this.state.projectLibrary = { ...this.state.projectLibrary, busy: true };
    this.render();
    try {
      const snapshot = await repo.list();
      const diagnostics = await repo.diagnostics();
      const selectedId = snapshot.projects.some(item => item.id === this.state.projectLibrary.selectedId)
        ? this.state.projectLibrary.selectedId : '';
      this.state.projectLibrary = {
        ...this.state.projectLibrary,
        busy: false, snapshot, selectedId, error: null, hasRecovery: diagnostics.hasRecovery
      };
    } catch (error) {
      let hasRecovery = false;
      try { hasRecovery = (await repo.readRecoveryJson()) !== null; } catch { /* denied */ }
      this.state.projectLibrary = {
        ...this.state.projectLibrary,
        busy: false, snapshot: null, selectedId: '',
        error: error instanceof Error ? error.message : 'The saved archive could not be read.',
        hasRecovery
      };
    }
    this.render();
  }

  private downloadRawLibraryRecovery(raw: string): void {
    const blob = new Blob([raw], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = 'matter-lab-library-recovery-' + new Date().toISOString().slice(0, 10) + '.txt';
      document.body.append(link);
      link.click();
      link.remove();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /** Only explicit, confirmed browser actions can change the private project archive. */
  private async handleProjectLibraryAction(action: string): Promise<void> {
    const repo = this.projectLibraryRepository;
    const view = this.state.projectLibrary;
    if (!repo || view.busy) return;

    if (action === 'builder-library-recovery-export') {
      try {
        const raw = await repo.readRecoveryJson();
        if (!raw) throw new Error('No protected recovery record is available.');
        if (!window.confirm('Download the original, potentially invalid browser project-library record for safekeeping? The stored record will not be changed.')) return;
        this.downloadRawLibraryRecovery(raw);
        this.toast('Recovery data exported', 'Raw recovery text was downloaded; the protected archive was not overwritten.', 'neutral');
      } catch (error) {
        this.toast('Recovery export failed', error instanceof Error ? error.message : 'Recovery bytes could not be read.', 'danger');
      }
      this.render();
      return;
    }

    if (!view.snapshot || view.error) {
      this.toast('Saved library unavailable', 'Refresh the private project list or export protected recovery first.', 'danger');
      this.render();
      return;
    }

    const selected = view.snapshot.projects.find(item => item.id === view.selectedId);
    const draft = structuredClone(this.state.builderDraft);
    const revision = view.snapshot.revision;
    let confirmation = '';
    let verified: HypotheticalMatterProject | null = null;
    try {
      switch (action) {
        case 'builder-library-create':
          // Reject an invalid draft before presenting an irreversible decision.
          verified = importHypotheticalProject(exportHypotheticalProject(draft));
          confirmation = 'Save a NEW browser-local copy of this hypothetical project? It will not enter the scientific registry, workspace JSON, or Tauri SQLite. Keep independent JSON exports for backup.';
          break;
        case 'builder-library-replace':
          if (!selected || selected.id !== draft.id) throw new Error('Select the saved project whose ID matches the current draft before replacing it.');
          verified = importHypotheticalProject(exportHypotheticalProject(draft));
          confirmation = 'REPLACE the selected saved browser copy with the current draft? This has no automatic undo. Export the old copy first if needed.';
          break;
        case 'builder-library-load':
          if (!selected) throw new Error('Select a saved project before loading.');
          confirmation = 'LOAD the selected saved project and discard the current unsaved editing draft? Export the draft first if you need it.';
          break;
        case 'builder-library-delete':
          if (!selected) throw new Error('Select a saved project before deleting.');
          confirmation = 'DELETE the selected browser-local project copy? This has no automatic undo; export a JSON backup first.';
          break;
        default: return;
      }

      if (!window.confirm(confirmation)) return;
      this.state.projectLibrary = { ...view, busy: true };
      this.render();

      if (action === 'builder-library-load') {
        const loaded = await repo.load(selected!.id);
        if (!loaded) throw new Error('The selected record is no longer available.');
        // Detect a stale read before replacing the current in-memory draft.
        const current = await repo.list();
        if (current.revision !== revision) throw new Error('The saved library changed while loading. Refresh and review first.');
        this.state.builderDraft = loaded;
        this.state.projectLibrary = { ...this.state.projectLibrary, snapshot: current, selectedId: loaded.id };
        this.toast('Saved project loaded', 'This remains an unverified hypothesis; edits are not saved automatically.', 'neutral');
      } else {
        const receipt = action === 'builder-library-delete'
          ? await repo.delete(selected!.id, revision)
          : await repo.save(verified!, {
              mode: action === 'builder-library-create' ? 'create' : 'replace',
              expectedRevision: revision
            });
        const readback: HypotheticalLibrarySnapshot = await repo.list();
        if (!receipt.verifiedReadback || readback.revision !== receipt.revision) {
          throw new Error('Private library revision was not confirmed after the write. Inspect storage before retrying.');
        }
        if (action !== 'builder-library-delete') {
          const stored = readback.projects.find(project => project.id === verified!.id);
          if (!stored || JSON.stringify(stored) !== JSON.stringify(verified)) {
            throw new Error('Saved hypothetical project readback did not match the submitted draft.');
          }
        } else if (readback.projects.some(project => project.id === selected!.id)) {
          throw new Error('Deleted project still appears in stored readback.');
        }
        this.state.projectLibrary = {
          ...this.state.projectLibrary,
          snapshot: readback,
          selectedId: action === 'builder-library-delete' ? '' : receipt.projectId
        };
        const label = action === 'builder-library-delete' ? 'Deleted' :
          action === 'builder-library-replace' ? 'Replaced' : 'Saved';
        this.toast('Browser project ' + label.toLowerCase(),
          'Revision ' + receipt.revision + ' confirmed by storage readback. Keep external JSON backups.', 'success');
      }
      // A successful verified write must not be mislabeled as rejected merely
      // because supplementary diagnostics become unavailable afterward.
      try {
        const diag = await repo.diagnostics();
        this.state.projectLibrary = {
          ...this.state.projectLibrary, hasRecovery: diag.hasRecovery, error: null
        };
      } catch {
        this.state.projectLibrary = { ...this.state.projectLibrary, error: null };
      }
    } catch (error) {
      this.toast('Private library operation needs review',
        (error instanceof Error ? error.message : 'The browser project library operation failed.') +
          ' The displayed list may be stale; refresh and verify before retrying.', 'danger');
      // A failed or stale operation must not report success or mutate the editing draft.
      // Preserve the visible snapshot as stale until the owner chooses Refresh.
      this.state.projectLibrary = {
        ...this.state.projectLibrary,
        error: error instanceof Error ? error.message : 'Storage failure. Refresh before retrying.'
      };
    } finally {
      this.state.projectLibrary = { ...this.state.projectLibrary, busy: false };
      this.render();
    }
  }

  private downloadHypotheticalProject(): void {
    try {
      const data = exportHypotheticalProject(this.state.builderDraft);
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `matter-lab-${this.state.builderDraft.id}.json`;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      this.toast('Project file exported', 'Keep the downloaded JSON file; this draft is not stored in workspace SQLite.', 'success');
    } catch (error) {
      this.toast('Project not exported', error instanceof Error ? error.message : 'Project validation failed.', 'danger');
    }
    this.render();
  }

  private async readHypotheticalFile(file: File): Promise<void> {
    try {
      if (file.size > 262_144) throw new Error('File exceeds the 256 KiB project limit.');
      const imported = importHypotheticalProject(await file.text());
      if (!window.confirm('Replace the current session-only draft with this validated hypothetical project? Export the existing draft first if needed.')) return;
      this.state.builderDraft = imported;
      this.state.route = 'builder';
      this.updateHash();
      this.toast('Hypothetical project imported', 'Loaded for review in this session; export a file to keep changes.', 'success');
    } catch (error) {
      this.toast('Project import rejected', error instanceof Error ? error.message : 'Invalid project file.', 'danger');
    }
    this.render();
  }

  private downloadWorkspace(): void {
    const data = exportWorkspace(this.state.workspace);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `matter-lab-workspace-${new Date().toISOString().slice(0, 10)}.matterlab.json`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    this.toast('Workspace exported', 'A portable JSON snapshot was created.', 'success');
    this.render();
  }

  private async readWorkspaceFile(file: File): Promise<void> {
    const previous = this.state.workspace;
    try {
      const raw = await file.text();
      const workspace = importWorkspace(raw);
      this.state.workspace = workspace;
      this.state.compareLeftId = workspace.compareLeftId;
      this.state.compareRightId = workspace.compareRightId;
      this.state.selectedEntityId = entityById.has(workspace.lastEntityId) ? workspace.lastEntityId : 'mineral-quartz';
      this.state.modal = 'none';
      this.render();
      await saveWorkspaceAndWait(workspace);
      this.toast('Workspace imported', `${workspace.experiments.length} experiment record${workspace.experiments.length === 1 ? '' : 's'} durably stored.`, 'success');
      this.render();
    } catch (error) {
      this.state.workspace = previous;
      this.state.compareLeftId = previous.compareLeftId;
      this.state.compareRightId = previous.compareRightId;
      this.state.selectedEntityId = entityById.has(previous.lastEntityId) ? previous.lastEntityId : 'mineral-quartz';
      this.state.modal = 'none';
      this.toast('Import rejected', error instanceof Error ? error.message : 'Invalid or unsaved workspace file.', 'danger');
      this.render();
    }
  }

  private persist(): void {
    saveWorkspace(this.state.workspace);
  }

  private applyTheme(): void {
    document.documentElement.dataset.theme = this.state.workspace.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', this.state.workspace.theme === 'dark' ? '#07111f' : '#eff4fa');
  }

  private updateHash(): void {
    const parts: string[] = [this.state.route];
    if (this.state.route === 'explorer') parts.push(this.state.selectedEntityId, this.state.explorerTab);
    const next = `#${parts.join('/')}`;
    if (window.location.hash !== next) history.replaceState(null, '', next);
  }

  private parseHash(): { route?: AppRoute; entityId?: string; tab?: ExplorerTab } {
    const parts = window.location.hash.replace(/^#/, '').split('/').filter(Boolean);
    const route = validRoutes.has(parts[0] as AppRoute) ? parts[0] as AppRoute : undefined;
    const entityId = parts[1];
    const tab = validTabs.has(parts[2] as ExplorerTab) ? parts[2] as ExplorerTab : undefined;
    const result: { route?: AppRoute; entityId?: string; tab?: ExplorerTab } = {};
    if (route) result.route = route;
    if (entityId) result.entityId = entityId;
    if (tab) result.tab = tab;
    return result;
  }

  private handleHashChange(): void {
    const next = this.parseHash();
    let changed = false;
    if (next.route && next.route !== this.state.route) {
      this.state.route = next.route;
      changed = true;
    }
    if (next.entityId && entityById.has(next.entityId) && next.entityId !== this.state.selectedEntityId) {
      this.state.selectedEntityId = next.entityId;
      changed = true;
    }
    if (next.tab && next.tab !== this.state.explorerTab) {
      this.state.explorerTab = next.tab;
      changed = true;
    }
    if (changed) {
      this.render();
      if (this.state.route === 'builder' && this.projectLibraryRepository && !this.state.projectLibrary.busy) {
        void this.refreshProjectLibrary();
      }
    }
  }

  private toast(title: string, detail: string, tone: ToastMessage['tone']): void {
    const id = globalThis.crypto?.randomUUID?.() ?? `toast-${Date.now()}-${Math.random()}`;
    const toast: ToastMessage = { id, title, detail, tone };
    this.state.toasts = [...this.state.toasts, toast].slice(-3);
    const timer = window.setTimeout(() => {
      this.state.toasts = this.state.toasts.filter((item) => item.id !== id);
      this.toastTimers.delete(id);
      this.render();
    }, clamp(detail.length * 45, 2600, 6500));
    this.toastTimers.set(id, timer);
  }
}
