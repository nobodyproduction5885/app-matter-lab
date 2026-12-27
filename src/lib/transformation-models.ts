import type { TransformationModel } from '../domain/types.js';
import { TransformationModelRegistry } from './model-registry.js';
import { waterPressureDomainGuard, waterFreezeModel, iceMeltModel, waterVaporizeModel, waterLiquidWindowModel } from './transformation-models/water.js';
import { silicaMeltModel, quartzAlphaBetaModel, quartzBetaAlphaModel } from './transformation-models/silica.js';
import { saltDissolutionModel, saltMeltModel } from './transformation-models/salt.js';
import { ironMeltModel, ironCurieModel, ironOxidationModel } from './transformation-models/iron.js';
import { carbonOxidationModel, genericOpticalExposureModel } from './transformation-models/carbon-optical.js';
export { createUnknownOutcome } from './transformation-models/shared.js';
import { createUnknownOutcome } from './transformation-models/shared.js';

export const bundledTransformationModels: readonly TransformationModel[] = Object.freeze([
  waterPressureDomainGuard,
  waterFreezeModel,
  iceMeltModel,
  waterVaporizeModel,
  waterLiquidWindowModel,
  silicaMeltModel,
  quartzAlphaBetaModel,
  quartzBetaAlphaModel,
  saltDissolutionModel,
  saltMeltModel,
  ironMeltModel,
  ironCurieModel,
  ironOxidationModel,
  carbonOxidationModel,
  genericOpticalExposureModel
]);

export const bundledTransformationRegistry = new TransformationModelRegistry(bundledTransformationModels);
