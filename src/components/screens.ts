import {
  DATASET_DATE,
  DATASET_VERSION,
  additiveEntityIds,
  chamberSubjectIds,
  entityById,
  evidenceById,
  evidenceRegistry,
  featuredEntityIds,
  matterEntities,
  sourceById,
  sourceRegistry
} from '../data/matter.js';
import { periodicElements } from '../data/periodic.js';
import { datasetSnapshots, fieldProvenanceRecords } from '../data/provenance.js';
import type { AppRoute, ExplorerTab, UiState } from '../domain/ui.js';
import type {
  ComparisonRow,
  CompositionTreeNode,
  EvidenceClass,
  EvidenceRecord,
  ExperimentOutcome,
  MatterEntity,
  PropertyObservation
} from '../domain/types.js';
import {
  compareEntities,
  evidenceCoverage,
  flattenComposition,
  getCompositionTree,
  relatedEntities,
  searchMatter
} from '../lib/engine.js';
import {
  entityKindLabel,
  escapeHtml,
  evidenceLabel,
  formatDateTime,
  propertyDisplay,
  scaleLabel,
  titleCase
} from '../lib/format.js';
import { formatDuration, formatPressure, formatTemperature } from '../lib/units.js';
import { icon, type IconName } from './icons.js';
import { renderHypotheticalBuilder } from './builder-screen.js';

const routeMeta: Record<AppRoute, { label: string; icon: IconName }> = {
  explorer: { label: 'Matter explorer', icon: 'home' },
  elements: { label: 'Elements', icon: 'periodic' },
  minerals: { label: 'Minerals & materials', icon: 'gem' },
  chamber: { label: 'Condition chamber', icon: 'flask' },
  compare: { label: 'Compare matter', icon: 'compare' },
  experiments: { label: 'Saved experiments', icon: 'history' },
  builder: { label: 'Hypothetical builder', icon: 'layers' },
  sources: { label: 'Sources & datasets', icon: 'database' },
  about: { label: 'About Matter Lab', icon: 'info' }
};

const scaleOrder = ['macroscopic', 'material', 'crystal', 'molecular', 'atomic', 'nuclear', 'subatomic'] as const;

export function renderApplication(state: UiState): string {
  return `
    <div class="app-shell">
      ${renderTopbar(state)}
      ${renderSidebar(state)}
      <main class="app-main" id="main-content" tabindex="-1">
        ${renderRoute(state)}
      </main>
    </div>
    ${renderModal(state)}
    ${renderToasts(state)}
    ${renderHiddenFileInputs()}
  `;
}

/** File choosers are activated by their labeled visible buttons, not by invisible Tab stops. */
export function renderHiddenFileInputs(): string {
  return `
    <input hidden tabindex="-1" aria-hidden="true" id="workspace-file-input" type="file" accept="application/json,.matterlab,.json" />
    <input hidden tabindex="-1" aria-hidden="true" id="builder-project-file" type="file" accept=".json,application/json" />
  `;
}

function renderTopbar(state: UiState): string {
  const results = state.searchOpen ? searchMatter(state.searchQuery, 10) : [];
  const route = routeMeta[state.route];
  const themeIcon = state.workspace.theme === 'dark' ? 'sun' : 'moon';
  const themeLabel = state.workspace.theme === 'dark' ? 'Use light theme' : 'Use dark theme';
  return `
    <header class="topbar">
      <div class="brand">
        <button class="icon-button mobile-menu-button" data-action="toggle-mobile-nav" aria-label="Toggle navigation">${icon('menu')}</button>
        <img src="./assets/matter-lab-mark.svg" alt="" />
        <div class="brand-copy">
          <div class="brand-title">Matter Lab</div>
          <div class="brand-version">v0.1.0 · ${escapeHtml(DATASET_VERSION)}</div>
        </div>
      </div>
      <div class="search-wrap">
        ${icon('search')}
        <label class="sr-only" for="global-search">Search matter</label>
        <input id="global-search" autocomplete="off" value="${escapeHtml(state.searchQuery)}" placeholder="Search elements, minerals, formulas, materials…" />
        <span class="search-shortcut">Ctrl K</span>
        ${results.length > 0 ? `
          <div class="search-results" role="listbox" aria-label="Matter search results">
            ${results.map(({ entity }) => `
              <button class="search-result" data-action="select-search-result" data-entity-id="${entity.id}" role="option">
                <span class="search-symbol">${escapeHtml(entity.symbol ?? entity.formula ?? entity.name.slice(0, 2))}</span>
                <span>
                  <span class="search-result-title">${escapeHtml(entity.name)}</span>
                  <span class="search-result-meta">${escapeHtml(entityKindLabel(entity.kind))}${entity.formula ? ` · ${escapeHtml(entity.formula)}` : ''}</span>
                </span>
                ${icon('chevron-right')}
              </button>
            `).join('')}
          </div>
        ` : state.searchOpen && state.searchQuery.trim() ? `
          <div class="search-results"><div class="empty-state" style="min-height:130px;padding:20px"><p>No matching matter records.</p></div></div>
        ` : ''}
      </div>
      <div class="topbar-context">${icon(route.icon)} <strong>${escapeHtml(route.label)}</strong> · local dataset</div>
      <div class="topbar-actions">
        <button class="secondary-button" data-action="import-workspace" title="Import workspace">${icon('upload')}<span>Import</span></button>
        <button class="secondary-button" data-action="export-workspace" title="Export workspace">${icon('download')}<span>Export</span></button>
        <button class="icon-button" data-action="toggle-theme" aria-label="${themeLabel}" title="${themeLabel}">${icon(themeIcon)}</button>
      </div>
    </header>
  `;
}

function renderSidebar(state: UiState): string {
  const curatedCount = matterEntities.filter((entity) => entity.curated).length;
  const mineralCount = matterEntities.filter((entity) => ['mineral', 'rock', 'glass', 'allotrope', 'alloy'].includes(entity.kind)).length;
  const routeButton = (route: AppRoute, count?: number) => `
    <button class="nav-item ${state.route === route ? 'active' : ''}" data-action="navigate" data-route="${route}">
      ${icon(routeMeta[route].icon)}
      <span>${escapeHtml(routeMeta[route].label)}</span>
      ${count !== undefined ? `<span class="nav-count">${count}</span>` : ''}
    </button>
  `;
  const selected = entityById.get(state.selectedEntityId) ?? entityById.get('mineral-quartz')!;
  return `
    <aside class="sidebar ${state.mobileNavOpen ? 'open' : ''}" aria-label="Primary navigation">
      <div class="sidebar-scroll">
        <nav class="nav-group">
          <div class="nav-label">Explore</div>
          ${routeButton('explorer', curatedCount)}
          ${routeButton('elements', 118)}
          ${routeButton('minerals', mineralCount)}
        </nav>
        <nav class="nav-group">
          <div class="nav-label">Lab</div>
          ${routeButton('chamber')}
          ${routeButton('compare')}
          ${routeButton('experiments', state.workspace.experiments.length)}
          ${routeButton('builder')}
        </nav>
        <nav class="nav-group">
          <div class="nav-label">Integrity</div>
          ${routeButton('sources', sourceRegistry.length)}
          ${routeButton('about')}
        </nav>
        <div class="nav-group">
          <div class="nav-label">Scale navigator</div>
          <div class="scale-rail">
            ${scaleOrder.map((scale) => `
              <button class="scale-step ${selected.scale === scale ? 'active' : ''}" data-action="select-scale" data-scale="${scale}">${escapeHtml(scaleLabel(scale))}</button>
            `).join('')}
          </div>
          <div class="source-meta">Scale changes follow forward composition and structural relations only. Unsupported paths stay explicit.</div>
        </div>
      </div>
      <div class="sidebar-footer">
        <div class="sync-status"><span class="status-dot"></span>Offline workspace ready</div>
        <div>${escapeHtml(DATASET_VERSION)} · ${escapeHtml(DATASET_DATE)}</div>
      </div>
    </aside>
  `;
}

