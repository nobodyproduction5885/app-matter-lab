import type { OutcomeTransformationModel } from '../../domain/types.js';
import { CARBON_ALLOTROPE_IDS, MODEL_VERSION, applyCommonConditionWarnings, eligible, ineligible, outcomeBase } from './shared.js';

export const carbonOxidationModel: OutcomeTransformationModel = {
  kind: 'outcome',
  id: 'carbon-oxidation-hot-oxygen',
  version: MODEL_VERSION,
  title: 'Carbon oxidation in hot oxygen',
  description: 'Indicates surface consumption of diamond or graphite under the bundled hot oxygen rule.',
  priority: 700,
  supportedEntityIds: CARBON_ALLOTROPE_IDS,
  requiredInputs: ['subject', 'temperatureK', 'atmosphere', 'normalizedDurationMinutes'],
  applicabilitySummary: 'Diamond or graphite in oxygen at or above 900 K.',
  limitations: ['Does not calculate kinetics, heat release, gas composition, transport, ignition, geometry, or safety limits.'],
  applicability(context) {
    return context.conditions.atmosphere === 'oxygen' && context.temperatureK >= 900
      ? eligible('Oxygen atmosphere and temperature satisfy the bundled carbon oxidation rule.')
      : ineligible('The hot oxygen requirements are not both satisfied.');
  },
  evaluate(context) {
    const outcome = outcomeBase(
      context,
      carbonOxidationModel.id,
      carbonOxidationModel.version,
      'chemical-reaction',
      'Carbon oxidation is expected',
      'High temperature in an oxygen atmosphere satisfies a qualitative carbon-oxidation rule.'
    );
    outcome.changes = [
      'Solid carbon is consumed at exposed surfaces.',
      'Gaseous carbon oxides are expected as products.',
      'Mass and structure decrease as reaction proceeds.'
    ];
    outcome.unchanged = [];
    outcome.steps.push(
      {
        label: 'Oxidizing atmosphere established',
        detail: 'Oxygen selected as the chamber atmosphere.',
        atMinute: context.durationMinutes * 0.05
      },
      {
        label: 'Reaction regime reached',
        detail: `${Math.round(context.temperatureK)} K exceeds the bundled qualitative activation threshold.`,
        atMinute: context.durationMinutes * 0.42
      },
      {
        label: 'Carbon oxidation indicated',
        detail: 'Reaction rate and product ratio are not calculated.',
        atMinute: context.durationMinutes
      }
    );
    outcome.confidence = 'moderate';
    outcome.reversible = false;
    outcome.evidenceClass = 'rule-based';
    outcome.evidenceIds = ['ev-claim-carbon-oxidation-scope', 'ev-curated-transformation'];
    outcome.limitations.push(
      'No kinetic rate, heat release, gas concentration, or combustion safety calculation is performed.'
    );
    return applyCommonConditionWarnings(outcome, context);
  }
};

export const genericOpticalExposureModel: OutcomeTransformationModel = {
  kind: 'outcome',
  id: 'generic-optical-exposure',
  version: MODEL_VERSION,
  title: 'Generic optical exposure record',
  description: 'Records a bounded optical interaction without asserting a wavelength-resolved photochemical or bulk transformation.',
  priority: 100,
  supportedEntityIds: 'all',
  requiredInputs: ['subject', 'temperatureK', 'lightBand', 'lightIntensity', 'additiveEntityId', 'normalizedDurationMinutes'],
  applicabilitySummary: 'Any subject below 500 K with nonzero configured light exposure and no additive.',
  limitations: ['Does not resolve spectra, absorption depth, dose, emission, heating, electronic structure, or photochemistry.'],
  applicability(context) {
    const conditions = context.conditions;
    return conditions.lightBand !== 'none' &&
      conditions.lightIntensity > 0 &&
      conditions.additiveEntityId === null &&
      context.temperatureK < 500
      ? eligible('A nonzero light exposure is present without an additive and below the generic temperature ceiling.')
      : ineligible('The generic light exposure requirements are not all satisfied.');
  },
  evaluate(context) {
    const conditions = context.conditions;
    const outcome = outcomeBase(
      context,
      genericOpticalExposureModel.id,
      genericOpticalExposureModel.version,
      'reversible-property-change',
      'Optical interaction recorded without a modeled bulk transformation',
      'Light exposure is present, but the starter dataset has no eligible wavelength-resolved photochemical transformation for this material.'
    );
    outcome.changes = [
      'Absorption, reflection, transmission, or emission may occur according to wavelength and material structure.'
    ];
    outcome.unchanged = [
      'No permanent bulk transformation is asserted.',
      'Chemical composition is unchanged by this result.'
    ];
    outcome.steps.push(
      {
        label: 'Radiation profile applied',
        detail: `${conditions.lightBand} band at ${conditions.lightIntensity}% relative intensity.`,
        atMinute: context.durationMinutes * 0.05
      },
      {
        label: 'Spectral model unavailable',
        detail: 'The app records exposure but does not invent a wavelength-resolved response.',
        atMinute: context.durationMinutes
      }
    );
    outcome.confidence = 'low';
    outcome.reversible = true;
    outcome.evidenceClass = 'rule-based';
    outcome.evidenceIds = ['ev-claim-optical-exposure-scope', 'ev-curated-transformation', 'ev-unknown'];
    return applyCommonConditionWarnings(outcome, context);
  }
};
