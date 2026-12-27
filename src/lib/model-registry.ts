import type {
  ExperimentOutcome,
  TransformationModel,
  TransformationModelContext,
  TransformationModelDescriptor,
  TransformationModelTraceEntry,
  TransformationRegistryEvaluation
} from '../domain/types.js';

type UnknownOutcomeFactory = (
  context: TransformationModelContext,
  trace: readonly TransformationModelTraceEntry[]
) => ExperimentOutcome;

interface RegisteredModel {
  model: TransformationModel;
  registrationIndex: number;
}

const MODEL_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MODEL_VERSION_PATTERN = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;

function validateModel(model: TransformationModel, knownIds: Set<string>): void {
  if (!MODEL_ID_PATTERN.test(model.id)) {
    throw new Error(`Transformation model ID must be kebab-case: ${model.id}`);
  }
  if (knownIds.has(model.id)) {
    throw new Error(`Duplicate transformation model ID: ${model.id}`);
  }
  if (!MODEL_VERSION_PATTERN.test(model.version)) {
    throw new Error(`Transformation model version must be semantic: ${model.id}@${model.version}`);
  }
  if (!Number.isFinite(model.priority) || !Number.isInteger(model.priority)) {
    throw new Error(`Transformation model priority must be a finite integer: ${model.id}`);
  }
  if (model.supportedEntityIds !== 'all' && model.supportedEntityIds.length === 0) {
    throw new Error(`Transformation model must support at least one entity or "all": ${model.id}`);
  }
  if (new Set(model.requiredInputs).size !== model.requiredInputs.length) {
    throw new Error(`Transformation model contains duplicate required inputs: ${model.id}`);
  }
  if (!model.title.trim() || !model.description.trim() || !model.applicabilitySummary.trim()) {
    throw new Error(`Transformation model metadata is incomplete: ${model.id}`);
  }
  if (model.limitations.length === 0 || model.limitations.some((limitation) => !limitation.trim())) {
    throw new Error(`Transformation model must declare at least one limitation: ${model.id}`);
  }
}

function supportsSubject(model: TransformationModel, subjectId: string): boolean {
  return model.supportedEntityIds === 'all' || model.supportedEntityIds.includes(subjectId);
}

function descriptorFor(model: TransformationModel): TransformationModelDescriptor {
  return Object.freeze({
    kind: model.kind,
    id: model.id,
    version: model.version,
    title: model.title,
    description: model.description,
    priority: model.priority,
    supportedEntityIds: model.supportedEntityIds === 'all'
      ? 'all'
      : Object.freeze([...model.supportedEntityIds]),
    requiredInputs: Object.freeze([...model.requiredInputs]),
    applicabilitySummary: model.applicabilitySummary,
    limitations: Object.freeze([...model.limitations])
  });
}

export class TransformationModelRegistry {
  readonly #registered: readonly RegisteredModel[];
  readonly #descriptors: readonly TransformationModelDescriptor[];

  constructor(models: readonly TransformationModel[]) {
    if (models.length === 0) {
      throw new Error('Transformation model registry cannot be empty.');
    }

    const knownIds = new Set<string>();
    const registered = models.map((model, registrationIndex) => {
      validateModel(model, knownIds);
      knownIds.add(model.id);
      return { model, registrationIndex };
    });

    registered.sort((left, right) =>
      right.model.priority - left.model.priority || left.registrationIndex - right.registrationIndex
    );

    this.#registered = Object.freeze(registered);
    this.#descriptors = Object.freeze(registered.map(({ model }) => descriptorFor(model)));
  }

  list(): readonly TransformationModelDescriptor[] {
    return this.#descriptors;
  }

  evaluate(
    context: TransformationModelContext,
    createUnknownOutcome: UnknownOutcomeFactory
  ): TransformationRegistryEvaluation {
    const trace: TransformationModelTraceEntry[] = [];

    for (const { model } of this.#registered) {
      if (!supportsSubject(model, context.subject.id)) {
        trace.push({
          modelId: model.id,
          modelVersion: model.version,
          kind: model.kind,
          priority: model.priority,
          status: 'ineligible',
          reason: `Subject ${context.subject.id} is outside the model's declared entity scope.`
        });
        continue;
      }

      const applicability = model.applicability(context);
      trace.push({
        modelId: model.id,
        modelVersion: model.version,
        kind: model.kind,
        priority: model.priority,
        status: applicability.status,
        reason: applicability.reason
      });

      if (applicability.status === 'blocked') {
        const frozenTrace = Object.freeze([...trace]);
        return {
          outcome: createUnknownOutcome(context, frozenTrace),
          selectedModelId: null,
          trace: frozenTrace
        };
      }

      if (applicability.status !== 'eligible') continue;
      if (model.kind === 'guard') {
        throw new Error(`Guard model cannot return eligible: ${model.id}`);
      }

      const outcome = model.evaluate(context);
      if (outcome.modelId !== model.id || outcome.modelVersion !== model.version) {
        throw new Error(
          `Transformation model ${model.id}@${model.version} returned mismatched outcome metadata ` +
          `${outcome.modelId}@${outcome.modelVersion}.`
        );
      }
      if (outcome.evidenceClass === 'measured') {
        throw new Error(
          `Transformation model ${model.id}@${model.version} classified a generated outcome as measured. ` +
          'Measured/reference evidence must remain in supporting evidence records.'
        );
      }
      if (outcome.timingBasis === undefined) {
        throw new Error(`Transformation model ${model.id}@${model.version} omitted outcome timingBasis.`);
      }

      const frozenTrace = Object.freeze([...trace]);
      return {
        outcome,
        selectedModelId: model.id,
        trace: frozenTrace
      };
    }

    const frozenTrace = Object.freeze([...trace]);
    return {
      outcome: createUnknownOutcome(context, frozenTrace),
      selectedModelId: null,
      trace: frozenTrace
    };
  }
}
