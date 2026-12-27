import type { OutcomeTransformationModel } from '../../domain/types.js';
import { MODEL_VERSION, IRON_OXIDATION_ENTITY_IDS, applyCommonConditionWarnings, eligible, ineligible, outcomeBase } from './shared.js';

export const ironMeltModel: OutcomeTransformationModel = {
  kind: 'outcome',
  id: 'iron-melt-reference',
  version: MODEL_VERSION,
  title: 'Iron melting reference',
  description: 'Indicates liquid iron when pure iron exceeds the bundled atmospheric melting reference.',
  priority: 800,
  supportedEntityIds: ['element-fe'],
  requiredInputs: ['subject', 'temperatureK', 'pressureKPa', 'nearAtmosphericPressure', 'normalizedDurationMinutes'],
  applicabilitySummary: 'Elemental iron at or above 1811 K near atmospheric pressure.',
  limitations: ['Does not solve alloying, oxidation, latent heat, flow, solidification, impurities, or pressure dependence.'],
  applicability(context) {
    return context.temperatureK >= 1811 && context.nearAtmosphericPressure
      ? eligible('Temperature is at or above the bundled iron melting reference near atmospheric pressure.')
      : ineligible('The iron melting threshold and pressure conditions are not both satisfied.');
  },
  evaluate(context) {
    const outcome = outcomeBase(
      context,
      ironMeltModel.id,
      ironMeltModel.version,
      'melting',
      'Iron melts',
      'The target temperature exceeds the bundled melting-point reference for pure iron.'
    );
    outcome.changes = [
      'Body-centered cubic solid structure is no longer retained.',
      'Liquid iron is indicated.'
    ];
    outcome.unchanged = [
      'Elemental identity remains iron unless reactive inputs are considered.'
    ];
    outcome.steps.push(
      {
        label: 'Melting point crossed',
        detail: `${Math.round(context.temperatureK)} K is at or above 1811 K.`,
        atMinute: context.durationMinutes * 0.68
      },
      {
        label: 'Liquid state indicated',
        detail: 'No flow or solidification model is bundled.',
        atMinute: context.durationMinutes
      }
    );
    outcome.confidence = 'high';
    outcome.reversible = true;
    outcome.evidenceClass = 'rule-based';
    outcome.evidenceIds = ['ev-claim-iron-melt-threshold', 'ev-curated-transformation'];
    return applyCommonConditionWarnings(outcome, context);
  }
};

export const ironCurieModel: OutcomeTransformationModel = {
  kind: 'outcome',
  id: 'iron-curie-reference',
  version: MODEL_VERSION,
  title: 'Iron Curie-temperature reference',
  description: 'Indicates loss of long-range ferromagnetic order in solid iron above the bundled Curie temperature.',
  priority: 790,
  supportedEntityIds: ['element-fe'],
  requiredInputs: ['subject', 'temperatureK', 'normalizedDurationMinutes'],
  applicabilitySummary: 'Elemental iron from 1043 K through below 1811 K.',
  limitations: ['Does not calculate susceptibility, field-dependent magnetization, microstructure, alloying, or pressure effects.'],
  applicability(context) {
    return context.temperatureK >= 1043 && context.temperatureK < 1811
      ? eligible('Temperature lies between the bundled Curie and melting references.')
      : ineligible('Temperature is outside the bundled solid-iron Curie interval.');
  },
  evaluate(context) {
    const outcome = outcomeBase(
      context,
      ironCurieModel.id,
      ironCurieModel.version,
      'magnetic-response',
      'Ferromagnetic order is lost above the Curie temperature',
      'The target temperature exceeds the bundled Curie-temperature reference for iron while remaining below its melting point.'
    );
    outcome.changes = [
      'Long-range ferromagnetic ordering is not retained in the simplified model.',
      'Bulk magnetic response changes.'
    ];
    outcome.unchanged = [
      'The material remains elemental iron.',
      'The solid phase is retained by this rule.'
    ];
    outcome.steps.push(
      {
        label: 'Curie threshold crossed',
        detail: `${Math.round(context.temperatureK)} K is at or above 1043 K.`,
        atMinute: context.durationMinutes * 0.5
      },
      {
        label: 'Magnetic state updated',
        detail: 'Paramagnetic behavior is indicated above the transition.',
        atMinute: context.durationMinutes
      }
    );
    outcome.confidence = 'high';
    outcome.reversible = true;
    outcome.evidenceClass = 'rule-based';
    outcome.evidenceIds = ['ev-claim-iron-curie-threshold', 'ev-curated-transformation'];
    return applyCommonConditionWarnings(outcome, context);
  }
};

