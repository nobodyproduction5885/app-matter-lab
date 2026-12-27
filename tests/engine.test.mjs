import test from 'node:test';
import assert from 'node:assert/strict';
import { entityById, evidenceRegistry, matterEntities, sourceRegistry } from '../dist/app/data/matter.js';
import { periodicElements } from '../dist/app/data/periodic.js';
import { compareEntities, defaultConditions, evaluateExperiment, evaluateExperimentWithTrace, findLinkedScalePath, flattenComposition, getCompositionTree, listTransformationModels, searchMatter } from '../dist/app/lib/engine.js';

test('bundles all 118 periodic identities', () => {
  assert.equal(periodicElements.length, 118);
  assert.equal(periodicElements[0].symbol, 'H');
  assert.equal(periodicElements[117].symbol, 'Og');
  assert.equal(matterEntities.filter((entity) => entity.kind === 'element').length, 118);
});

test('exact formula search prioritizes the matching record', () => {
  const results = searchMatter('SiO2');
  assert.ok(results.length > 0);
  assert.equal(results[0].entity.id, 'compound-silicon-dioxide');
});

test('quartz composition reaches silicon and oxygen', () => {
  const tree = getCompositionTree('mineral-quartz', 6);
  const ids = flattenComposition(tree, 30).map((node) => node.entity.id);
  assert.ok(ids.includes('compound-silicon-dioxide'));
  assert.ok(ids.includes('element-si'));
  assert.ok(ids.includes('element-o'));
});

test('scale navigation preserves a forward composition path', () => {
  const path = findLinkedScalePath('mineral-quartz', 'atomic');
  assert.ok(path);
  assert.deepEqual(path.entityIds, ['mineral-quartz', 'compound-silicon-dioxide', 'element-si']);
  assert.equal(path.entity.id, 'element-si');
});

test('scale navigation follows declared structural relations without global substitution', () => {
  const path = findLinkedScalePath('element-fe', 'nuclear');
  assert.ok(path);
  assert.deepEqual(path.entityIds, ['element-fe', 'isotope-iron-56']);
  assert.equal(path.entity.id, 'isotope-iron-56');
});

test('scale navigation returns unsupported instead of unrelated curated matter', () => {
  assert.equal(findLinkedScalePath('isotope-iron-56', 'material'), null);
  assert.equal(findLinkedScalePath('compound-water', 'crystal'), null);
});

test('water freezes below the reference threshold near atmospheric pressure', () => {
  const water = entityById.get('compound-water');
  assert.ok(water);
  const conditions = defaultConditions(water);
  conditions.temperatureK = 260;
  const outcome = evaluateExperiment(water.id, conditions);
  assert.equal(outcome.category, 'freezing');
  assert.deepEqual(outcome.resultingEntityIds, ['phase-ice']);
  assert.equal(outcome.evidenceClass, 'rule-based');
  assert.equal(outcome.timingBasis, 'illustrative');
});

test('water returns unknown outside the pressure applicability range', () => {
  const water = entityById.get('compound-water');
  assert.ok(water);
  const conditions = defaultConditions(water);
  conditions.temperatureK = 260;
  conditions.pressureKPa = 3000;
  const outcome = evaluateExperiment(water.id, conditions);
  assert.equal(outcome.category, 'unknown');
  assert.equal(outcome.modelId, 'registry-no-match');
});

test('quartz alpha-beta transition is selected above its rounded threshold', () => {
  const quartz = entityById.get('mineral-quartz');
  assert.ok(quartz);
  const conditions = defaultConditions(quartz);
  conditions.temperatureK = 900;
  const outcome = evaluateExperiment(quartz.id, conditions);
  assert.equal(outcome.category, 'phase-transition');
  assert.ok(outcome.resultingEntityIds.includes('phase-beta-quartz'));
});

