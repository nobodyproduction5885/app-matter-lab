import { entityById } from '../data/matter.js';
import { listTransformationModels } from '../lib/engine.js';
import { escapeHtml, titleCase } from '../lib/format.js';

export function mountTransformationModelRegistryPanel(root: HTMLElement): void {
  if (root.querySelector('[data-runtime-model-registry="true"]')) return;

  const screen = root.querySelector<HTMLElement>('.screen');
  if (!screen) return;

  const evidencePanel = [...screen.querySelectorAll<HTMLElement>('section.panel')]
    .find((panel) => panel.textContent?.includes('Evidence vocabulary'));
  if (!evidencePanel) return;

  const models = listTransformationModels();
  const metrics = screen.querySelectorAll<HTMLElement>('.metric');
  const modelMetric = metrics.item(2);
  if (modelMetric) {
    modelMetric.innerHTML = `<div class="metric-value">${models.length}</div><div class="metric-label">Registered transformation models</div>`;
  }

  const spacer = document.createElement('div');
  spacer.style.height = '18px';

  const panel = document.createElement('section');
  panel.className = 'panel';
  panel.dataset.runtimeModelRegistry = 'true';
  panel.innerHTML = `<div class="panel-header"><h2 class="panel-title">Transformation-model registry</h2><span class="panel-kicker">${models.length} immutable descriptors · priority ordered</span></div><div class="table-wrap" style="border:0;border-radius:0"><table><thead><tr><th>Model</th><th>Kind</th><th>Declared scope</th><th>Required inputs</th><th>Applicability and limits</th></tr></thead><tbody>${models.map((model) => {
    const scope = model.supportedEntityIds === 'all'
      ? 'All matter entities'
      : model.supportedEntityIds.map((id) => entityById.get(id)?.name ?? id).join(', ');
    const inputs = model.requiredInputs.map((input) => titleCase(input.replace(/([A-Z])/g, ' $1'))).join(', ');
    return `<tr><td><strong>${escapeHtml(model.title)}</strong><div class="source-meta mono">${escapeHtml(model.id)}@${escapeHtml(model.version)} · priority ${model.priority}</div><div class="source-meta">${escapeHtml(model.description)}</div></td><td><span class="category-chip">${escapeHtml(titleCase(model.kind))}</span></td><td>${escapeHtml(scope)}</td><td class="text-small">${escapeHtml(inputs)}</td><td>${escapeHtml(model.applicabilitySummary)}<div class="source-meta">Limit: ${escapeHtml(model.limitations.join(' '))}</div></td></tr>`;
  }).join('')}</tbody></table></div>`;

  screen.insertBefore(spacer, evidencePanel);
  screen.insertBefore(panel, evidencePanel);
}

export function installTransformationModelRegistryPanel(root: HTMLElement): () => void {
  const mount = (): void => mountTransformationModelRegistryPanel(root);
  const observer = new MutationObserver(mount);
  observer.observe(root, { childList: true, subtree: true });
  mount();
  return () => observer.disconnect();
}
