import type { OutcomeTransformationModel } from '../../domain/types.js';
import { MODEL_VERSION, SILICA_ENTITY_IDS, applyCommonConditionWarnings, eligible, ineligible, outcomeBase } from './shared.js';

export const silicaMeltModel: OutcomeTransformationModel = {
  kind: 'outcome',
  id: 'silica-melt-reference',
  version: MODEL_VERSION,
  title: 'Silica melting reference',
  description: 'Indicates a silica melt when a supported crystalline or glassy silica entity exceeds the bundled threshold.',
  priority: 1000,
  supportedEntityIds: SILICA_ENTITY_IDS,
  requiredInputs: ['subject', 'temperatureK', 'pressureKPa', 'nearAtmosphericPressure', 'normalizedDurationMinutes'],
  applicabilitySummary: 'Supported silica materials at or above 1986 K near atmospheric pressure.',
  limitations: ['Does not solve viscosity, volatilization, impurities, pressure dependence, or the cooling path back to glass or crystal.'],
  applicability(context) {
    return context.temperatureK >= 1986 && context.nearAtmosphericPressure
      ? eligible('Temperature is at or above the rounded silica melting reference near atmospheric pressure.')
      : ineligible('The silica melting threshold and pressure conditions are not both satisfied.');
  },
  evaluate(context) {
    const outcome = outcomeBase(
      context,
      silicaMeltModel.id,
      silicaMeltModel.version,
      'melting',
      'Silica melting regime reached',
      'The target temperature exceeds the rounded bundled melting reference for silica materials.'
    );
    outcome.resultingEntityIds = [];
    outcome.changes = [
      'Solid structure is no longer retained by the simplified model.',
      'Long-range order is removed.',
      'A silica melt state is indicated but not yet represented as a standalone entity.'
    ];
    outcome.unchanged = [
      'Nominal SiO₂ composition remains unless additional reactive inputs are introduced.'
    ];
    outcome.steps.push(
      {
        label: 'High-temperature threshold crossed',
        detail: `${Math.round(context.temperatureK)} K is above the 1986 K rounded reference.`,
        atMinute: context.durationMinutes * 0.7
      },
      {
        label: 'Melt state indicated',
        detail: 'No viscosity or cooling-path solver is bundled.',
        atMinute: context.durationMinutes
      }
    );
    outcome.confidence = 'moderate';
    outcome.reversible = true;
    outcome.evidenceClass = 'rule-based';
    outcome.evidenceIds = ['ev-claim-silica-transitions', 'ev-curated-transformation'];
    return applyCommonConditionWarnings(outcome, context);
  }
};

export const quartzAlphaBetaModel: OutcomeTransformationModel = {
  kind: 'outcome',
  id: 'quartz-alpha-beta',
  version: MODEL_VERSION,
  title: 'Quartz α-to-β transition',
  description: 'Selects β-quartz when α-quartz crosses the bundled transition threshold below the silica melting regime.',
  priority: 990,
  supportedEntityIds: ['mineral-quartz'],
  requiredInputs: ['subject', 'temperatureK', 'pressureKPa', 'nearAtmosphericPressure', 'normalizedDurationMinutes'],
  applicabilitySummary: 'α-quartz from 846 K through below 1986 K near atmospheric pressure.',
  limitations: ['Does not resolve kinetic lag, grain strain, impurity effects, pressure dependence, or other silica polymorphs.'],
  applicability(context) {
    return context.temperatureK >= 846 && context.temperatureK < 1986 && context.nearAtmosphericPressure
      ? eligible('Temperature lies inside the bundled β-quartz stability interval near atmospheric pressure.')
      : ineligible('The α-to-β transition interval and pressure conditions are not both satisfied.');
  },
  evaluate(context) {
    const outcome = outcomeBase(
      context,
      quartzAlphaBetaModel.id,
      quartzAlphaBetaModel.version,
      'phase-transition',
      'α-quartz transitions to β-quartz',
      'The target temperature crosses the rounded α→β quartz transition threshold near atmospheric pressure.'
    );
    outcome.resultingEntityIds = ['phase-beta-quartz'];
    outcome.changes = [
      'Crystal symmetry changes from the modeled α phase to the β phase.',
      'Thermal expansion behavior changes across the transition.'
    ];
    outcome.unchanged = [
      'Chemical formula remains SiO₂.',
      'The material remains crystalline silica in this rule.'
    ];
    outcome.steps.push(
      {
        label: 'Transition threshold crossed',
        detail: `${Math.round(context.temperatureK)} K is at or above approximately 846 K.`,
        atMinute: context.durationMinutes * 0.58
      },
      {
        label: 'β phase selected',
        detail: 'High-temperature quartz phase returned.',
        atMinute: context.durationMinutes
      }
    );
    outcome.confidence = 'high';
    outcome.reversible = true;
    outcome.evidenceClass = 'rule-based';
    outcome.evidenceIds = ['ev-claim-silica-transitions', 'ev-curated-transformation'];
    return applyCommonConditionWarnings(outcome, context);
  }
};

export const quartzBetaAlphaModel: OutcomeTransformationModel = {
  kind: 'outcome',
  id: 'quartz-beta-alpha',
  version: MODEL_VERSION,
  title: 'Quartz β-to-α transition',
  description: 'Returns the lower-temperature α-quartz phase when β-quartz is cooled below the bundled transition threshold.',
  priority: 980,
  supportedEntityIds: ['phase-beta-quartz'],
  requiredInputs: ['subject', 'temperatureK', 'pressureKPa', 'nearAtmosphericPressure', 'normalizedDurationMinutes'],
  applicabilitySummary: 'β-quartz below 846 K near atmospheric pressure.',
  limitations: ['Does not model hysteresis, cooling rate, defects, pressure dependence, or reconstructive silica transformations.'],
  applicability(context) {
    return context.temperatureK < 846 && context.nearAtmosphericPressure
      ? eligible('Temperature is below the bundled β-to-α transition threshold near atmospheric pressure.')
      : ineligible('The β-to-α temperature and pressure conditions are not both satisfied.');
  },
  evaluate(context) {
    const outcome = outcomeBase(
      context,
      quartzBetaAlphaModel.id,
      quartzBetaAlphaModel.version,
      'phase-transition',
      'β-quartz reverts to α-quartz',
      'The target temperature lies below the bundled β→α transition threshold near atmospheric pressure.'
    );
    outcome.resultingEntityIds = ['mineral-quartz'];
    outcome.changes = ['The lower-temperature α-quartz symmetry is selected.'];
    outcome.unchanged = ['Chemical formula remains SiO₂.'];
    outcome.steps.push(
      {
        label: 'Cooling threshold crossed',
        detail: `Target temperature ${Math.round(context.temperatureK)} K is below approximately 846 K.`,
        atMinute: context.durationMinutes * 0.6
      },
      {
        label: 'α phase selected',
        detail: 'Quartz returned as the lower-temperature phase.',
        atMinute: context.durationMinutes
      }
    );
    outcome.confidence = 'high';
    outcome.reversible = true;
    outcome.evidenceClass = 'rule-based';
    outcome.evidenceIds = ['ev-claim-silica-transitions', 'ev-curated-transformation'];
    return applyCommonConditionWarnings(outcome, context);
  }
};
