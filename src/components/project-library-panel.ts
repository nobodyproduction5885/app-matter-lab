import type { ProjectLibraryUiState } from '../domain/ui.js';
import { escapeHtml } from '../lib/format.js';
import { icon } from './icons.js';

/**
 * the project Phase B: read-only rendering. Storage operations must be
 * explicitly initiated by the user and verified by the repository adapter.
 * This component never writes storage, invokes Tauri or makes network calls.
 */
export function renderProjectLibraryPanel(view: ProjectLibraryUiState): string {
  if (view.mode === 'native-unavailable') {
    return `
      <section class="panel" aria-label="Private project library">
        <div class="panel-header"><h2 class="panel-title">Private saved projects</h2><span class="panel-kicker">Native storage not yet qualified</span></div>
        <div class="panel-body">
          <p class="muted">The installed desktop project library is not enabled. Native project commands and permissions require separate qualification. Use <strong>Save project file</strong> to preserve your hypothesis as a versioned JSON file.</p>
        </div>
      </section>
    `;
  }
  if (view.mode === 'unavailable') {
    return `
      <section class="panel" aria-label="Private project library">
        <div class="panel-header"><h2 class="panel-title">Private saved projects</h2><span class="panel-kicker">Browser storage unavailable</span></div>
        <div class="panel-body">
          <p class="muted">This browser cannot currently provide persistent local project storage. No memory-only saving will be claimed as durable. Use <strong>Save project file</strong> instead.</p>
        </div>
      </section>
    `;
  }

  const snapshot = view.snapshot;
  const selected = snapshot?.projects.find(project => project.id === view.selectedId);
  const disabled = view.busy || !snapshot || view.error !== null;
  const selectDisabled = view.busy || !snapshot || snapshot.projects.length === 0 || view.error !== null;
  const status = view.busy
    ? 'Storage operation in progress. Wait for verified readback.'
    : snapshot
      ? `${snapshot.projects.length} saved project(s) · archive revision ${snapshot.revision}`
      : 'Project list has not been read yet. Choose Refresh to inspect local storage.';

  return `
    <section class="panel" aria-label="Private project library" id="builder-project-library">
      <div class="panel-header">
        <h2 class="panel-title">Private saved projects</h2>
        <span class="panel-kicker">Browser-only · opt-in</span>
      </div>
      <div class="panel-body">
        <p class="muted">Only an explicit local save writes this separate private library. It is not the scientific registry or the regular experiment workspace. Browser storage can be cleared by site-data removal or profile deletion; keep independent JSON exports for important work.</p>
        <p class="source-meta" role="status" id="builder-library-status">${escapeHtml(status)}</p>
        ${view.error ? `<div class="notice danger" role="alert">Library unavailable for writes: ${escapeHtml(view.error)}. Original stored data must be reviewed; no automatic reset is allowed.</div>` : ''}
        <div class="builder-row-actions">
          <button class="secondary-button" data-action="builder-library-refresh" ${view.busy ? 'disabled' : ''}>${icon('reset')} Refresh saved list</button>
          ${view.hasRecovery ? `<button class="secondary-button" data-action="builder-library-recovery-export" ${view.busy ? 'disabled' : ''}>${icon('download')} Export protected recovery JSON</button>` : ''}
        </div>
        <label class="builder-field" style="margin-top:12px">
          <span class="control-label">Saved project to review, load, replace, or delete</span>
          <select class="select-input" data-library-select="project" aria-label="Select a privately saved hypothetical project" ${selectDisabled ? 'disabled' : ''}>
            <option value="">Choose a saved project…</option>
            ${(snapshot?.projects ?? []).map(project => `<option value="${escapeHtml(project.id)}" ${project.id === view.selectedId ? 'selected' : ''}>${escapeHtml(project.name)} · ${escapeHtml(project.id)}</option>`).join('')}
          </select>
        </label>
        ${selected ? `<div class="source-meta" style="margin-top:8px">Selected: ${escapeHtml(selected.name)} · created ${escapeHtml(selected.createdAt)} · dataset ${escapeHtml(selected.datasetVersion)}. Evidence class: hypothesis.</div>` : ''}
        <div class="builder-row-actions" style="margin-top:12px">
          <button class="primary-button" data-action="builder-library-create" ${disabled ? 'disabled' : ''}>${icon('plus')} Save new browser copy</button>
          <button class="secondary-button" data-action="builder-library-load" ${disabled || !selected ? 'disabled' : ''}>${icon('file')} Load selected</button>
          <button class="secondary-button" data-action="builder-library-replace" ${disabled || !selected ? 'disabled' : ''}>${icon('save')} Replace selected</button>
          <button class="secondary-button" data-action="builder-library-delete" ${disabled || !selected ? 'disabled' : ''}>${icon('trash')} Delete selected</button>
        </div>
        <p class="source-meta" style="margin-top:10px">Save new refuses duplicate project IDs. Replace requires the current draft to have the selected saved project's same ID and original source metadata. Delete requires explicit confirmation. A success message appears only after storage readback confirms the requested revision. Loading replaces the current in-session draft only after confirmation.</p>
      </div>
    </section>
  `;
}