function renderRoute(state: UiState): string {
  switch (state.route) {
    case 'explorer': return renderExplorer(state);
    case 'elements': return renderElements(state);
    case 'minerals': return renderMinerals(state);
    case 'chamber': return renderChamber(state);
    case 'compare': return renderCompare(state);
    case 'experiments': return renderExperiments(state);
    case 'builder': return renderHypotheticalBuilder(state.builderDraft, state.projectLibrary);
    case 'sources': return renderSources(state);
    case 'about': return renderAbout();
  }
}

function renderExplorer(state: UiState): string {
  const entity = entityById.get(state.selectedEntityId) ?? entityById.get('mineral-quartz')!;
  const favorite = state.workspace.favorites.includes(entity.id);
  return `
    <section class="screen screen-with-inspector">
      <div class="workspace-scroll">
        <div class="page-header">
          <div class="entity-heading">
            <div class="entity-symbol-large">${escapeHtml(entity.symbol ?? entity.formula ?? entity.name.slice(0, 2))}</div>
            <div class="entity-title-group">
              <h1>${escapeHtml(entity.name)}</h1>
              <div class="entity-meta"><span class="kind-label">${escapeHtml(entityKindLabel(entity.kind))}</span>${entity.formula ? ` · ${escapeHtml(entity.formula)}` : ''} · ${escapeHtml(scaleLabel(entity.scale))}</div>
            </div>
          </div>
          <div class="page-actions">
            <button class="secondary-button" data-action="toggle-favorite" data-entity-id="${entity.id}">${icon(favorite ? 'heart-fill' : 'heart')} ${favorite ? 'Saved' : 'Save'}</button>
            <button class="primary-button" data-action="open-in-chamber" data-entity-id="${entity.id}">${icon('flask')} Test conditions</button>
          </div>
        </div>
        ${renderExplorerTabs(state.explorerTab)}
        ${renderExplorerTabContent(entity, state.explorerTab)}
      </div>
      ${renderEntityInspector(entity)}
    </section>
  `;
}

function renderExplorerTabs(active: ExplorerTab): string {
  const tabs: Array<[ExplorerTab, string]> = [
    ['overview', 'Overview'], ['composition', 'Composition'], ['properties', 'Properties'], ['relations', 'Relations'], ['sources', 'Evidence & sources']
  ];
  return `<div class="tabs" role="tablist">${tabs.map(([id, label]) => `<button class="tab ${active === id ? 'active' : ''}" data-action="set-explorer-tab" data-tab="${id}" role="tab" aria-selected="${active === id}">${label}</button>`).join('')}</div>`;
}

function renderExplorerTabContent(entity: MatterEntity, tab: ExplorerTab): string {
  if (tab === 'composition') return renderCompositionDetail(entity);
  if (tab === 'properties') return renderPropertiesDetail(entity);
  if (tab === 'relations') return renderRelationsDetail(entity);
  if (tab === 'sources') return renderEvidenceDetail(entity);
  return renderOverview(entity);
}

function renderOverview(entity: MatterEntity): string {
  const primaryProperties = entity.properties.filter((property) => property.significance === 'primary').slice(0, 9);
  const composition = flattenComposition(getCompositionTree(entity.id, 3), 6);
  const related = relatedEntities(entity).slice(0, 4);
  const representation = entity.structure?.representation ?? (entity.kind === 'element' || entity.kind === 'isotope' ? 'conceptual' : 'schematic');
  const structureLabel = entity.structure?.label ?? `${entity.name} ${entity.kind === 'element' ? 'atomic model' : 'matter model'}`;
  return `
    <div class="dashboard-grid">
      <section class="panel structure-panel">
        <div class="panel-header">
          <div><h2 class="panel-title">${escapeHtml(structureLabel)}</h2><div class="panel-kicker">Interactive ${escapeHtml(representation)} representation</div></div>
          <span class="evidence-badge ${representation === 'calculated' ? 'computed' : 'rule-based'}">${escapeHtml(titleCase(representation))}</span>
        </div>
        <div class="structure-canvas-wrap">
          <canvas class="structure-canvas" id="structure-canvas" aria-label="Interactive structure visualization of ${escapeHtml(entity.name)}"></canvas>
          <div class="viewer-overlay">
            <div class="viewer-label">${escapeHtml(entity.structure?.note ?? 'Atomic and particle positions are educational models, not literal classical orbits or measured images.')}</div>
            <div class="viewer-controls">
              <button class="viewer-control active" data-action="viewer-rotate" title="Toggle automatic rotation">${icon('rotate')}</button>
              <button class="viewer-control" data-action="viewer-zoom-in" title="Zoom in">${icon('plus')}</button>
              <button class="viewer-control" data-action="viewer-reset" title="Reset view">${icon('reset')}</button>
            </div>
          </div>
        </div>
      </section>
      <section class="panel flush">
        <div class="panel-header"><h2 class="panel-title">Key properties</h2><span class="panel-kicker">conditions preserved</span></div>
        <div class="property-grid">
          ${primaryProperties.length ? primaryProperties.map(renderPropertyCell).join('') : `<div class="empty-state span-full"><p>Detailed properties are not yet bundled for this record.</p></div>`}
        </div>
      </section>
      <section class="panel span-full">
        <div class="panel-header"><h2 class="panel-title">Composition path</h2><button class="compact-button" data-action="set-explorer-tab" data-tab="composition">Full breakdown ${icon('arrow-right')}</button></div>
        <div class="panel-body">
          ${composition.length > 1 ? `<div class="composition-flow">${composition.map((node, index) => `${index > 0 ? `<div class="composition-arrow">${icon('chevron-right')}</div>` : ''}${renderCompositionNode(node, index === 0)}`).join('')}</div>` : `<div class="notice">${icon('unknown')} No deeper bundled composition edges are available for this entity.</div>`}
        </div>
      </section>
      <section class="panel span-full">
        <div class="panel-header"><h2 class="panel-title">Related matter</h2><span class="panel-kicker">typed incoming and outgoing relations</span></div>
        <div class="panel-body">
          ${related.length ? `<div class="entity-list">${related.map((item) => renderEntityCard(item)).join('')}</div>` : `<div class="notice">${icon('branch')} No related records are linked in this dataset release.</div>`}
        </div>
      </section>
    </div>
  `;
}

function renderPropertyCell(property: PropertyObservation): string {
  return `
    <div class="property-cell">
      <div class="property-label">${escapeHtml(property.label)}</div>
      <div class="property-value">${escapeHtml(propertyDisplay(property))}</div>
      ${property.conditions ? `<div class="property-condition">${escapeHtml(property.conditions)}</div>` : ''}
    </div>
  `;
}

function renderCompositionNode(node: CompositionTreeNode, root: boolean): string {
  const edge = node.edge;
  const detail = edge
    ? `${String(edge.amount)} ${edge.unit}${edge.role ? ` · ${edge.role}` : ''}`
    : entityKindLabel(node.entity.kind);
  return `
    <button class="composition-node ${root ? 'root' : ''}" data-action="select-entity" data-entity-id="${node.entity.id}">
      <span class="node-symbol">${escapeHtml(node.entity.symbol ?? node.entity.formula ?? node.entity.name.slice(0, 2))}</span>
      <span>
        <span class="node-name">${escapeHtml(node.entity.name)}</span>
        <span class="node-detail">${escapeHtml(detail)}</span>
      </span>
    </button>
  `;
}

