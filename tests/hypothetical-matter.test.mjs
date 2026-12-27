import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HYPOTHETICAL_PROJECT_FORMAT,
  HYPOTHETICAL_PROJECT_MAX_BYTES,
  changeHypotheticalBasis,
  createHypotheticalProject,
  exportHypotheticalProject,
  importHypotheticalProject,
  newHypotheticalComponent,
  newHypotheticalProcessStep,
  reviewHypotheticalProject,
  suggestKnownMatter,
  unitForHypotheticalBasis
} from '../dist/app/lib/hypothetical-matter.js';
import { renderHypotheticalBuilder } from '../dist/app/components/builder-screen.js';
import { renderHiddenFileInputs } from '../dist/app/components/screens.js';

const NOW = '2026-10-08T02:24:00.000Z';
const ID = 'user-matter-example-0001';

function example() {
  const project = createHypotheticalProject(ID, NOW);
  project.name = 'Proposed iron-carbon mixture';
  project.kind = 'alloy';
  project.components = [
    { entityId: 'element-fe', role: 'constituent', amount: 0.98, unit: 'fraction' },
    { entityId: 'element-c', role: 'dopant', amount: 0.02, unit: 'fraction' }
  ];
  return project;
}

test('a new custom project is explicitly hypothetical and not a canonical matter entity', () => {
  const project = createHypotheticalProject(ID, NOW);
  assert.equal(project.format, HYPOTHETICAL_PROJECT_FORMAT);
  assert.equal(project.schemaVersion, 1);
  assert.equal(project.evidenceClass, 'hypothesis');
  assert.equal(project.basis, 'mass-fraction');
  assert.equal(project.components.length, 0);
  assert.equal(reviewHypotheticalProject(project).valid, false);
  assert.equal(project.createdAt, NOW);
});

test('private project JSON round-trips without modifying values or the existing workspace', () => {
  const project = example();
  const first = exportHypotheticalProject(project);
  const restored = importHypotheticalProject(first);
  assert.deepEqual(restored, project);
  assert.equal(exportHypotheticalProject(restored), first);
  assert.equal(restored.evidenceClass, 'hypothesis');
  assert.equal(restored.datasetVersion, project.datasetVersion);
  assert.equal(restored.components[0].amount, 0.98);
});

test('quantitative bases use consistent units and never convert amounts on basis change', () => {
  const project = example();
  const changed = changeHypotheticalBasis(project, 'atomic-count');
  assert.equal(changed.basis, 'atomic-count');
  assert.deepEqual(changed.components.map((c) => c.amount), [null, null]);
  assert.deepEqual(changed.components.map((c) => c.unit), ['count', 'count']);
  assert.equal(project.components[0].amount, 0.98, 'source draft was not mutated');
  assert.equal(unitForHypotheticalBasis('conceptual'), 'unspecified');
  assert.equal(unitForHypotheticalBasis('molar-fraction'), 'fraction');
  assert.throws(() => changeHypotheticalBasis(project, 'nonsense'), /Unsupported composition basis/);
});

test('fraction sum greater than one, duplicate IDs, and unknown components fail closed', () => {
  const tooMuch = example();
  tooMuch.components[0].amount = 1;
  assert.match(reviewHypotheticalProject(tooMuch).errors.join(' '), /exceed 1/);
  const duplicate = example();
  duplicate.components[1].entityId = 'element-fe';
  assert.match(reviewHypotheticalProject(duplicate).errors.join(' '), /duplicates/);
  const missing = example();
  missing.components[1].entityId = 'not-in-the-dataset';
  assert.match(reviewHypotheticalProject(missing).errors.join(' '), /existing curated matter identity/);
});

test('fraction totals below one retain an explicit unknown remainder rather than inferred purity', () => {
  const project = example();
  project.components[0].amount = 0.70;
  const review = reviewHypotheticalProject(project);
  assert.equal(review.valid, true);
  assert.equal(review.fractionTotal, 0.72);
  assert.match(review.warnings.join(' '), /remainder is unknown/);
  assert.equal(project.purityPercent, null);
});

test('atomic-count, conceptual, basis and unit validation reject false quantitative precision', () => {
  const fractionalAtoms = changeHypotheticalBasis(example(), 'atomic-count');
  fractionalAtoms.components[0].amount = 1.2;
  fractionalAtoms.components[1].amount = 1;
  assert.match(reviewHypotheticalProject(fractionalAtoms).errors.join(' '), /positive safe integer/);
  const conceptual = changeHypotheticalBasis(example(), 'conceptual');
  assert.equal(reviewHypotheticalProject(conceptual).valid, true);
  assert.match(reviewHypotheticalProject(conceptual).warnings.join(' '), /not quantitative/);
  conceptual.components[0].amount = 2;
  assert.match(reviewHypotheticalProject(conceptual).errors.join(' '), /unknown quantity/);
  const wrongUnit = example();
  wrongUnit.components[0].unit = 'count';
  assert.match(reviewHypotheticalProject(wrongUnit).errors.join(' '), /unit inconsistent/);
  const missingAmount = example();
  missingAmount.components[0].amount = null;
  assert.match(reviewHypotheticalProject(missingAmount).errors.join(' '), /finite numeric amount/);
});

test('unknown processing states, malformed records, and duplicate step IDs are rejected', () => {
  const project = example();
  const step = newHypotheticalProcessStep('step-00000001');
  step.description = 'Unverified processing assumption';
  project.processingSteps = [step, { ...step }];
  assert.match(reviewHypotheticalProject(project).errors.join(' '), /duplicate step ID/);
  project.processingSteps = [step];
  assert.equal(reviewHypotheticalProject(project).valid, true);
  project.processingSteps[0].status = 'measured';
  assert.match(reviewHypotheticalProject(project).errors.join(' '), /unsupported status/);
  const unknownKeys = { ...example(), approvedAsReal: true };
  assert.equal(reviewHypotheticalProject(unknownKeys).valid, false);
  assert.throws(() => importHypotheticalProject(JSON.stringify(unknownKeys)), /exactly/);
});

