import type { EvidenceClass, EntityKind, PropertyObservation, ScaleLevel } from '../domain/types.js';

export function escapeHtml(value: unknown): string {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function titleCase(value: string): string {
  return value
    .replaceAll('-', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function entityKindLabel(kind: EntityKind): string {
  const labels: Record<EntityKind, string> = {
    'elementary-particle': 'Elementary particle',
    'composite-particle': 'Composite particle',
    isotope: 'Isotope',
    element: 'Element',
    ion: 'Ion',
    molecule: 'Molecule',
    compound: 'Compound',
    mineral: 'Mineral',
    phase: 'Phase',
    allotrope: 'Allotrope',
    mixture: 'Mixture',
    alloy: 'Alloy',
    glass: 'Glass',
    rock: 'Rock',
    material: 'Material',
    specimen: 'Specimen',
    hypothetical: 'Hypothetical material'
  };
  return labels[kind];
}

export function scaleLabel(scale: ScaleLevel): string {
  const labels: Record<ScaleLevel, string> = {
    macroscopic: 'Macroscopic',
    material: 'Material system',
    crystal: 'Crystal / phase',
    molecular: 'Molecular',
    atomic: 'Atomic',
    nuclear: 'Nuclear',
    subatomic: 'Subatomic'
  };
  return labels[scale];
}

export function evidenceLabel(value: EvidenceClass): string {
  const labels: Record<EvidenceClass, string> = {
    measured: 'Measured / reference',
    computed: 'Computed',
    interpolated: 'Interpolated',
    'rule-based': 'Rule-based',
    hypothesis: 'AI hypothesis',
    unknown: 'Unknown'
  };
  return labels[value];
}

export function propertyDisplay(property: PropertyObservation | null): string {
  if (property === null) return '—';
  if (property.displayValue !== undefined) return property.displayValue;
  const base = typeof property.value === 'number'
    ? Number.isInteger(property.value) ? property.value.toString() : property.value.toLocaleString(undefined, { maximumFractionDigits: 4 })
    : property.value;
  return property.unit ? `${base} ${property.unit}` : String(base);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(date);
}

export function compactNumber(value: number): string {
  return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}