function renderCompositionDetail(entity: MatterEntity): string {
  const tree = getCompositionTree(entity.id, 6);
  const nodes = flattenComposition(tree, 80);
  return `
    <div class="page-header">
      <div><h2>Composition and constituent hierarchy</h2><p class="page-subtitle">This contextual hierarchy is generated from typed graph edges. Formula, phase, specimen, and constituent identity remain separate.</p></div>
    </div>
    <section class="panel">
      <div class="panel-header"><h2 class="panel-title">Breadth-first composition traversal</h2><span class="panel-kicker">${nodes.length} visible nodes</span></div>
      <div class="panel-body">
        <div class="composition-flow">${nodes.map((node, index) => `${index > 0 ? `<div class="composition-arrow">${icon('chevron-right')}</div>` : ''}${renderCompositionNode(node, index === 0)}`).join('')}</div>
      </div>
    </section>
    <div style="height:14px"></div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Entity</th><th>Kind</th><th>Scale</th><th>Amount / basis</th><th>Role or note</th></tr></thead>
        <tbody>
          ${nodes.map((node, index) => `<tr data-action="select-entity" data-entity-id="${node.entity.id}" style="cursor:pointer"><td><strong>${escapeHtml(node.entity.name)}</strong>${node.entity.formula ? ` <span class="muted mono">${escapeHtml(node.entity.formula)}</span>` : ''}</td><td>${escapeHtml(entityKindLabel(node.entity.kind))}</td><td>${escapeHtml(scaleLabel(node.entity.scale))}</td><td>${index === 0 ? 'Root' : escapeHtml(`${String(node.edge?.amount ?? '—')} ${node.edge?.unit ?? ''} · ${node.edge?.basis ?? ''}`)}</td><td>${escapeHtml(node.edge?.note ?? node.edge?.role ?? (node.cycle ? 'Cycle stopped' : '—'))}</td></tr>`).join('')}
        </tbody>
      </table>
    </div>
    <div style="height:14px"></div>
    <div class="notice warning">${icon('warning')} Element records connect to proton and electron counts for a neutral-atom teaching model. Neutron counts vary by isotope and are not silently fixed at the element level.</div>
  `;
}

function renderPropertiesDetail(entity: MatterEntity): string {
  const grouped = new Map<string, PropertyObservation[]>();
  for (const property of entity.properties) {
    const list = grouped.get(property.category) ?? [];
    list.push(property);
    grouped.set(property.category, list);
  }
  return `
    <div class="page-header"><div><h2>Condition-aware properties</h2><p class="page-subtitle">Values are never treated as universal when a method, phase, temperature, pressure, or specimen state changes their meaning.</p></div></div>
    ${entity.properties.length ? [...grouped.entries()].map(([category, properties]) => `
      <section class="panel" style="margin-bottom:12px">
        <div class="panel-header"><h2 class="panel-title">${escapeHtml(titleCase(category))}</h2><span class="panel-kicker">${properties.length} observation${properties.length === 1 ? '' : 's'}</span></div>
        <div class="table-wrap" style="border:0;border-radius:0">
          <table><thead><tr><th>Property</th><th>Value</th><th>Conditions</th><th>Evidence</th></tr></thead><tbody>
            ${properties.map((property) => {
              const evidence = evidenceById.get(property.evidenceId);
              return `<tr><td>${escapeHtml(property.label)}</td><td><strong>${escapeHtml(propertyDisplay(property))}</strong></td><td>${escapeHtml(property.conditions ?? 'Not condition-qualified in starter record')}</td><td>${evidence ? renderEvidenceBadge(evidence.classification) : renderEvidenceBadge('unknown')}</td></tr>`;
            }).join('')}
          </tbody></table>
        </div>
      </section>
    `).join('') : `<div class="empty-state panel"><div><div class="empty-state-icon">${icon('unknown')}</div><h2>No detailed properties bundled</h2><p>This element retains canonical identity and periodic placement. It is ready for a future data-adapter import.</p></div></div>`}
  `;
}

function renderRelationsDetail(entity: MatterEntity): string {
  const direct = entity.relations.map((relation) => ({ relation, target: entityById.get(relation.targetId) })).filter((item): item is { relation: typeof entity.relations[number]; target: MatterEntity } => item.target !== undefined);
  const incoming = matterEntities.flatMap((candidate) => candidate.relations.filter((relation) => relation.targetId === entity.id).map((relation) => ({ source: candidate, relation })));
  return `
    <div class="page-header"><div><h2>Typed knowledge-graph relations</h2><p class="page-subtitle">Relations preserve direction and meaning rather than forcing every record into one fixed parent-child tree.</p></div></div>
    <section class="panel" style="margin-bottom:13px">
      <div class="panel-header"><h2 class="panel-title">Outgoing relations</h2><span class="panel-kicker">${direct.length}</span></div>
      <div class="panel-body">${direct.length ? `<div class="entity-list">${direct.map(({ relation, target }) => renderEntityCard(target, `${relation.label} · ${titleCase(relation.type)}`)).join('')}</div>` : `<div class="notice">${icon('branch')} No outgoing typed relations.</div>`}</div>
    </section>
    <section class="panel">
      <div class="panel-header"><h2 class="panel-title">Incoming relations</h2><span class="panel-kicker">${incoming.length}</span></div>
      <div class="panel-body">${incoming.length ? `<div class="entity-list">${incoming.map(({ source, relation }) => renderEntityCard(source, `${relation.label} · ${titleCase(relation.type)}`)).join('')}</div>` : `<div class="notice">${icon('branch')} No incoming typed relations.</div>`}</div>
    </section>
  `;
}

function renderEvidenceDetail(entity: MatterEntity): string {
  const evidenceRecords = [...new Set([...entity.evidenceIds, ...entity.properties.map((property) => property.evidenceId)])]
    .map((id) => evidenceById.get(id)).filter((item): item is NonNullable<typeof item> => item !== undefined);
  const sources = [...new Set(evidenceRecords.flatMap((evidence) => evidence.sourceIds))]
    .map((id) => sourceById.get(id)).filter((item): item is NonNullable<typeof item> => item !== undefined);
  return `
    <div class="page-header"><div><h2>Evidence, assumptions, and provenance</h2><p class="page-subtitle">Every scientific-looking output must disclose what supports it, where it applies, and what remains unresolved.</p></div></div>
    <div class="dashboard-grid">
      <section class="panel">
        <div class="panel-header"><h2 class="panel-title">Evidence records</h2><span class="panel-kicker">${evidenceRecords.length}</span></div>
        <div class="panel-body source-list">
          ${evidenceRecords.map((evidence) => `
            <article class="source-item">
              <div style="display:flex;justify-content:space-between;gap:12px;align-items:center"> <div class="source-name">${escapeHtml(evidence.title)}</div>${renderEvidenceBadge(evidence.classification)}</div>
              <div class="source-meta" style="margin-top:7px">${escapeHtml(evidence.summary)}</div>
              <dl class="definition-list" style="margin-top:8px">
                <div class="definition-row"><dt>Method</dt><dd>${escapeHtml(evidence.method)}</dd></div>
                <div class="definition-row"><dt>Applicability</dt><dd>${escapeHtml(evidence.applicability)}</dd></div>
                <div class="definition-row"><dt>Uncertainty</dt><dd>${escapeHtml(evidence.uncertainty)}</dd></div>
              </dl>
            </article>
          `).join('')}
        </div>
      </section>
      <section class="panel">
        <div class="panel-header"><h2 class="panel-title">Source registry</h2><span class="panel-kicker">${sources.length}</span></div>
        <div class="panel-body source-list">${sources.map(renderSourceItem).join('')}</div>
      </section>
    </div>
  `;
}

