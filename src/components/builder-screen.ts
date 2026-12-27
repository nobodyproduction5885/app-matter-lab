import { matterEntities } from '../data/matter.js';
import type { HypotheticalBasis, HypotheticalMatterProject } from '../domain/hypothetical-matter.js';
import type { ProjectLibraryUiState } from '../domain/ui.js';
import { renderProjectLibraryPanel } from './project-library-panel.js';
import { escapeHtml, titleCase } from '../lib/format.js';
import { reviewHypotheticalProject, suggestKnownMatter, HYPOTHETICAL_PROJECT_MAX_COMPONENTS } from '../lib/hypothetical-matter.js';
import { icon } from './icons.js';

const basisOptions: readonly HypotheticalBasis[] = [
  'mass-fraction', 'molar-fraction', 'volume-fraction', 'atomic-count', 'conceptual'
];
const curatedOptions = matterEntities
  .filter((entity) => entity.curated)
  .sort((a, b) => a.name.localeCompare(b.name));

function selectedOption(value: string, current: string, label: string): string {
  return `<option value="${escapeHtml(value)}" ${value === current ? 'selected' : ''}>${escapeHtml(label)}</option>`;
}

function renderComponent(project: HypotheticalMatterProject, index: number): string {
  const component = project.components[index];
  if (!component) return '';
  const quantity = project.basis === 'conceptual'
    ? '<span class="source-meta">Quantity intentionally unknown</span>'
    : `<label class="builder-field"><span class="control-label">${project.basis === 'atomic-count' ? 'Atomic count' : 'Fraction (0–1)'}</span>
        <input class="number-input" type="number" min="${project.basis === 'atomic-count' ? '1' : '0'}"
          max="${project.basis === 'atomic-count' ? '9007199254740991' : '1'}"
          step="${project.basis === 'atomic-count' ? '1' : 'any'}"
          data-builder-component-index="${index}" data-builder-component-field="amount"
          value="${escapeHtml(component.amount ?? '')}" aria-label="Component ${index + 1} quantity" />
      </label>`;
  return `
    <div class="builder-component">
      <div class="control-grid">
        <label class="builder-field"><span class="control-label">Constituent ${index + 1}</span>
          <select class="select-input" data-builder-component-index="${index}" data-builder-component-field="entityId" aria-label="Component ${index + 1} identity">
            ${selectedOption('', component.entityId, 'Choose a known identity…')}
            ${curatedOptions.map((entity) => selectedOption(entity.id, component.entityId, entity.name)).join('')}
          </select>
        </label>
        <label class="builder-field"><span class="control-label">Role</span>
          <select class="select-input" data-builder-component-index="${index}" data-builder-component-field="role" aria-label="Component ${index + 1} role">
            ${(['constituent', 'impurity', 'dopant'] as const).map((role) => selectedOption(role, component.role, titleCase(role))).join('')}
          </select>
        </label>
        ${quantity}
        <div class="builder-row-actions">
          <span class="source-meta">${escapeHtml(component.unit)} · ${escapeHtml(project.basis)}</span>
          <button class="secondary-button" data-action="builder-remove-component" data-builder-index="${index}" aria-label="Remove component ${index + 1}">${icon('trash')} Remove</button>
        </div>
      </div>
    </div>
  `;
}

function renderProcessingStep(project: HypotheticalMatterProject, index: number): string {
  const step = project.processingSteps[index];
  if (!step) return '';
  return `
    <div class="builder-component">
      <div class="control-grid">
        <label class="builder-field"><span class="control-label">Step ${index + 1} description</span>
          <input class="text-input" data-builder-step-index="${index}" data-builder-step-field="description"
            maxlength="240" value="${escapeHtml(step.description)}" placeholder="Descriptive step, not a procedure" />
        </label>
        <label class="builder-field"><span class="control-label">Status (not scientific evidence)</span>
          <select class="select-input" data-builder-step-index="${index}" data-builder-step-field="status">
            ${selectedOption('assumed', step.status, 'Assumed / hypothetical')}
            ${selectedOption('user-reported', step.status, 'User-reported (unverified)')}
          </select>
        </label>
        <label class="builder-field"><span class="control-label">Conditions, if known</span>
          <input class="text-input" data-builder-step-index="${index}" data-builder-step-field="conditions"
            maxlength="500" value="${escapeHtml(step.conditions)}" placeholder="Unknown unless supplied" />
        </label>
        <label class="builder-field"><span class="control-label">Source note (optional)</span>
          <input class="text-input" data-builder-step-index="${index}" data-builder-step-field="sourceNote"
            maxlength="240" value="${escapeHtml(step.sourceNote)}" placeholder="User note; not verified reference" />
        </label>
      </div>
      <div class="builder-row-actions">
        <span class="source-meta">User-authored process record</span>
        <button class="secondary-button" data-action="builder-remove-step" data-builder-index="${index}" aria-label="Remove process step ${index + 1}">${icon('trash')} Remove step</button>
      </div>
    </div>
  `;
}

