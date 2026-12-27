import type { GuardTransformationModel, OutcomeTransformationModel } from '../../domain/types.js';
import { MODEL_VERSION, WATER_ENTITY_IDS, applyCommonConditionWarnings, blocked, eligible, ineligible, outcomeBase } from './shared.js';

export const waterPressureDomainGuard: GuardTransformationModel = {
  kind: 'guard',
  id: 'water-pressure-domain-guard',
  version: MODEL_VERSION,
  title: 'Water pressure-domain guard',
  description: 'Prevents near-atmospheric water phase rules and generic fallbacks from asserting behavior at unsupported pressures.',
  priority: 1200,
  supportedEntityIds: WATER_ENTITY_IDS,
  requiredInputs: ['subject', 'pressureKPa', 'nearAtmosphericPressure'],
  applicabilitySummary: 'Blocks bundled water and ice evaluation outside the near-atmospheric pressure window.',
  limitations: ['The starter dataset does not contain a pressure-resolved water phase diagram.'],
  applicability(context) {
    return context.nearAtmosphericPressure
      ? ineligible('Pressure is inside the supported near-atmospheric range; outcome models may continue.')
      : blocked('Water and ice phase behavior is unsupported outside the bundled near-atmospheric range.');
  }
};

export const waterFreezeModel: OutcomeTransformationModel = {
  kind: 'outcome',
  id: 'water-freeze-atm',
  version: MODEL_VERSION,
  title: 'Water freezing near atmospheric pressure',
  description: 'Selects the bundled ice phase when liquid water is cooled below the reference threshold.',
  priority: 1100,
  supportedEntityIds: ['compound-water'],
  requiredInputs: ['subject', 'temperatureK', 'pressureKPa', 'nearAtmosphericPressure', 'normalizedDurationMinutes'],
  applicabilitySummary: 'Liquid water below 273.15 K at approximately atmospheric pressure.',
  limitations: ['Does not resolve supercooling, nucleation kinetics, salinity, confinement, or pressure-dependent ice polymorphs.'],
  applicability(context) {
    return context.temperatureK < 273.15 && context.nearAtmosphericPressure
      ? eligible('Temperature is below 273.15 K and pressure is near atmospheric.')
      : ineligible('The freezing temperature and pressure conditions are not both satisfied.');
  },
  evaluate(context) {
    const outcome = outcomeBase(
      context,
      waterFreezeModel.id,
      waterFreezeModel.version,
      'freezing',
      'Liquid water freezes',
      'At this modeled pressure, the target temperature lies below the bundled liquid–solid threshold.'
    );
    outcome.resultingEntityIds = ['phase-ice'];
    outcome.changes = [
      'Phase changes from liquid to solid.',
      'Molecular mobility decreases and a crystalline ice phase is selected.',
      'Representative density changes from about 0.997 to 0.917 g/cm³ near the phase boundary.'
    ];
    outcome.unchanged = [
      'Chemical formula remains H₂O.',
      'Elemental composition remains two hydrogen atoms per oxygen atom.'
    ];
    outcome.steps.push(
      {
        label: 'Cooling path applied',
        detail: `Temperature target ${Math.round(context.temperatureK)} K is below 273.15 K.`,
        atMinute: context.durationMinutes * 0.45
      },
      {
        label: 'Solid phase selected',
        detail: 'Ice Ih is returned as the modeled outcome near atmospheric pressure.',
        atMinute: context.durationMinutes
      }
    );
    outcome.confidence = 'high';
    outcome.reversible = true;
    outcome.evidenceClass = 'rule-based';
    outcome.evidenceIds = ['ev-claim-water-atm-phase-thresholds', 'ev-curated-transformation'];
    return applyCommonConditionWarnings(outcome, context);
  }
};

export const iceMeltModel: OutcomeTransformationModel = {
  kind: 'outcome',
  id: 'ice-melt-atm',
  version: MODEL_VERSION,
  title: 'Ice melting near atmospheric pressure',
  description: 'Selects liquid water when the bundled ice phase is heated above its reference melting threshold.',
  priority: 1090,
  supportedEntityIds: ['phase-ice'],
  requiredInputs: ['subject', 'temperatureK', 'pressureKPa', 'nearAtmosphericPressure', 'normalizedDurationMinutes'],
  applicabilitySummary: 'Ice above 273.15 K and below 373.15 K at approximately atmospheric pressure.',
  limitations: ['Does not model heating rate, latent heat, impurities, or alternative ice phases.'],
  applicability(context) {
    return context.temperatureK > 273.15 && context.temperatureK < 373.15 && context.nearAtmosphericPressure
      ? eligible('Temperature lies inside the bundled liquid-water interval at near-atmospheric pressure.')
      : ineligible('The melting interval and pressure conditions are not both satisfied.');
  },
  evaluate(context) {
    const outcome = outcomeBase(
      context,
      iceMeltModel.id,
      iceMeltModel.version,
      'melting',
      'Ice melts to liquid water',
      'At this modeled pressure, the target temperature lies above the bundled ice melting threshold.'
    );
    outcome.resultingEntityIds = ['compound-water'];
    outcome.changes = [
      'Phase changes from solid to liquid.',
      'Long-range crystalline order is lost.',
      'Molecular mobility increases.'
    ];
    outcome.unchanged = ['Chemical formula remains H₂O.'];
    outcome.steps.push(
      {
        label: 'Heating path applied',
        detail: `Temperature target ${Math.round(context.temperatureK)} K is above 273.15 K.`,
        atMinute: context.durationMinutes * 0.45
      },
      {
        label: 'Liquid phase selected',
        detail: 'Liquid water is returned as the modeled outcome.',
        atMinute: context.durationMinutes
      }
    );
    outcome.confidence = 'high';
    outcome.reversible = true;
    outcome.evidenceClass = 'rule-based';
    outcome.evidenceIds = ['ev-claim-water-atm-phase-thresholds', 'ev-curated-transformation'];
    return applyCommonConditionWarnings(outcome, context);
  }
};