function renderEntityInspector(entity: MatterEntity): string {
  const coverage = evidenceCoverage(entity);
  const evidenceRecords = entity.evidenceIds.map((id) => evidenceById.get(id)).filter((item): item is NonNullable<typeof item> => item !== undefined);
  const sources = [...new Set(evidenceRecords.flatMap((record) => record.sourceIds))].map((id) => sourceById.get(id)).filter((item): item is NonNullable<typeof item> => item !== undefined);
  return `
    <aside class="inspector" aria-label="Matter inspector">
      <div class="inspector-header"><h2>${escapeHtml(entity.name)}</h2><div class="muted text-small">Identity, state, and evidence</div></div>
      <div class="inspector-body">
        <section class="inspector-section">
          <div class="inspector-title">Summary</div>
          <p class="soft text-small">${escapeHtml(entity.summary)}</p>
          <div class="tag-row">${entity.classification.map((item) => `<span class="category-chip">${escapeHtml(item)}</span>`).join('')}</div>
        </section>
        <section class="inspector-section">
          <div class="inspector-title">Record</div>
          <dl class="definition-list">
            <div class="definition-row"><dt>Kind</dt><dd>${escapeHtml(entityKindLabel(entity.kind))}</dd></div>
            <div class="definition-row"><dt>Scale</dt><dd>${escapeHtml(scaleLabel(entity.scale))}</dd></div>
            <div class="definition-row"><dt>Formula / symbol</dt><dd class="mono">${escapeHtml(entity.formula ?? entity.symbol ?? '—')}</dd></div>
            <div class="definition-row"><dt>Dataset depth</dt><dd>${entity.curated ? 'Golden record' : 'Identity only'}</dd></div>
            <div class="definition-row"><dt>Evidence coverage</dt><dd>${coverage.percentage}% (${coverage.complete}/${coverage.total})</dd></div>
          </dl>
        </section>
        <section class="inspector-section">
          <div class="inspector-title">Default matter state</div>
          ${entity.defaultState ? `<dl class="definition-list">
            <div class="definition-row"><dt>Phase</dt><dd>${escapeHtml(titleCase(entity.defaultState.phase))}</dd></div>
            <div class="definition-row"><dt>Temperature</dt><dd>${escapeHtml(formatTemperature(entity.defaultState.temperatureK))}</dd></div>
            <div class="definition-row"><dt>Pressure</dt><dd>${escapeHtml(formatPressure(entity.defaultState.pressureKPa))}</dd></div>
            <div class="definition-row"><dt>Morphology</dt><dd>${escapeHtml(titleCase(entity.defaultState.morphology))}</dd></div>
            <div class="definition-row"><dt>Purity</dt><dd>${entity.defaultState.purityPercent}%</dd></div>
          </dl>` : `<div class="notice">${icon('unknown')} No default state is assigned.</div>`}
        </section>
        <section class="inspector-section">
          <div class="inspector-title">Evidence classes</div>
          <div class="tag-row">${evidenceRecords.length ? evidenceRecords.map((record) => renderEvidenceBadge(record.classification)).join('') : renderEvidenceBadge('unknown')}</div>
        </section>
        <section class="inspector-section">
          <div class="inspector-title">Sources</div>
          <div class="source-list">${sources.length ? sources.slice(0, 4).map(renderSourceItem).join('') : `<div class="notice">No source pointer attached.</div>`}</div>
        </section>
      </div>
    </aside>
  `;
}

function renderElements(state: UiState): string {
  const selected = entityById.get(state.selectedEntityId) ?? entityById.get('element-h')!;
  const categories = ['all', 'nonmetal', 'noble-gas', 'halogen', 'alkali-metal', 'alkaline-earth', 'transition-metal', 'post-transition-metal', 'metalloid', 'lanthanide', 'actinide', 'unknown'];
  const main = periodicElements.filter((element) => !element.series);
  const lanthanides = periodicElements.filter((element) => element.series === 'lanthanide');
  const actinides = periodicElements.filter((element) => element.series === 'actinide');
  return `
    <section class="screen">
      <div class="page-header"><div><h1>Periodic elements</h1><p class="page-subtitle">All 118 canonical identities are navigable. The golden matter set adds deeper structures, properties, isotopes, and condition rules to selected families.</p></div><div class="page-actions"><button class="primary-button" data-action="select-entity" data-entity-id="${selected.id}">${icon('eye')} Open selected</button></div></div>
      <div class="metric-strip">
        <div class="metric"><div class="metric-value">118</div><div class="metric-label">Canonical element records</div></div>
        <div class="metric"><div class="metric-value">${matterEntities.filter((entity) => entity.kind === 'isotope').length}</div><div class="metric-label">Bundled isotope records</div></div>
        <div class="metric"><div class="metric-value">${matterEntities.filter((entity) => entity.kind === 'element' && entity.curated).length}</div><div class="metric-label">Deep golden elements</div></div>
        <div class="metric"><div class="metric-value">100%</div><div class="metric-label">Identity provenance mapped</div></div>
      </div>
      <div class="periodic-toolbar"><div class="filter-row">${categories.map((category) => `<button class="segment-button ${state.periodicCategory === category ? 'active' : ''}" data-action="filter-periodic" data-category="${category}">${escapeHtml(titleCase(category))}</button>`).join('')}</div></div>
      <div class="panel"><div class="panel-body periodic-shell">
        <div class="periodic-grid">
          ${main.map((element) => renderElementCell(element, state, element.period, element.group)).join('')}
          <div class="series-label" style="grid-column:1 / span 3;grid-row:9">Lanthanides</div>
          ${lanthanides.map((element, index) => renderElementCell(element, state, 9, index + 4)).join('')}
          <div class="series-label" style="grid-column:1 / span 3;grid-row:10">Actinides</div>
          ${actinides.map((element, index) => renderElementCell(element, state, 10, index + 4)).join('')}
        </div>
        <div class="legend">
          ${categories.filter((category) => category !== 'all').map((category) => `<span class="legend-item"><span class="legend-swatch" style="background:${categoryColor(category)}"></span>${escapeHtml(titleCase(category))}</span>`).join('')}
        </div>
      </div></div>
      <div style="height:14px"></div>
      <section class="panel">
        <div class="panel-header"><h2 class="panel-title">Selected element</h2><span class="panel-kicker">${selected.curated ? 'golden record' : 'identity-only record'}</span></div>
        <div class="panel-body"><div class="entity-heading"><div class="entity-symbol-large">${escapeHtml(selected.symbol ?? '?')}</div><div><h2 style="margin-bottom:4px">${escapeHtml(selected.name)}</h2><div class="muted text-small">Atomic number ${selected.atomicNumber ?? '—'} · group ${selected.group ?? '—'} · period ${selected.period ?? '—'}</div><p class="soft text-small" style="margin:8px 0 0">${escapeHtml(selected.summary)}</p></div></div></div>
      </section>
    </section>
  `;
}

function renderElementCell(element: typeof periodicElements[number], state: UiState, row: number, column: number): string {
  const entityId = `element-${element.symbol.toLowerCase()}`;
  const activeFilter = state.periodicCategory === 'all' || state.periodicCategory === element.category;
  return `<button class="element-cell ${state.selectedEntityId === entityId ? 'selected' : ''}" data-category="${element.category}" data-action="select-periodic-element" data-entity-id="${entityId}" style="grid-column:${column};grid-row:${row};${activeFilter ? '' : 'opacity:.16;filter:saturate(.2)'}" ${activeFilter ? '' : 'tabindex="-1"'}><span class="element-number">${element.atomicNumber}</span><span class="element-symbol">${element.symbol}</span><span class="element-name">${element.name}</span></button>`;
}

function categoryColor(category: string): string {
  const colors: Record<string, string> = {
    'noble-gas': 'var(--violet)', halogen: 'var(--cyan)', 'alkali-metal': 'var(--orange)', 'alkaline-earth': 'var(--yellow)', 'transition-metal': 'var(--accent)', lanthanide: '#df88b8', actinide: '#bd7c68', metalloid: 'var(--green)', nonmetal: '#8dccff', 'post-transition-metal': '#8f9fb0', unknown: 'var(--muted)'
  };
  return colors[category] ?? 'var(--muted)';
}