/** All controls are explicit, and no project is auto-promoted into the canonical dataset or workspace. */
export function renderHypotheticalBuilder(project: HypotheticalMatterProject, library?: ProjectLibraryUiState): string {
  const review = reviewHypotheticalProject(project);
  const matches = review.valid ? suggestKnownMatter(project) : [];
  return `
    <section class="screen">
      <div class="page-header">
        <div>
          <h1>Hypothetical matter builder</h1>
          <p class="page-subtitle">Create an unverified private material description with explicit quantity basis and provenance status. No solver or canonicalization is performed.</p>
        </div>
        <div class="page-actions">
          <button class="secondary-button" data-action="builder-new">${icon('plus')} New</button>
          <button class="secondary-button" data-action="builder-import">${icon('upload')} Import project</button>
          <button class="secondary-button" data-action="builder-review" aria-controls="builder-review-content">${icon('check')} Review</button>
          <button class="primary-button" data-action="builder-export">${icon('download')} Save project file</button>
        </div>
      </div>
      <div class="notice warning" role="status">${icon('warning')} <strong>Hypothesis — unverified.</strong> This editing draft is session-only until you explicitly save a project JSON file or opt in to private browser-library storage. It is not saved in the workspace SQLite database; navigating away keeps it in the current session, but a reload loses unsaved changes. The project does not become a known material or a measured result.</div>
      <div class="builder-layout">
        <section class="panel">
          <div class="panel-header"><h2 class="panel-title">Identity and assumed state</h2><span class="panel-kicker">schema 1 · ${escapeHtml(project.datasetVersion)}</span></div>
          <div class="panel-body">
            <div class="control-grid">
              <label class="builder-field"><span class="control-label">Project name</span>
                <input class="text-input" data-builder-field="name" maxlength="100" value="${escapeHtml(project.name)}" placeholder="Name your hypothetical material" />
              </label>
              <label class="builder-field"><span class="control-label">Kind (your classification)</span>
                <select class="select-input" data-builder-field="kind">
                  ${(['material', 'mixture', 'alloy', 'compound'] as const).map((kind) => selectedOption(kind, project.kind, titleCase(kind))).join('')}
                </select>
              </label>
              <label class="builder-field"><span class="control-label">Assumed phase</span>
                <select class="select-input" data-builder-field="phase">
                  ${(['unknown', 'solid', 'liquid', 'gas', 'aqueous', 'mixed'] as const).map((phase) => selectedOption(phase, project.phase, titleCase(phase))).join('')}
                </select>
              </label>
              <label class="builder-field"><span class="control-label">Assumed morphology</span>
                <select class="select-input" data-builder-field="morphology">
                  ${(['unknown', 'bulk', 'powder', 'crystal', 'film', 'droplet', 'gas', 'solution'] as const).map((shape) => selectedOption(shape, project.morphology, titleCase(shape))).join('')}
                </select>
              </label>
              <label class="builder-field"><span class="control-label">Assumed purity (%) — blank means unknown</span>
                <input class="number-input" data-builder-field="purityPercent" min="0" max="100" step="any" type="number"
                  value="${escapeHtml(project.purityPercent ?? '')}" placeholder="Unknown" />
              </label>
              <label class="builder-field"><span class="control-label">Composition quantity basis</span>
                <select class="select-input" data-builder-field="basis">
                  ${basisOptions.map((basis) => selectedOption(basis, project.basis, titleCase(basis))).join('')}
                </select>
              </label>
            </div>
            <div class="source-meta" style="margin-top:10px">Changing the quantity basis requires confirmation and clears numeric amounts; quantities are never silently converted. A fractional sum below 1 leaves an explicitly unknown remainder.</div>
            <label class="builder-field" style="margin-top:14px"><span class="control-label">Project notes (not scientific evidence)</span>
              <textarea class="textarea-input" data-builder-field="notes" maxlength="2000" placeholder="Assumptions, uncertainty and purpose">${escapeHtml(project.notes)}</textarea>
            </label>
          </div>
        </section>
        <section class="panel">
          <div class="panel-header"><h2 class="panel-title">Components and quantities</h2><span class="panel-kicker">${project.components.length} / ${HYPOTHETICAL_PROJECT_MAX_COMPONENTS}</span></div>
          <div class="panel-body">
            ${project.components.length ? project.components.map((_, i) => renderComponent(project, i)).join('') : '<p class="muted">No components yet. Add curated identities; they remain references, not proof of the invented material.</p>'}
            <button class="secondary-button" data-action="builder-add-component" ${project.components.length >= HYPOTHETICAL_PROJECT_MAX_COMPONENTS ? 'disabled' : ''}>${icon('plus')} Add component</button>
          </div>
        </section>
        <section class="panel">
          <div class="panel-header"><h2 class="panel-title">Processing history</h2><span class="panel-kicker">User statements only</span></div>
          <div class="panel-body">
            ${project.processingSteps.length ? project.processingSteps.map((_, i) => renderProcessingStep(project, i)).join('') : '<p class="muted">Optional descriptive steps. Avoid procedural hazardous instructions; unknown conditions remain unknown.</p>'}
            <button class="secondary-button" data-action="builder-add-step" ${project.processingSteps.length >= 20 ? 'disabled' : ''}>${icon('plus')} Add processing note</button>
          </div>
        </section>
        <section class="panel">
          <div class="panel-header"><h2 class="panel-title">Validation and uncertainty</h2><span class="panel-kicker">${review.valid ? 'Export eligible' : 'Incomplete / invalid'}</span></div>
          <div class="panel-body" id="builder-review-content" tabindex="-1" role="region" aria-label="Builder validation and uncertainty" aria-live="polite">
            ${review.errors.map((error) => `<div class="notice danger">${icon('x')} ${escapeHtml(error)}</div>`).join('')}
            ${review.warnings.map((warning) => `<div class="notice warning">${icon('warning')} ${escapeHtml(warning)}</div>`).join('')}
            ${review.fractionTotal === null ? '' : `<div class="source-meta" style="margin-top:8px">Declared fraction total: ${escapeHtml(String(Math.round(review.fractionTotal * 1e8) / 1e8))} of 1.</div>`}
            <div class="source-meta" style="margin:12px 0">Review refreshes the details after editing. Save project file also validates and will refuse incomplete or inconsistent records.</div>
            <div class="panel-header" style="padding:10px 0;margin-top:12px"><h3 class="panel-title">Known-material references (not matches)</h3></div>
            ${matches.length ? matches.map((item) => `<button class="entity-card" data-action="select-entity" data-entity-id="${escapeHtml(item.entityId)}">
              <span class="entity-card-symbol">${icon('layers')}</span><span><strong>${escapeHtml(item.name)}</strong><span class="source-meta">${escapeHtml(item.note)} Shared IDs: ${escapeHtml(item.sharedComponentIds.join(', '))}</span></span>${icon('chevron-right')}
            </button>`).join('') : '<p class="muted text-small">No defensible two-constituent reference overlap for this draft; this is not evidence of novelty or absence.</p>'}
          </div>
        </section>
      </div>
      ${library ? renderProjectLibraryPanel(library) : ''}
      <div class="source-meta" style="margin-top:14px">Project ID: ${escapeHtml(project.id)}. Evidence class: <strong>hypothesis</strong>. "Save project file" exports independent JSON; opt-in browser-library saves remain separate from the regular workspace export/import.</div>
    </section>
  `;
}
