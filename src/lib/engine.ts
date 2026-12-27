import {
  entityById,
  evidenceById,
  matterEntities
} from '../data/matter.js';
import type {
  ComparisonRow,
  CompositionTreeNode,
  ConditionProfile,
  ExperimentOutcome,
  MatterEntity,
  ScaleLevel,
  SearchResult,
  TransformationModelContext,
  TransformationModelDescriptor,
  TransformationRegistryEvaluation
} from '../domain/types.js';
import { isNearAtmosphericPressure } from './units.js';
import {
  bundledTransformationRegistry,
  createUnknownOutcome
} from './transformation-models.js';

const SCALE_NAVIGATION_RELATIONS = new Set([
  'is-composed-of',
  'contains',
  'has-phase',
  'has-isotope',
  'has-structure',
  'is-allotrope-of',
  'is-polymorph-of',
  'is-phase-of',
  'derived-from'
]);

export interface ScaleNavigationPath {
  entity: MatterEntity;
  entityIds: string[];
}

export function defaultConditions(subject: MatterEntity): ConditionProfile {
  const preset = subject.defaultState;
  return {
    temperatureK: preset?.temperatureK ?? 298.15,
    pressureKPa: preset?.pressureKPa ?? 101.325,
    atmosphere: preset?.atmosphere ?? 'air',
    humidityPercent: preset?.atmosphere === 'water' ? 100 : 45,
    lightBand: 'none',
    lightIntensity: 0,
    durationMinutes: 60,
    additiveEntityId: null,
    additiveAmount: 0,
    additiveUnit: 'g',
    electricFieldKVPerM: 0,
    magneticFieldT: 0,
    mechanicalStressMPa: 0,
    notes: ''
  };
}

export function searchMatter(query: string, limit = 12): SearchResult[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];
  const tokens = normalized.split(/\s+/).filter(Boolean);

  const results: SearchResult[] = [];
  for (const entity of matterEntities) {
    const name = entity.name.toLowerCase();
    const symbol = entity.symbol?.toLowerCase() ?? '';
    const formula = entity.formula?.toLowerCase() ?? '';
    const haystack = [name, symbol, formula, ...entity.tags, ...entity.classification].join(' ').toLowerCase();
    let score = 0;
    const reasons: string[] = [];

    if (name === normalized) {
      score += 120;
      reasons.push('exact name');
    } else if (symbol === normalized || formula === normalized) {
      score += 115;
      reasons.push('exact symbol or formula');
    } else if (name.startsWith(normalized)) {
      score += 80;
      reasons.push('name prefix');
    } else if (name.includes(normalized)) {
      score += 55;
      reasons.push('name match');
    }

    for (const token of tokens) {
      if (haystack.includes(token)) score += 12;
    }
    if (entity.curated) score += 6;
    if (score > 0) results.push({ entity, score, reasons });
  }

  return results
    .sort((a, b) => b.score - a.score || a.entity.name.localeCompare(b.entity.name))
    .slice(0, limit);
}

export function getCompositionTree(entityId: string, maxDepth = 4): CompositionTreeNode | null {
  const root = entityById.get(entityId);
  if (!root) return null;

  const visit = (entity: MatterEntity, depth: number, path: Set<string>): CompositionTreeNode => {
    const cycle = path.has(entity.id);
    if (cycle || depth >= maxDepth) return { entity, children: [], cycle };
    const nextPath = new Set(path);
    nextPath.add(entity.id);
    const children: CompositionTreeNode[] = [];
    for (const edge of entity.components) {
      const child = entityById.get(edge.entityId);
      if (!child) continue;
      const childNode = visit(child, depth + 1, nextPath);
      childNode.edge = edge;
      children.push(childNode);
    }
    return { entity, children, cycle: false };
  };

  return visit(root, 0, new Set());
}

export function flattenComposition(tree: CompositionTreeNode | null, maxNodes = 12): CompositionTreeNode[] {
  if (!tree) return [];
  const result: CompositionTreeNode[] = [];
  const queue: CompositionTreeNode[] = [tree];
  while (queue.length > 0 && result.length < maxNodes) {
    const node = queue.shift();
    if (!node) break;
    result.push(node);
    queue.push(...node.children);
  }
  return result;
}