function renderMinerals(state: UiState): string {
  const query = state.mineralQuery.trim().toLowerCase();
  const entities = matterEntities.filter((entity) => ['mineral', 'rock', 'glass', 'allotrope', 'alloy', 'material'].includes(entity.kind) && (query === '' || [entity.name, entity.formula ?? '', ...entity.tags, ...entity.classification].join(' ').toLowerCase().includes(query)));
  const minerals = matterEntities.filter((entity) => entity.kind === 'mineral').length;
  const materialSystems = matterEntities.filter((entity) => ['rock', 'glass', 'alloy', 'material'].includes(entity.kind)).length;
  return `
    <section class="screen">
      <div class="page-header"><div><h1>Minerals and material systems</h1><p class="page-subtitle">Browse crystal phases, allotropes, alloys, glasses, rocks, and group placeholders without conflating composition with structure.</p></div></div>
      <div class="metric-strip">
        <div class="metric"><div class="metric-value">${minerals}</div><div class="metric-label">Deep mineral records</div></div>
        <div class="metric"><div class="metric-value">${materialSystems}</div><div class="metric-label">Material systems</div></div>
        <div class="metric"><div class="metric-value">${matterEntities.filter((entity) => entity.structure).length}</div><div class="metric-label">Interactive representations</div></div>
        <div class="metric"><div class="metric-value">${featuredEntityIds.length}</div><div class="metric-label">Featured exploration paths</div></div>
      </div>
      <div class="list-toolbar"><div class="search-wrap" style="width:min(440px,100%)">${icon('search')}<input id="mineral-search" value="${escapeHtml(state.mineralQuery)}" placeholder="Filter minerals and materials…" /></div><div class="muted text-small">${entities.length} matching records</div></div>
      <div class="entity-list">${entities.map((item) => renderEntityCard(item)).join('')}</div>
      ${entities.length === 0 ? `<div class="empty-state panel"><div><div class="empty-state-icon">${icon('search')}</div><h2>No matches</h2><p>Change the local filter. No external search is performed.</p></div></div>` : ''}
    </section>
  `;
}

function renderChamber(state: UiState): string {
  const subject = entityById.get(state.chamberSubjectId) ?? entityById.get('compound-water')!;
  const conditions = state.chamberConditions;
  return `
    <section class="screen">
      <div class="page-header">
        <div><h1>Condition chamber</h1><p class="page-subtitle">Apply a complete, unit-aware condition profile. The registry selects only eligible curated models and returns “unknown” instead of inventing unsupported science.</p></div>
        <div class="page-actions"><button class="primary-button" data-action="run-experiment">${icon('play')} Run experiment</button>${state.chamberOutcome ? `<button class="secondary-button" data-action="save-experiment">${icon('save')} Save run</button>` : ''}</div>
      </div>
      <div class="chamber-layout">
        <section class="panel chamber-controls">
          <div class="panel-header"><h2 class="panel-title">Matter state and conditions</h2><span class="panel-kicker">SI base workflow</span></div>
          <div class="control-group">
            <div class="control-heading"><label class="control-label" for="chamber-subject">Subject</label><span class="control-value">${escapeHtml(entityKindLabel(subject.kind))}</span></div>
            <select class="select-input" id="chamber-subject" data-control="subject">${chamberSubjectIds.map((id) => { const entity = entityById.get(id)!; return `<option value="${id}" ${id === subject.id ? 'selected' : ''}>${escapeHtml(entity.name)}${entity.formula ? ` — ${escapeHtml(entity.formula)}` : ''}</option>`; }).join('')}</select>
          </div>
          <div class="control-group">
            <div class="control-heading"><label class="control-label" for="temperature">Temperature</label><span class="control-value">${escapeHtml(formatTemperature(conditions.temperatureK))}</span></div>
            <div class="range-row"><input id="temperature" type="range" min="1" max="2500" step="1" value="${conditions.temperatureK}" data-control="temperatureK" /><input class="number-input" type="number" min="1" max="5000" step="1" value="${conditions.temperatureK}" data-control="temperatureK" aria-label="Temperature in kelvin" /></div>
          </div>
          <div class="control-group">
            <div class="control-heading"><label class="control-label" for="pressure">Pressure</label><span class="control-value">${escapeHtml(formatPressure(conditions.pressureKPa))}</span></div>
            <div class="range-row"><input id="pressure" type="range" min="0" max="5000" step="1" value="${conditions.pressureKPa}" data-control="pressureKPa" /><input class="number-input" type="number" min="0.001" max="100000" step="0.1" value="${conditions.pressureKPa}" data-control="pressureKPa" aria-label="Pressure in kilopascals" /></div>
          </div>
          <div class="control-group">
            <div class="control-grid">
              <div><div class="control-heading"><label class="control-label" for="atmosphere">Atmosphere</label></div><select class="select-input" id="atmosphere" data-control="atmosphere">${['air', 'oxygen', 'nitrogen', 'argon', 'vacuum', 'water', 'custom'].map((value) => `<option value="${value}" ${conditions.atmosphere === value ? 'selected' : ''}>${titleCase(value)}</option>`).join('')}</select></div>
              <div><div class="control-heading"><label class="control-label" for="humidity">Relative humidity</label><span class="control-value">${Math.round(conditions.humidityPercent)}%</span></div><input id="humidity" type="range" min="0" max="100" step="1" value="${conditions.humidityPercent}" data-control="humidityPercent" /></div>
            </div>
          </div>
          <div class="control-group">
            <div class="control-grid">
              <div><div class="control-heading"><label class="control-label" for="light-band">Light band</label></div><select class="select-input" id="light-band" data-control="lightBand">${['none', 'infrared', 'visible', 'ultraviolet', 'x-ray'].map((value) => `<option value="${value}" ${conditions.lightBand === value ? 'selected' : ''}>${titleCase(value)}</option>`).join('')}</select></div>
              <div><div class="control-heading"><label class="control-label" for="light-intensity">Relative intensity</label><span class="control-value">${Math.round(conditions.lightIntensity)}%</span></div><input id="light-intensity" type="range" min="0" max="100" step="1" value="${conditions.lightIntensity}" data-control="lightIntensity" /></div>
            </div>
          </div>
          <div class="control-group">
            <div class="control-grid">
              <div><div class="control-heading"><label class="control-label" for="duration">Duration</label><span class="control-value">${escapeHtml(formatDuration(conditions.durationMinutes))}</span></div><input id="duration" type="range" min="1" max="10080" step="1" value="${conditions.durationMinutes}" data-control="durationMinutes" /></div>
              <div><div class="control-heading"><label class="control-label" for="duration-number">Minutes</label></div><input class="number-input" id="duration-number" type="number" min="0" max="525600" step="1" value="${conditions.durationMinutes}" data-control="durationMinutes" /></div>
            </div>
          </div>
          <div class="control-group">
            <div class="control-heading"><label class="control-label" for="additive">Other matter input</label><span class="control-value">optional</span></div>
            <div class="control-grid">
              <select class="select-input" id="additive" data-control="additiveEntityId"><option value="" ${conditions.additiveEntityId === null ? 'selected' : ''}>None</option>${additiveEntityIds.map((id) => { const entity = entityById.get(id)!; return `<option value="${id}" ${conditions.additiveEntityId === id ? 'selected' : ''}>${escapeHtml(entity.name)}</option>`; }).join('')}</select>
              <div style="display:grid;grid-template-columns:1fr 82px;gap:7px"><input class="number-input" type="number" min="0" step="0.1" value="${conditions.additiveAmount}" data-control="additiveAmount" aria-label="Additive amount" /><select class="select-input" data-control="additiveUnit">${['g', 'mol', 'mL', 'percent'].map((value) => `<option value="${value}" ${conditions.additiveUnit === value ? 'selected' : ''}>${value}</option>`).join('')}</select></div>
            </div>
          </div>
          <div class="control-group">
            <div class="control-heading"><span class="control-label">Advanced fields and stress</span><span class="control-value">recorded; limited solvers</span></div>
            <div class="control-grid">
              <label class="text-small muted">Electric field (kV/m)<input class="number-input" type="number" min="0" step="0.1" value="${conditions.electricFieldKVPerM}" data-control="electricFieldKVPerM" /></label>
              <label class="text-small muted">Magnetic field (T)<input class="number-input" type="number" min="0" step="0.01" value="${conditions.magneticFieldT}" data-control="magneticFieldT" /></label>
              <label class="text-small muted">Stress (MPa)<input class="number-input" type="number" min="0" step="0.1" value="${conditions.mechanicalStressMPa}" data-control="mechanicalStressMPa" /></label>
              <label class="text-small muted">Notes<input class="text-input" value="${escapeHtml(conditions.notes)}" data-control="notes" placeholder="State assumptions…" /></label>
            </div>
          </div>
        </section>
        <div class="chamber-preview">
          ${renderExperimentStage(subject, conditions)}
          ${state.chamberHasRun && state.chamberOutcome ? renderOutcome(state.chamberOutcome, subject, conditions) : renderPreRunOutcome()}
        </div>
      </div>
    </section>
  `;
}