test('invalid scientific status, implausible purity, invalid timestamps, and unknown schema fail closed', () => {
  const project = example();
  project.evidenceClass = 'measured';
  assert.match(reviewHypotheticalProject(project).errors.join(' '), /hypothesis/);
  const purity = example();
  purity.purityPercent = 110;
  assert.match(reviewHypotheticalProject(purity).errors.join(' '), /finite percentage/);
  const future = example();
  future.updatedAt = '1970-01-01T00:00:00.000Z';
  assert.match(reviewHypotheticalProject(future).errors.join(' '), /chronological/);
  const version = example();
  version.schemaVersion = 2;
  assert.match(reviewHypotheticalProject(version).errors.join(' '), /Unsupported hypothetical project format/);
  assert.throws(() => importHypotheticalProject('{"hello":"world"}'), /exactly/);
});

test('JSON parsing has bounded size and rejects malformed data without altering a prior draft', () => {
  const existing = example();
  const before = JSON.stringify(existing);
  assert.throws(() => importHypotheticalProject('{bad-json'), /valid JSON/);
  assert.throws(() => importHypotheticalProject(' '.repeat(HYPOTHETICAL_PROJECT_MAX_BYTES + 1)), /256 KiB/);
  assert.equal(JSON.stringify(existing), before);
});

test('identity-only periodic records are not accepted as curated ingredients', () => {
  const project = example();
  project.components[1].entityId = 'element-he';
  const review = reviewHypotheticalProject(project);
  assert.equal(review.valid, false);
  assert.match(review.errors.join(' '), /existing curated matter identity/);
  assert.throws(() => importHypotheticalProject(JSON.stringify(project)), /curated matter identity/);
});

test('older dataset identities retain their version and cannot claim current reference suggestions', () => {
  const project = example();
  project.datasetVersion = 'golden-matter-0.1.0';
  const review = reviewHypotheticalProject(project);
  assert.equal(review.valid, true);
  assert.match(review.warnings.join(' '), /current-dataset reference suggestions are withheld/);
  assert.deepEqual(suggestKnownMatter(project), []);
  assert.equal(importHypotheticalProject(exportHypotheticalProject(project)).datasetVersion, 'golden-matter-0.1.0');
});

test('review and attempted save stay reachable for incomplete drafts without silent export', () => {
  const empty = createHypotheticalProject(ID, NOW);
  const html = renderHypotheticalBuilder(empty);
  assert.match(html, /data-action="builder-review"/);
  assert.match(html, /id="builder-review-content"/);
  assert.match(html, /data-action="builder-export"/);
  assert.doesNotMatch(html, /data-action="builder-export" disabled/);
  assert.throws(() => exportHypotheticalProject(empty), /project name/i);
});

test('candidate suggestions are references, not measurements or automatic canonical matching', () => {
  const candidates = suggestKnownMatter(example());
  const steel = candidates.find((candidate) => candidate.entityId === 'material-steel');
  assert.ok(steel, 'two listed constituents overlap with the curated steel reference');
  assert.deepEqual(steel.sharedComponentIds.sort(), ['element-c', 'element-fe']);
  assert.match(steel.note, /no equivalence/);
  assert.deepEqual(suggestKnownMatter(createHypotheticalProject(ID, NOW)), []);
});

test('builder markup displays explicit hypothesis, data-loss and evidence warnings', () => {
  const html = renderHypotheticalBuilder(example());
  assert.match(html, /Hypothesis — unverified/);
  assert.match(html, /session-only/);
  assert.match(html, /not saved in the workspace SQLite database/);
  assert.match(html, /data-action="builder-export"/);
  assert.match(html, /Save project file/);
  assert.match(html, /data-builder-component-index="0"/);
});

test('even malformed quantity attributes are escaped before any DOM insertion', () => {
  const project = example();
  project.components[0].amount = '"><img src=x onerror=alert(1)>';
  project.purityPercent = '"><svg onload=alert(1)>';
  const html = renderHypotheticalBuilder(project);
  assert.equal(reviewHypotheticalProject(project).valid, false);
  assert.ok(!html.includes('<img src=x onerror=alert(1)>'));
  assert.ok(!html.includes('<svg onload=alert(1)>'));
  assert.ok(html.includes('&quot;&gt;&lt;img'));
  assert.ok(html.includes('&quot;&gt;&lt;svg'));
});

test('untrusted project text is HTML-escaped in the builder and not executed', () => {
  const project = example();
  project.name = '<img src=x onerror=alert(1)>';
  const html = renderHypotheticalBuilder(project);
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!html.includes('<img src=x onerror=alert(1)>'));
});

test('file choosers are programmatic-only and never invisible Tab stops (B22)', () => {
  const html = renderHiddenFileInputs();
  for (const id of ['workspace-file-input', 'builder-project-file']) {
    const input = html.match(new RegExp('<input[^>]+id="' + id + '"[^>]*>'))?.[0];
    assert.ok(input, id + ' must exist for the visible import button');
    assert.match(input, /\shidden\b/);
    assert.match(input, /tabindex="-1"/);
    assert.match(input, /aria-hidden="true"/);
    assert.match(input, /type="file"/);
  }
  assert.equal((html.match(/type="file"/g) ?? []).length, 2);
  assert.doesNotMatch(html, /class="sr-only"/);
});
