import test from 'node:test';
import assert from 'node:assert/strict';
import { entityById } from '../dist/app/data/matter.js';
import { defaultConditions } from '../dist/app/lib/engine.js';
import { TransformationModelRegistry } from '../dist/app/lib/model-registry.js';

function outcome(modelId, modelVersion = '1.0.0') {
  return {
    id: `outcome-${modelId}`,
    category: modelId === 'registry-no-match' ? 'unknown' : 'no-documented-change',
    title: modelId,
    summary: modelId,
    evidenceClass: modelId === 'registry-no-match' ? 'unknown' : 'rule-based',
    evidenceIds: [],
    resultingEntityIds: [],
    changes: [],
    unchanged: [],
    steps: [],
    timingBasis: 'illustrative',
    assumptions: [],
    limitations: [],
    confidence: modelId === 'registry-no-match' ? 'unknown' : 'moderate',
    reversible: null,
    modelId,
    modelVersion
  };
}

function context() {
  const subject = entityById.get('compound-water');
  assert.ok(subject);
  const conditions = defaultConditions(subject);
  return {
    subject,
    conditions,
    nearAtmosphericPressure: true,
    durationMinutes: conditions.durationMinutes,
    temperatureK: conditions.temperatureK
  };
}

function model(id, priority, status = 'eligible') {
  return {
    kind: 'outcome',
    id,
    version: '1.0.0',
    title: id,
    description: `${id} description`,
    priority,
    supportedEntityIds: 'all',
    requiredInputs: ['subject'],
    applicabilitySummary: `${id} applicability`,
    limitations: [`${id} limitation`],
    applicability: () => ({ status, reason: `${id} ${status}` }),
    evaluate: () => outcome(id)
  };
}

const unknownFactory = () => outcome('registry-no-match', 'test-dataset');

test('registry rejects duplicate model IDs', () => {
  const duplicate = model('duplicate-model', 1);
  assert.throws(
    () => new TransformationModelRegistry([duplicate, duplicate]),
    /Duplicate transformation model ID/
  );
});

test('registry selects the highest-priority eligible model deterministically', () => {
  const registry = new TransformationModelRegistry([
    model('lower-priority', 10),
    model('higher-priority', 50)
  ]);
  const evaluation = registry.evaluate(context(), unknownFactory);
  assert.equal(evaluation.selectedModelId, 'higher-priority');
  assert.equal(evaluation.outcome.modelId, 'higher-priority');
  assert.deepEqual(evaluation.trace.map((entry) => entry.modelId), ['higher-priority']);
});

test('blocked applicability stops lower-priority fallback models', () => {
  const guard = {
    kind: 'guard',
    id: 'domain-guard',
    version: '1.0.0',
    title: 'Domain guard',
    description: 'Stops evaluation outside a declared domain.',
    priority: 100,
    supportedEntityIds: 'all',
    requiredInputs: ['subject'],
    applicabilitySummary: 'Always blocks for this test.',
    limitations: ['Test-only guard.'],
    applicability: () => ({ status: 'blocked', reason: 'Outside domain.' })
  };
  const registry = new TransformationModelRegistry([model('fallback-model', 1), guard]);
  const evaluation = registry.evaluate(context(), unknownFactory);
  assert.equal(evaluation.selectedModelId, null);
  assert.equal(evaluation.outcome.modelId, 'registry-no-match');
  assert.deepEqual(evaluation.trace.map((entry) => entry.modelId), ['domain-guard']);
});

test('registry rejects generated outcomes mislabeled as measured', () => {
  const measuredModel = {
    ...model('measured-output', 10),
    evaluate: () => ({ ...outcome('measured-output'), evidenceClass: 'measured' })
  };
  const registry = new TransformationModelRegistry([measuredModel]);
  assert.throws(() => registry.evaluate(context(), unknownFactory), /classified a generated outcome as measured/);
});

test('registry requires timing semantics on newly generated outcomes', () => {
  const untimedModel = {
    ...model('untimed-output', 10),
    evaluate: () => {
      const value = outcome('untimed-output');
      delete value.timingBasis;
      return value;
    }
  };
  const registry = new TransformationModelRegistry([untimedModel]);
  assert.throws(() => registry.evaluate(context(), unknownFactory), /omitted outcome timingBasis/);
});