function renderExperimentStage(subject: MatterEntity, conditions: UiState['chamberConditions']): string {
  const additive = conditions.additiveEntityId ? entityById.get(conditions.additiveEntityId) : null;
  return `
    <section class="experiment-stage" aria-label="Condition chamber preview">
      <div class="stage-reading one">${icon('thermometer')} ${escapeHtml(formatTemperature(conditions.temperatureK))}</div>
      <div class="stage-reading three">${icon('pressure')} ${escapeHtml(formatPressure(conditions.pressureKPa))}</div>
      <div class="stage-reading two">${icon('clock')} ${escapeHtml(formatDuration(conditions.durationMinutes))}</div>
      <div class="stage-chamber"><div class="stage-subject" style="--subject-color:${subject.color}">${escapeHtml(subject.symbol ?? subject.formula ?? subject.name.slice(0, 2))}</div></div>
      <div class="stage-footer"><span>${escapeHtml(subject.name)}${additive ? ` + ${escapeHtml(additive.name)}` : ''}</span><span>${escapeHtml(titleCase(conditions.atmosphere))} · ${escapeHtml(titleCase(conditions.lightBand))}</span></div>
    </section>
  `;
}

function renderPreRunOutcome(): string {
  return `
    <section class="panel outcome-panel">
      <div class="empty-state">
        <div><div class="empty-state-icon">${icon('flask')}</div><h2>Define conditions, then run</h2><p>The model registry will search exact curated outcomes first, reject inapplicable rules, and return an evidence-labeled result or an explicit unknown.</p><button class="primary-button" data-action="run-experiment">${icon('play')} Run experiment</button></div>
      </div>
    </section>
  `;
}

function renderOutcome(outcome: ExperimentOutcome, subject: MatterEntity, conditions: UiState['chamberConditions']): string {
  const resultNames = outcome.resultingEntityIds.map((id) => entityById.get(id)?.name).filter((value): value is string => value !== undefined);
  const timingBasis = outcome.timingBasis ?? 'illustrative';
  const supportingEvidence = outcome.evidenceIds
    .map((id) => evidenceById.get(id))
    .filter((evidence): evidence is EvidenceRecord => evidence !== undefined);
  return `
    <section class="panel outcome-panel">
      <div class="outcome-header"><div><div class="outcome-title">${escapeHtml(outcome.title)}</div><p class="outcome-summary">${escapeHtml(outcome.summary)}</p></div><div class="tag-row">${renderEvidenceBadge(outcome.evidenceClass)}<span class="status-chip">${escapeHtml(titleCase(outcome.confidence))} confidence</span></div></div>
      <div class="outcome-content">
        <div class="outcome-main">
          <div class="inspector-title">Modeled changes</div>
          ${outcome.changes.length ? `<ul class="change-list">${outcome.changes.map((change) => `<li class="change-item"><span class="change-marker"></span><span>${escapeHtml(change)}</span></li>`).join('')}</ul>` : `<div class="notice">${icon('unknown')} No specific change is asserted.</div>`}
          ${resultNames.length ? `<div class="notice success" style="margin-top:12px">${icon('check')} Resulting matter: ${resultNames.map(escapeHtml).join(', ')}</div>` : ''}
          ${outcome.limitations.length ? `<div class="notice warning" style="margin-top:12px">${icon('warning')} ${escapeHtml(outcome.limitations[0]!)}</div>` : ''}
          <div style="height:14px"></div>
          ${renderConditionChart(subject.defaultState?.temperatureK ?? 298.15, conditions.temperatureK, conditions.durationMinutes)}
        </div>
        <div class="outcome-side">
          <div class="inspector-title">${timingBasis === 'calculated' ? 'Calculated timeline' : 'Illustrative sequence'}</div>
          ${timingBasis === 'illustrative' ? `<div class="notice warning" style="margin-bottom:10px">${icon('warning')} Sequence order is illustrative. Step times are not calculated kinetics.</div>` : ''}
          <ol class="timeline-list">${outcome.steps.map((step) => `<li class="timeline-item"><div class="timeline-label">${escapeHtml(step.label)}</div><div class="timeline-detail">${escapeHtml(step.detail)}${timingBasis === 'calculated' ? ` · ${escapeHtml(formatDuration(step.atMinute))}` : ''}</div></li>`).join('')}</ol>
          <div style="height:15px"></div>
          <dl class="definition-list">
            <div class="definition-row"><dt>Category</dt><dd>${escapeHtml(titleCase(outcome.category))}</dd></div>
            <div class="definition-row"><dt>Reversible</dt><dd>${outcome.reversible === null ? 'Undetermined' : outcome.reversible ? 'Yes' : 'No'}</dd></div>
            <div class="definition-row"><dt>Model</dt><dd class="mono">${escapeHtml(outcome.modelId)}</dd></div>
            <div class="definition-row"><dt>Version</dt><dd class="mono">${escapeHtml(outcome.modelVersion)}</dd></div>
          </dl>
          <div style="height:15px"></div>
          <div class="inspector-title">Supporting evidence</div>
          ${supportingEvidence.map((evidence) => `<div class="notice" style="margin-top:8px"><strong>${escapeHtml(evidence.title)}</strong><div class="source-meta" style="margin-top:5px">${renderEvidenceBadge(evidence.classification)} ${escapeHtml(evidence.summary)}</div></div>`).join('')}
        </div>
      </div>
    </section>
  `;
}

function renderConditionChart(startK: number, endK: number, duration: number): string {
  const points = [0, 0.18, 0.55, 1].map((fraction, index) => ({ x: 20 + fraction * 260, y: 125 - ((startK + (endK - startK) * (index === 0 ? 0 : index === 1 ? 0.45 : index === 2 ? 0.9 : 1)) / 2500) * 100 }));
  const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');
  const area = `${line} L 280 135 L 20 135 Z`;
  return `<div class="chart-frame"><svg viewBox="0 0 300 150" role="img" aria-label="Temperature profile chart"><line class="chart-axis" x1="20" y1="135" x2="285" y2="135"/><line class="chart-axis" x1="20" y1="15" x2="20" y2="135"/><line class="chart-grid" x1="20" y1="95" x2="285" y2="95"/><line class="chart-grid" x1="20" y1="55" x2="285" y2="55"/><path class="chart-area" d="${area}"/><path class="chart-line" d="${line}"/><text class="chart-label" x="20" y="147">0 min</text><text class="chart-label" x="252" y="147">${escapeHtml(formatDuration(duration))}</text><text class="chart-label" x="25" y="25">${Math.round(Math.max(startK, endK))} K target</text></svg></div>`;
}

function renderCompare(state: UiState): string {
  const left = entityById.get(state.compareLeftId) ?? entityById.get('mineral-quartz')!;
  const right = entityById.get(state.compareRightId) ?? entityById.get('material-silica-glass')!;
  const rows = compareEntities(left, right);
  const comparableCount = rows.filter((row) => row.comparable).length;
  return `
    <section class="screen">
      <div class="page-header"><div><h1>Compare matter</h1><p class="page-subtitle">A comparison is only marked directly numeric when units match. Different specimen conditions remain visible rather than silently normalized.</p></div></div>
      <div class="compare-grid">
        ${renderCompareSelector('left', left, state.compareLeftId)}
        <div class="compare-vs">VS</div>
        ${renderCompareSelector('right', right, state.compareRightId)}
      </div>
      <div style="height:14px"></div>
      <div class="metric-strip">
        <div class="metric"><div class="metric-value">${rows.length}</div><div class="metric-label">Shared and unmatched properties</div></div>
        <div class="metric"><div class="metric-value">${comparableCount}</div><div class="metric-label">Direct numeric comparisons</div></div>
        <div class="metric"><div class="metric-value">${left.evidenceIds.length}</div><div class="metric-label">Left evidence records</div></div>
        <div class="metric"><div class="metric-value">${right.evidenceIds.length}</div><div class="metric-label">Right evidence records</div></div>
      </div>
      <div class="table-wrap comparison-table">
        <table><thead><tr><th>Property</th><th>${escapeHtml(left.name)}</th><th>${escapeHtml(right.name)}</th><th>Comparability</th></tr></thead><tbody>${rows.map(renderComparisonRow).join('')}</tbody></table>
      </div>
      <div style="height:14px"></div>
      <div class="notice warning">${icon('warning')} “Higher” is not automatically “better.” Matter Lab exposes values and conditions; application-specific material selection requires explicit requirements and guardrails.</div>
    </section>
  `;
}

