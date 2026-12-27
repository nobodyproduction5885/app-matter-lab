import type { OutcomeTransformationModel } from '../../domain/types.js';
import { MODEL_VERSION, SALT_ENTITY_IDS, applyCommonConditionWarnings, eligible, ineligible, outcomeBase } from './shared.js';

export const saltDissolutionModel: OutcomeTransformationModel = {
  kind: 'outcome',
  id: 'nacl-water-dissolution',
  version: MODEL_VERSION,
  title: 'Sodium chloride dissolution in water',
  description: 'Records liquid-water contact with sodium chloride but leaves dissolution extent unresolved because subject quantity, saturation, and solvent ratio are not modeled.',
  priority: 900,
  supportedEntityIds: SALT_ENTITY_IDS,
  requiredInputs: ['subject', 'temperatureK', 'additiveEntityId', 'additiveAmount', 'additiveUnit', 'normalizedDurationMinutes'],
  applicabilitySummary: 'NaCl or halite with a positive water additive from 273.15 K through below 373.15 K; dissolution extent remains unresolved.',
  limitations: ['Does not know subject quantity or calculate saturation, dissolved fraction, final concentration, activity, heat of solution, dissolution rate, or pressure effects.'],
  applicability(context) {
    const conditions = context.conditions;
    return conditions.additiveEntityId === 'compound-water' &&
      conditions.additiveAmount > 0 &&
      context.temperatureK >= 273.15 &&
      context.temperatureK < 373.15
      ? eligible('Water additive and temperature satisfy the bundled dissolution rule.')
      : ineligible('The required water additive and liquid-water temperature interval are not both present.');
  },
  evaluate(context) {
    const conditions = context.conditions;
    const outcome = outcomeBase(
      context,
      saltDissolutionModel.id,
      saltDissolutionModel.version,
      'unknown',
      'Sodium chloride dissolution extent is unresolved',
      'Liquid water is present, but the model lacks subject quantity and saturation data needed to establish complete dissolution.'
    );
    outcome.resultingEntityIds = [];
    outcome.changes = [
      'Liquid water contact is recorded.',
      'Some dissolution may occur, but the dissolved fraction is not calculated.'
    ];
    outcome.unchanged = [
      'No complete transformation to a homogeneous salt-water solution is asserted.',
      'Undissolved sodium chloride may remain because the subject quantity and saturation state are unknown.'
    ];
    outcome.steps.push(
      {
        label: 'Solvent introduced',
        detail: `${conditions.additiveAmount} ${conditions.additiveUnit} of water added.`,
        atMinute: context.durationMinutes * 0.18
      },
      {
        label: 'Dissolution possibility evaluated',
        detail: 'The rule recognizes liquid-water contact but does not know the salt-to-water ratio.',
        atMinute: context.durationMinutes * 0.62
      },
      {
        label: 'Extent left unresolved',
        detail: 'No saturation or complete-dissolution conclusion is generated.',
        atMinute: context.durationMinutes
      }
    );
    outcome.confidence = 'unknown';
    outcome.reversible = null;
    outcome.evidenceClass = 'rule-based';
    outcome.evidenceIds = ['ev-claim-nacl-dissolution-scope', 'ev-curated-transformation'];
    return applyCommonConditionWarnings(outcome, context);
  }
};

export const saltMeltModel: OutcomeTransformationModel = {
  kind: 'outcome',
  id: 'nacl-melt-reference',
  version: MODEL_VERSION,
  title: 'Sodium chloride melting reference',
  description: 'Indicates molten sodium chloride when a supported salt entity exceeds the bundled melting reference.',
  priority: 890,
  supportedEntityIds: SALT_ENTITY_IDS,
  requiredInputs: ['subject', 'temperatureK', 'pressureKPa', 'nearAtmosphericPressure', 'normalizedDurationMinutes'],
  applicabilitySummary: 'NaCl or halite at or above 1074 K near atmospheric pressure.',
  limitations: ['Does not calculate liquid transport, electrochemistry, decomposition, impurities, or pressure dependence.'],
  applicability(context) {
    return context.temperatureK >= 1074 && context.nearAtmosphericPressure
      ? eligible('Temperature is at or above the bundled NaCl melting reference near atmospheric pressure.')
      : ineligible('The NaCl melting threshold and pressure conditions are not both satisfied.');
  },
  evaluate(context) {
    const outcome = outcomeBase(
      context,
      saltMeltModel.id,
      saltMeltModel.version,
      'melting',
      'Sodium chloride melts',
      'The target temperature exceeds the bundled sodium-chloride melting reference.'
    );
    outcome.changes = [
      'The solid ionic lattice loses long-range order.',
      'A molten ionic phase is indicated.'
    ];
    outcome.unchanged = ['Nominal NaCl composition remains in the non-reactive model.'];
    outcome.steps.push(
      {
        label: 'Melting threshold crossed',
        detail: `${Math.round(context.temperatureK)} K is at or above 1074 K.`,
        atMinute: context.durationMinutes * 0.7
      },
      {
        label: 'Molten state indicated',
        detail: 'Transport and electrochemical behavior are not solved.',
        atMinute: context.durationMinutes
      }
    );
    outcome.confidence = 'high';
    outcome.reversible = true;
    outcome.evidenceClass = 'rule-based';
    outcome.evidenceIds = ['ev-claim-nacl-melt-threshold', 'ev-curated-transformation'];
    return applyCommonConditionWarnings(outcome, context);
  }
};