export const waterVaporizeModel: OutcomeTransformationModel = {
  kind: 'outcome',
  id: 'water-vaporize-atm',
  version: MODEL_VERSION,
  title: 'Water vaporization near atmospheric pressure',
  description: 'Selects water vapor when water or ice reaches the bundled atmospheric boiling threshold.',
  priority: 1080,
  supportedEntityIds: WATER_ENTITY_IDS,
  requiredInputs: ['subject', 'temperatureK', 'pressureKPa', 'nearAtmosphericPressure', 'normalizedDurationMinutes'],
  applicabilitySummary: 'Water or ice at or above 373.15 K at approximately atmospheric pressure.',
  limitations: ['Does not solve evaporation rate, latent heat, vessel pressure, dissolved material, or steam quality.'],
  applicability(context) {
    return context.temperatureK >= 373.15 && context.nearAtmosphericPressure
      ? eligible('Temperature meets or exceeds 373.15 K at near-atmospheric pressure.')
      : ineligible('The vaporization threshold and pressure conditions are not both satisfied.');
  },
  evaluate(context) {
    const outcome = outcomeBase(
      context,
      waterVaporizeModel.id,
      waterVaporizeModel.version,
      'vaporization',
      'Water enters the vapor phase',
      'At approximately atmospheric pressure, the target temperature is at or above the bundled boiling threshold.'
    );
    outcome.resultingEntityIds = ['phase-water-vapor'];
    outcome.changes = [
      'Phase changes to gas.',
      'Density decreases sharply.',
      'Molecules become widely separated relative to liquid water.'
    ];
    outcome.unchanged = [
      'Individual water molecules retain the H₂O composition in this non-reactive model.'
    ];
    outcome.steps.push(
      {
        label: 'Boiling threshold crossed',
        detail: `${Math.round(context.temperatureK)} K exceeds the 373.15 K reference threshold.`,
        atMinute: context.durationMinutes * 0.55
      },
      {
        label: 'Gas phase selected',
        detail: 'Water vapor is returned as the primary phase outcome.',
        atMinute: context.durationMinutes
      }
    );
    outcome.confidence = 'high';
    outcome.reversible = true;
    outcome.evidenceClass = 'rule-based';
    outcome.evidenceIds = ['ev-claim-water-atm-phase-thresholds', 'ev-curated-transformation'];
    return applyCommonConditionWarnings(outcome, context);
  }
};

export const waterLiquidWindowModel: OutcomeTransformationModel = {
  kind: 'outcome',
  id: 'water-liquid-window',
  version: MODEL_VERSION,
  title: 'Water liquid reference interval',
  description: 'Retains liquid water when no additive is supplied and no bundled atmospheric phase boundary is crossed.',
  priority: 1070,
  supportedEntityIds: ['compound-water'],
  requiredInputs: ['subject', 'temperatureK', 'pressureKPa', 'nearAtmosphericPressure', 'additiveEntityId', 'normalizedDurationMinutes'],
  applicabilitySummary: 'Water from 273.15 K through below 373.15 K, near atmospheric pressure, without an additive.',
  limitations: ['Does not calculate continuous property variation, dissolved gases, purity effects, or reaction chemistry.'],
  applicability(context) {
    const conditions = context.conditions;
    return context.temperatureK >= 273.15 &&
      context.temperatureK < 373.15 &&
      context.nearAtmosphericPressure &&
      conditions.additiveEntityId === null
      ? eligible('Water remains inside the bundled liquid interval with no additive.')
      : ineligible('The liquid interval, pressure, and no-additive requirements are not all satisfied.');
  },
  evaluate(context) {
    const outcome = outcomeBase(
      context,
      waterLiquidWindowModel.id,
      waterLiquidWindowModel.version,
      'no-documented-change',
      'Liquid phase remains selected',
      'The target temperature remains inside the simplified liquid-water interval at approximately atmospheric pressure.'
    );
    outcome.changes = [
      'Temperature-dependent properties may change continuously, but no phase boundary is crossed by this rule.'
    ];
    outcome.unchanged = ['Modeled phase remains liquid.', 'Chemical identity remains water.'];
    outcome.steps.push({
      label: 'Stability interval checked',
      detail: 'No bundled phase threshold was crossed.',
      atMinute: context.durationMinutes
    });
    outcome.confidence = 'high';
    outcome.reversible = true;
    outcome.evidenceClass = 'rule-based';
    outcome.evidenceIds = ['ev-claim-water-atm-phase-thresholds', 'ev-curated-transformation'];
    return applyCommonConditionWarnings(outcome, context);
  }
};