function renderCompareSelector(side: 'left' | 'right', entity: MatterEntity, selectedId: string): string {
  const options = matterEntities.filter((item) => item.curated && !['elementary-particle', 'composite-particle'].includes(item.kind)).sort((a, b) => a.name.localeCompare(b.name));
  return `<div class="compare-selector"><div class="entity-card-symbol">${escapeHtml(entity.symbol ?? entity.formula ?? entity.name.slice(0, 2))}</div><div style="min-width:0;flex:1"><select class="select-input" data-control="compare-${side}">${options.map((option) => `<option value="${option.id}" ${option.id === selectedId ? 'selected' : ''}>${escapeHtml(option.name)}${option.formula ? ` — ${escapeHtml(option.formula)}` : ''}</option>`).join('')}</select><div class="entity-card-meta">${escapeHtml(entityKindLabel(entity.kind))} · ${escapeHtml(scaleLabel(entity.scale))}</div></div><button class="icon-button" data-action="select-entity" data-entity-id="${entity.id}" title="Open in explorer">${icon('eye')}</button></div>`;
}

function renderComparisonRow(row: ComparisonRow): string {
  const evidenceLeft = row.left ? evidenceById.get(row.left.evidenceId) : null;
  const evidenceRight = row.right ? evidenceById.get(row.right.evidenceId) : null;
  return `<tr><td><strong>${escapeHtml(row.label)}</strong>${row.warning ? `<div class="source-meta">${escapeHtml(row.warning)}</div>` : ''}</td><td>${escapeHtml(propertyDisplay(row.left))}${evidenceLeft ? `<div style="margin-top:5px">${renderEvidenceBadge(evidenceLeft.classification)}</div>` : ''}</td><td>${escapeHtml(propertyDisplay(row.right))}${evidenceRight ? `<div style="margin-top:5px">${renderEvidenceBadge(evidenceRight.classification)}</div>` : ''}</td><td>${row.comparable ? `<span class="evidence-badge measured">${icon('check')} Same numeric unit</span>` : `<span class="evidence-badge unknown">Context required</span>`}</td></tr>`;
}

function renderExperiments(state: UiState): string {
  const experiments = state.workspace.experiments;
  return `
    <section class="screen">
      <div class="page-header"><div><h1>Saved experiments</h1><p class="page-subtitle">Each run stores the exact condition profile, dataset version, selected rule, result, evidence class, limitations, and timestamps.</p></div><div class="page-actions"><button class="primary-button" data-action="navigate" data-route="chamber">${icon('plus')} New experiment</button></div></div>
      <div class="dataset-bar">${icon('database')}<div><div class="text-small soft">Workspace schema 1 · ${escapeHtml(DATASET_VERSION)}</div><div class="source-meta">All records remain in this browser profile unless exported.</div></div><div class="dataset-progress"><span></span></div><span class="evidence-badge measured">Local</span></div>
      ${experiments.length ? `<div class="experiment-list">${experiments.map((record) => { const subject = entityById.get(record.subjectEntityId); return `<article class="experiment-row"><div><div class="experiment-name">${escapeHtml(record.name)}</div><div class="experiment-meta">${escapeHtml(subject?.name ?? record.subjectEntityId)} · ${escapeHtml(formatDateTime(record.createdAt))}</div></div><div>${renderEvidenceBadge(record.outcome.evidenceClass)}</div><div class="muted text-small">${escapeHtml(titleCase(record.outcome.category))}</div><div class="page-actions"><button class="icon-button" data-action="reopen-experiment" data-experiment-id="${record.id}" title="Reopen">${icon('eye')}</button><button class="icon-button" data-action="delete-experiment" data-experiment-id="${record.id}" title="Delete">${icon('trash')}</button></div></article>`; }).join('')}</div>` : `<div class="empty-state panel"><div><div class="empty-state-icon">${icon('history')}</div><h2>No saved experiments</h2><p>Run a supported or unsupported condition profile, inspect its evidence, then save it. Unknown results are valid records.</p><button class="primary-button" data-action="navigate" data-route="chamber">${icon('flask')} Open condition chamber</button></div></div>`}
    </section>
  `;
}