export function findLinkedScalePath(entityId: string, targetScale: ScaleLevel): ScaleNavigationPath | null {
  const root = entityById.get(entityId);
  if (!root) return null;

  const queue: Array<ScaleNavigationPath> = [{ entity: root, entityIds: [root.id] }];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || visited.has(current.entity.id)) continue;
    visited.add(current.entity.id);

    if (current.entity.scale === targetScale) return current;

    const nextIds = [
      ...current.entity.relations
        .filter((edge) => SCALE_NAVIGATION_RELATIONS.has(edge.type))
        .map((edge) => edge.targetId),
      ...current.entity.components.map((edge) => edge.entityId)
    ];

    for (const nextId of nextIds) {
      if (visited.has(nextId)) continue;
      const nextEntity = entityById.get(nextId);
      if (!nextEntity) continue;
      queue.push({ entity: nextEntity, entityIds: [...current.entityIds, nextId] });
    }
  }

  return null;
}

export function relatedEntities(entity: MatterEntity): MatterEntity[] {
  const ids = new Set<string>();
  for (const component of entity.components) ids.add(component.entityId);
  for (const relation of entity.relations) ids.add(relation.targetId);
  for (const candidate of matterEntities) {
    if (candidate.components.some((component) => component.entityId === entity.id)) ids.add(candidate.id);
    if (candidate.relations.some((relation) => relation.targetId === entity.id)) ids.add(candidate.id);
  }
  ids.delete(entity.id);
  return [...ids].map((id) => entityById.get(id)).filter((item): item is MatterEntity => item !== undefined).slice(0, 10);
}

function createTransformationContext(
  subject: MatterEntity,
  conditions: ConditionProfile
): TransformationModelContext {
  const frozenConditions = Object.freeze({ ...conditions });
  return {
    subject,
    conditions: frozenConditions,
    nearAtmosphericPressure: isNearAtmosphericPressure(frozenConditions.pressureKPa),
    durationMinutes: Math.max(0, frozenConditions.durationMinutes),
    temperatureK: frozenConditions.temperatureK
  };
}

export function listTransformationModels(): readonly TransformationModelDescriptor[] {
  return bundledTransformationRegistry.list();
}

export function evaluateExperimentWithTrace(
  subjectId: string,
  conditions: ConditionProfile
): TransformationRegistryEvaluation {
  const subject = entityById.get(subjectId);
  if (!subject) throw new Error(`Unknown matter entity: ${subjectId}`);
  return bundledTransformationRegistry.evaluate(
    createTransformationContext(subject, conditions),
    createUnknownOutcome
  );
}

export function evaluateExperiment(
  subjectId: string,
  conditions: ConditionProfile
): ExperimentOutcome {
  return evaluateExperimentWithTrace(subjectId, conditions).outcome;
}

export function compareEntities(left: MatterEntity, right: MatterEntity): ComparisonRow[] {
  const leftByKey = new Map(left.properties.map((property) => [property.key, property]));
  const rightByKey = new Map(right.properties.map((property) => [property.key, property]));
  const keys = new Set([...leftByKey.keys(), ...rightByKey.keys()]);
  const rows: ComparisonRow[] = [];

  for (const key of keys) {
    const leftProperty = leftByKey.get(key) ?? null;
    const rightProperty = rightByKey.get(key) ?? null;
    const label = leftProperty?.label ?? rightProperty?.label ?? key;
    const bothNumeric = typeof leftProperty?.value === 'number' && typeof rightProperty?.value === 'number';
    const unitsMatch = leftProperty?.unit === rightProperty?.unit;
    const comparable = bothNumeric && unitsMatch;
    let warning: string | undefined;
    if (leftProperty && rightProperty && leftProperty.conditions !== rightProperty.conditions) {
      warning = 'Conditions differ; compare cautiously.';
    } else if (leftProperty && rightProperty && !unitsMatch) {
      warning = 'Units differ.';
    }
    const row: ComparisonRow = { key, label, left: leftProperty, right: rightProperty, comparable };
    if (warning !== undefined) row.warning = warning;
    rows.push(row);
  }

  return rows.sort((a, b) => {
    const aPrimary = a.left?.significance === 'primary' || a.right?.significance === 'primary' ? 0 : 1;
    const bPrimary = b.left?.significance === 'primary' || b.right?.significance === 'primary' ? 0 : 1;
    return aPrimary - bPrimary || a.label.localeCompare(b.label);
  });
}

export function evidenceCoverage(entity: MatterEntity): { total: number; complete: number; percentage: number } {
  const total = entity.properties.length + entity.evidenceIds.length;
  const completeProperties = entity.properties.filter((property) => evidenceById.has(property.evidenceId)).length;
  const completeEvidence = entity.evidenceIds.filter((id) => evidenceById.has(id)).length;
  const complete = completeProperties + completeEvidence;
  return { total, complete, percentage: total === 0 ? 0 : Math.round((complete / total) * 100) };
}