test('moist oxidizing conditions select the iron surface oxidation rule', () => {
  const iron = entityById.get('element-fe');
  assert.ok(iron);
  const conditions = defaultConditions(iron);
  conditions.atmosphere = 'oxygen';
  conditions.humidityPercent = 60;
  conditions.durationMinutes = 1440;
  const outcome = evaluateExperiment(iron.id, conditions);
  assert.equal(outcome.category, 'oxidation');
  assert.ok(outcome.resultingEntityIds.includes('mineral-hematite'));
});

test('water contact does not overstate complete sodium chloride dissolution', () => {
  const salt = entityById.get('mineral-halite');
  assert.ok(salt);
  const conditions = defaultConditions(salt);
  conditions.additiveEntityId = 'compound-water';
  conditions.additiveAmount = 0.001;
  conditions.additiveUnit = 'mL';
  const evaluation = evaluateExperimentWithTrace(salt.id, conditions);
  assert.equal(evaluation.selectedModelId, 'nacl-water-dissolution');
  assert.equal(evaluation.outcome.category, 'unknown');
  assert.equal(evaluation.outcome.evidenceClass, 'rule-based');
  assert.equal(evaluation.outcome.timingBasis, 'illustrative');
  assert.deepEqual(evaluation.outcome.resultingEntityIds, []);
  assert.match(evaluation.outcome.summary, /lacks subject quantity and saturation data/i);
});

test('sodium chloride without a water additive does not select the dissolution model', () => {
  const salt = entityById.get('mineral-halite');
  assert.ok(salt);
  const evaluation = evaluateExperimentWithTrace(salt.id, defaultConditions(salt));
  assert.notEqual(evaluation.selectedModelId, 'nacl-water-dissolution');
  assert.equal(evaluation.outcome.category, 'unknown');
});

test('comparison only marks same-unit numeric values directly comparable', () => {
  const diamond = entityById.get('material-diamond');
  const graphite = entityById.get('material-graphite');
  assert.ok(diamond && graphite);
  const rows = compareEntities(diamond, graphite);
  const density = rows.find((row) => row.key === 'density');
  assert.ok(density);
  assert.equal(density.comparable, true);
});

test('source and evidence registries are non-empty and internally referenced', () => {
  assert.ok(sourceRegistry.length >= 6);
  assert.ok(evidenceRegistry.length >= 6);
  const sourceIds = new Set(sourceRegistry.map((source) => source.id));
  for (const evidence of evidenceRegistry) {
    for (const sourceId of evidence.sourceIds) assert.ok(sourceIds.has(sourceId), `${evidence.id} references ${sourceId}`);
  }
});