function renderSources(_state: UiState): string {
  return `
    <section class="screen">
      <div class="page-header"><div><h1>Sources and dataset registry</h1><p class="page-subtitle">The bundled dataset is version-addressable and field provenance remains separate from external source targets. Live scientific APIs are not silently queried.</p></div></div>
      <div class="metric-strip">
        <div class="metric"><div class="metric-value">${sourceRegistry.length}</div><div class="metric-label">Registered source systems</div></div>
        <div class="metric"><div class="metric-value">${evidenceRegistry.length}</div><div class="metric-label">Evidence definitions</div></div>
        <div class="metric"><div class="metric-value">${datasetSnapshots.length}</div><div class="metric-label">Immutable dataset snapshots</div></div>
        <div class="metric"><div class="metric-value">${fieldProvenanceRecords.length}</div><div class="metric-label">Field provenance mappings</div></div>
      </div>
      <div class="notice warning" style="margin-bottom:14px">${icon('warning')} Runtime network calls remain zero. Repository snapshots identify bundled Matter Lab bytes; they do not imply that raw third-party datasets were downloaded or redistributed.</div>
      <section class="panel">
        <div class="panel-header"><h2 class="panel-title">Immutable bundled snapshots</h2><span class="panel-kicker">${datasetSnapshots.length}</span></div>
        <div class="table-wrap" style="border:0;border-radius:0"><table><thead><tr><th>Snapshot</th><th>Dataset</th><th>Dataset SHA-256</th><th>Tracked paths</th><th>External raw data</th></tr></thead><tbody>${datasetSnapshots.map((snapshot) => `<tr><td><strong>${escapeHtml(snapshot.id)}</strong><div class="source-meta">${escapeHtml(snapshot.description)}</div></td><td>${escapeHtml(snapshot.datasetVersion)}</td><td class="mono">${escapeHtml(snapshot.datasetSha256.slice(0, 12))}</td><td>${snapshot.paths.map(escapeHtml).join('<br>')}</td><td>${snapshot.externalRawDataIncluded ? 'Included' : 'Not included'}</td></tr>`).join('')}</tbody></table></div>
      </section>
      <div style="height:18px"></div>
      <section class="panel">
        <div class="panel-header"><h2 class="panel-title">Field-level provenance</h2><span class="panel-kicker">representative golden mappings</span></div>
        <div class="table-wrap" style="border:0;border-radius:0"><table><thead><tr><th>Target field</th><th>Snapshot</th><th>Evidence</th><th>Sources</th><th>Method</th></tr></thead><tbody>${fieldProvenanceRecords.map((record) => {
          const evidence = evidenceById.get(record.evidenceId);
          const sources = record.sourceIds.map((id) => sourceById.get(id)?.name ?? id);
          return `<tr><td><strong>${escapeHtml(record.targetId)}.${escapeHtml(record.fieldPath)}</strong><div class="source-meta">${escapeHtml(record.note)}</div></td><td class="mono">${escapeHtml(record.snapshotId)}</td><td>${evidence ? `${renderEvidenceBadge(evidence.classification)} ${escapeHtml(evidence.title)}` : escapeHtml(record.evidenceId)}</td><td>${sources.map(escapeHtml).join('<br>')}</td><td>${escapeHtml(record.method)}</td></tr>`;
        }).join('')}</tbody></table></div>
      </section>
      <div style="height:18px"></div>
      <div class="source-grid">${sourceRegistry.map((source) => `<article class="source-card"><h2>${escapeHtml(source.name)}</h2><div class="muted text-small">${escapeHtml(source.organization)}</div><p>${escapeHtml(source.description)}</p><div class="tag-row">${source.domains.slice(0, 4).map((domain) => `<span class="category-chip">${escapeHtml(domain)}</span>`).join('')}</div><div class="source-card-footer"><span class="source-meta">${escapeHtml(source.versionLabel)}</span><a class="compact-button" href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">Source ${icon('external')}</a></div></article>`).join('')}</div>
      <div style="height:18px"></div>
      <section class="panel"><div class="panel-header"><h2 class="panel-title">Evidence vocabulary</h2><span class="panel-kicker">mandatory on every result</span></div><div class="table-wrap" style="border:0;border-radius:0"><table><thead><tr><th>Class</th><th>Meaning</th><th>Method</th><th>Applicability</th></tr></thead><tbody>${evidenceRegistry.map((record) => `<tr><td>${renderEvidenceBadge(record.classification)}</td><td>${escapeHtml(record.summary)}</td><td>${escapeHtml(record.method)}</td><td>${escapeHtml(record.applicability)}</td></tr>`).join('')}</tbody></table></div></section>
    </section>
  `;
}

function renderAbout(): string {
  const principles = [
    'Evidence before animation.', 'Conditions before conclusions.', 'Matter identity and matter state remain separate.', 'Unknown is better than invented.', 'Every model declares its applicability and limitations.', 'The graph stores typed relationships; the interface chooses a contextual hierarchy.', 'Small and deep precedes broad and shallow.', 'User-created does not mean scientifically validated.', 'Measured and computed data never silently merge.', 'Matter Lab provides material intelligence without absorbing every surrounding simulator.'
  ];
  return `
    <section class="screen">
      <div class="page-header"><div><h1>About Matter Lab</h1><p class="page-subtitle">A local-first multiscale matter explorer and evidence-aware virtual experiment workbench.</p></div></div>
      <div class="about-grid">
        <section class="panel"><div class="panel-header"><h2 class="panel-title">Product definition</h2></div><div class="panel-body"><p class="soft">Matter Lab connects particles, atoms, isotopes, compounds, minerals, phases, mixtures, alloys, glasses, rocks, and material systems through typed composition and transformation graphs. It then evaluates narrow condition profiles through explicit models whose evidence and limitations remain visible.</p><div class="notice success">${icon('shield')} The application is educational and exploratory. It does not provide certified engineering, medical, hazardous synthesis, or safety conclusions.</div><div style="height:14px"></div><h2>Repository boundary</h2><p class="muted text-small">Matter Lab owns identity, composition, structure, state, properties, evidence, and transformation records. A separate physics sandbox should own spatial simulation, time stepping, general fields, collisions, and solver orchestration.</p></div></section>
        <section class="panel"><div class="panel-header"><h2 class="panel-title">Product principles</h2></div><div class="panel-body principle-list">${principles.map((principle, index) => `<div class="principle"><span class="principle-number">${String(index + 1).padStart(2, '0')}</span><span class="soft text-small">${escapeHtml(principle)}</span></div>`).join('')}</div></section>
      </div>
      <div style="height:14px"></div>
      <section class="panel"><div class="panel-header"><h2 class="panel-title">What this build includes</h2><span class="panel-kicker">production-shaped MVP</span></div><div class="panel-body"><div class="entity-list">${[
        ['branch', 'Typed matter graph', 'Contextual composition, phase, isotope, allotrope, and source relations.'],
        ['cube', 'Interactive representations', 'Canvas-based atom, molecule, lattice, material, and particle models.'],
        ['flask', 'Condition chamber', 'Temperature, pressure, atmosphere, light, time, additive, field, and stress inputs.'],
        ['shield', 'Evidence discipline', 'Measured, computed, interpolated, rule-based, hypothesis, and unknown outcomes.'],
        ['history', 'Reproducible workspace', 'Saved runs, replay, import, export, versioning, and offline storage.'],
        ['compare', 'Material comparison', 'Condition warnings and direct numeric comparisons only when units align.']
      ].map(([iconName, title, detail]) => `<div class="entity-card"><div class="entity-card-symbol">${icon(iconName as IconName)}</div><div><div class="entity-card-title">${escapeHtml(title)}</div><div class="entity-card-meta" style="white-space:normal">${escapeHtml(detail)}</div></div></div>`).join('')}</div></div></section>
    </section>
  `;
}

function renderEntityCard(entity: MatterEntity, detail?: string): string {
  return `<button class="entity-card" data-action="select-entity" data-entity-id="${entity.id}"><span class="entity-card-symbol">${escapeHtml(entity.symbol ?? entity.formula ?? entity.name.slice(0, 2))}</span><span style="min-width:0"><span class="entity-card-title">${escapeHtml(entity.name)}</span><span class="entity-card-meta">${escapeHtml(detail ?? `${entityKindLabel(entity.kind)}${entity.formula ? ` · ${entity.formula}` : ''}`)}</span></span>${icon('chevron-right')}</button>`;
}

function renderEvidenceBadge(classification: EvidenceClass): string {
  const badgeIcon: Record<EvidenceClass, IconName> = { measured: 'check', computed: 'settings', interpolated: 'chart', 'rule-based': 'branch', hypothesis: 'light', unknown: 'unknown' };
  return `<span class="evidence-badge ${classification}">${icon(badgeIcon[classification])}${escapeHtml(evidenceLabel(classification))}</span>`;
}

function renderSourceItem(source: NonNullable<ReturnType<typeof sourceById.get>>): string {
  return `<a class="source-item" href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer"><div style="display:flex;justify-content:space-between;gap:8px"><span class="source-name">${escapeHtml(source.name)}</span>${icon('external')}</div><div class="source-meta">${escapeHtml(source.organization)} · ${escapeHtml(source.versionLabel)}</div></a>`;
}

function renderModal(state: UiState): string {
  if (state.modal === 'none') return '';
  if (state.modal === 'import') {
    return `<div class="modal-backdrop" data-action="close-modal"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" data-modal-content><div class="modal-header"><div><h2 id="modal-title" style="margin:0">Import Matter Lab workspace</h2><div class="muted text-small">Replaces the current local workspace after validation</div></div><button class="icon-button" data-action="close-modal" aria-label="Close">${icon('x')}</button></div><div class="modal-body"><div class="notice warning">${icon('warning')} Export the current workspace first when it contains records you need to retain.</div><div style="height:14px"></div><button class="primary-button" data-action="choose-workspace-file">${icon('file')} Choose JSON workspace</button></div></section></div>`;
  }
  return `<div class="modal-backdrop" data-action="close-modal"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="workspace-settings-title" data-modal-content><div class="modal-header"><h2 id="workspace-settings-title" style="margin:0">Workspace settings</h2><button class="icon-button" data-action="close-modal" aria-label="Close">${icon('x')}</button></div><div class="modal-body"><div class="notice danger">${icon('warning')} Reset replaces the active workspace with defaults and removes its favorites and experiments. Protected recovery snapshots and native migration backups are retained.</div></div><div class="modal-footer"><button class="secondary-button" data-action="close-modal">Cancel</button><button class="secondary-button" data-action="reset-workspace">${icon('trash')} Reset workspace</button></div></section></div>`;
}

function renderToasts(state: UiState): string {
  if (!state.toasts.length) return '';
  const toneIcon: Record<UiState['toasts'][number]['tone'], IconName> = { neutral: 'info', success: 'check', warning: 'warning', danger: 'x' };
  return `<div class="toast-stack" aria-live="polite">${state.toasts.map((toast) => `<div class="toast"><div>${icon(toneIcon[toast.tone])}</div><div><div class="toast-title">${escapeHtml(toast.title)}</div><div class="toast-detail">${escapeHtml(toast.detail)}</div></div></div>`).join('')}</div>`;
}