export const ironOxidationModel: OutcomeTransformationModel = {
  kind: 'outcome',
  id: 'iron-oxidation-moist-air',
  version: MODEL_VERSION,
  title: 'Iron surface oxidation in moist air',
  description: 'Indicates an iron-oxide-bearing surface when iron or steel receives sufficient warm, moist oxidizing exposure.',
  priority: 780,
  supportedEntityIds: IRON_OXIDATION_ENTITY_IDS,
  requiredInputs: ['subject', 'temperatureK', 'atmosphere', 'humidityPercent', 'durationMinutes', 'normalizedDurationMinutes'],
  applicabilitySummary: 'Iron or steel in air/oxygen, at least 20% humidity, at least 60 minutes, and 273–420 K.',
  limitations: ['Does not solve corrosion rate, electrochemistry, salinity, coatings, oxide assemblage, geometry, or mass transport.'],
  applicability(context) {
    const conditions = context.conditions;
    const oxidizingAtmosphere = conditions.atmosphere === 'air' || conditions.atmosphere === 'oxygen';
    return oxidizingAtmosphere &&
      conditions.humidityPercent >= 20 &&
      context.durationMinutes >= 60 &&
      context.temperatureK >= 273 &&
      context.temperatureK <= 420
      ? eligible('Atmosphere, humidity, duration, and temperature satisfy the bundled oxidation rule.')
      : ineligible('The moist oxidizing exposure requirements are not all satisfied.');
  },
  evaluate(context) {
    const conditions = context.conditions;
    const outcome = outcomeBase(
      context,
      ironOxidationModel.id,
      ironOxidationModel.version,
      'oxidation',
      'Oxidation is expected at the exposed surface',
      'Oxygen, moisture, and sufficient modeled exposure time satisfy the bundled qualitative oxidation rule.'
    );
    outcome.resultingEntityIds = ['mineral-hematite'];
    outcome.changes = [
      'An iron-oxide-bearing surface layer is expected.',
      'Surface color, roughness, and electrical behavior may change.',
      'Mass may increase as oxygen is incorporated into corrosion products.'
    ];
    outcome.unchanged = [
      'The bulk may remain predominantly metallic over the modeled interval.',
      'The exact rust assemblage is not reduced to a single mineral phase.'
    ];
    outcome.steps.push(
      {
        label: 'Moist oxidizing environment established',
        detail: `${conditions.atmosphere} with ${Math.round(conditions.humidityPercent)}% relative humidity.`,
        atMinute: context.durationMinutes * 0.08
      },
      {
        label: 'Surface oxidation indicated',
        detail: 'The rule marks formation of mixed iron-oxide corrosion products.',
        atMinute: context.durationMinutes * 0.6
      },
      {
        label: 'Representative oxide linked',
        detail: 'Hematite is linked as one possible component, not the full rust composition.',
        atMinute: context.durationMinutes
      }
    );
    outcome.confidence = context.subject.id === 'element-fe' ? 'moderate' : 'low';
    outcome.reversible = false;
    outcome.evidenceClass = 'rule-based';
    outcome.evidenceIds = ['ev-claim-iron-oxidation-scope', 'ev-curated-transformation', 'ev-mineral-reference'];
    outcome.limitations.push(
      'Corrosion rate, oxide identity, coating effects, salinity, and electrochemistry are not solved.'
    );
    return applyCommonConditionWarnings(outcome, context);
  }
};