test('transformation registry exposes complete immutable model metadata', () => {
  const models = listTransformationModels();
  assert.equal(models.length, 15);
  assert.equal(new Set(models.map((model) => model.id)).size, models.length);
  assert.equal(models[0].id, 'water-pressure-domain-guard');
  assert.ok(Object.isFrozen(models));
  for (let index = 0; index < models.length; index += 1) {
    const model = models[index];
    assert.match(model.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.match(model.version, /^\d+\.\d+\.\d+/);
    assert.ok(model.requiredInputs.includes('subject'));
    assert.ok(model.applicabilitySummary.length > 0);
    assert.ok(model.limitations.length > 0);
    if (index > 0) assert.ok(models[index - 1].priority >= model.priority);
  }
});

test('registry trace preserves high-temperature silica precedence', () => {
  const quartz = entityById.get('mineral-quartz');
  assert.ok(quartz);
  const conditions = defaultConditions(quartz);
  conditions.temperatureK = 2100;
  const evaluation = evaluateExperimentWithTrace(quartz.id, conditions);
  assert.equal(evaluation.selectedModelId, 'silica-melt-reference');
  assert.equal(evaluation.outcome.modelId, 'silica-melt-reference');
  assert.equal(evaluation.trace.at(-1).status, 'eligible');
  assert.equal(evaluation.trace.at(-1).modelId, 'silica-melt-reference');
  assert.equal(evaluation.trace.some((entry) => entry.modelId === 'quartz-alpha-beta'), false);
});

test('water pressure guard blocks generic optical fallback outside its domain', () => {
  const water = entityById.get('compound-water');
  assert.ok(water);
  const conditions = defaultConditions(water);
  conditions.pressureKPa = 3000;
  conditions.lightBand = 'visible';
  conditions.lightIntensity = 80;
  const evaluation = evaluateExperimentWithTrace(water.id, conditions);
  assert.equal(evaluation.selectedModelId, null);
  assert.equal(evaluation.outcome.category, 'unknown');
  assert.equal(evaluation.trace.length, 1);
  assert.equal(evaluation.trace[0].modelId, 'water-pressure-domain-guard');
  assert.equal(evaluation.trace[0].status, 'blocked');
});

test('generic optical fallback remains available to otherwise unmodeled matter', () => {
  const copper = entityById.get('element-cu');
  assert.ok(copper);
  const conditions = defaultConditions(copper);
  conditions.lightBand = 'visible';
  conditions.lightIntensity = 50;
  const evaluation = evaluateExperimentWithTrace(copper.id, conditions);
  assert.equal(evaluation.selectedModelId, 'generic-optical-exposure');
  assert.equal(evaluation.outcome.category, 'reversible-property-change');
});

test('all bundled generated outcomes separate result evidence from supporting references', () => {
  const cases = [
    ['compound-water', (conditions) => { conditions.temperatureK = 260; }, 'water-freeze-atm'],
    ['phase-ice', (conditions) => { conditions.temperatureK = 300; }, 'ice-melt-atm'],
    ['compound-water', (conditions) => { conditions.temperatureK = 400; }, 'water-vaporize-atm'],
    ['compound-water', () => {}, 'water-liquid-window'],
    ['mineral-quartz', (conditions) => { conditions.temperatureK = 2100; }, 'silica-melt-reference'],
    ['mineral-quartz', (conditions) => { conditions.temperatureK = 900; }, 'quartz-alpha-beta'],
    ['phase-beta-quartz', (conditions) => { conditions.temperatureK = 800; }, 'quartz-beta-alpha'],
    ['mineral-halite', (conditions) => { conditions.additiveEntityId = 'compound-water'; conditions.additiveAmount = 100; conditions.additiveUnit = 'mL'; }, 'nacl-water-dissolution'],
    ['mineral-halite', (conditions) => { conditions.temperatureK = 1100; }, 'nacl-melt-reference'],
    ['element-fe', (conditions) => { conditions.temperatureK = 1900; }, 'iron-melt-reference'],
    ['element-fe', (conditions) => { conditions.temperatureK = 1200; }, 'iron-curie-reference'],
    ['element-fe', (conditions) => { conditions.atmosphere = 'oxygen'; conditions.humidityPercent = 60; conditions.durationMinutes = 1440; }, 'iron-oxidation-moist-air'],
    ['material-diamond', (conditions) => { conditions.atmosphere = 'oxygen'; conditions.temperatureK = 900; }, 'carbon-oxidation-hot-oxygen'],
    ['element-cu', (conditions) => { conditions.lightBand = 'visible'; conditions.lightIntensity = 50; }, 'generic-optical-exposure']
  ];

  for (const [subjectId, configure, expectedModelId] of cases) {
    const subject = entityById.get(subjectId);
    assert.ok(subject, subjectId);
    const conditions = defaultConditions(subject);
    configure(conditions);
    const evaluation = evaluateExperimentWithTrace(subject.id, conditions);
    assert.equal(evaluation.selectedModelId, expectedModelId, subjectId);
    assert.notEqual(evaluation.outcome.evidenceClass, 'measured', expectedModelId);
    assert.equal(evaluation.outcome.timingBasis, 'illustrative', expectedModelId);
    assert.ok(evaluation.outcome.evidenceIds.some((id) => id.startsWith('ev-claim-')), expectedModelId);
  }
});
