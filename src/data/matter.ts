import type {
  AtomSite,
  BondSite,
  EvidenceRecord,
  MatterEntity,
  PropertyCategory,
  PropertyObservation,
  SourceRecord,
  StructureModel
} from '../domain/types.js';
import { periodicElements, type PeriodicElement } from './periodic.js';

export const DATASET_VERSION = 'golden-matter-0.2.0';
export const DATASET_DATE = '2026-09-20';

export const sourceRegistry: SourceRecord[] = [
  {
    id: 'src-iupac',
    name: 'Periodic Table of the Elements',
    organization: 'International Union of Pure and Applied Chemistry',
    url: 'https://iupac.org/what-we-do/periodic-table-of-elements/',
    description: 'Canonical element names, symbols, atomic numbers, and standard atomic-weight references.',
    domains: ['elements', 'atomic weights', 'nomenclature'],
    versionLabel: 'Reference target; bundled curated snapshot',
    licenseNote: 'Follow the source terms before redistributing bulk source data.',
    importedAt: DATASET_DATE
  },
  {
    id: 'src-nist',
    name: 'NIST Chemistry WebBook',
    organization: 'National Institute of Standards and Technology',
    url: 'https://webbook.nist.gov/chemistry/',
    description: 'Thermochemical, phase-change, ion energetics, and spectral reference data.',
    domains: ['thermodynamics', 'phase change', 'spectra', 'chemistry'],
    versionLabel: 'Reference target; bundled educational values',
    licenseNote: 'Source-specific attribution and usage terms apply.',
    importedAt: DATASET_DATE
  },
  {
    id: 'src-rruff',
    name: 'RRUFF Project and IMA Mineral Data',
    organization: 'RRUFF Project',
    url: 'https://rruff.info/ima/',
    description: 'Mineral identities, chemistry, spectroscopy, diffraction, and specimen records.',
    domains: ['minerals', 'spectra', 'diffraction'],
    versionLabel: 'Reference target; no bulk data redistributed',
    licenseNote: 'Check record and database terms before redistribution.',
    importedAt: DATASET_DATE
  },
  {
    id: 'src-cod',
    name: 'Crystallography Open Database',
    organization: 'Crystallography Open Database',
    url: 'https://www.crystallography.net/cod/',
    description: 'Open-access crystal structure records used as a future structure-ingestion target.',
    domains: ['crystallography', 'structures'],
    versionLabel: 'Reference target',
    licenseNote: 'COD declares its database content under CC0; verify each connected asset.',
    importedAt: DATASET_DATE
  },
  {
    id: 'src-materials-project',
    name: 'Materials Project',
    organization: 'Materials Project',
    url: 'https://materialsproject.org/',
    description: 'Computed structures and materials properties for future solver and dataset adapters.',
    domains: ['computed materials', 'crystals', 'electronic structure'],
    versionLabel: 'Reference target; no API snapshot bundled',
    licenseNote: 'API and redistribution terms apply.',
    importedAt: DATASET_DATE
  },
  {
    id: 'src-cern',
    name: 'The Standard Model',
    organization: 'CERN',
    url: 'https://home.cern/science/physics/standard-model',
    description: 'Educational relationships among quarks, leptons, composite particles, and forces.',
    domains: ['particle physics', 'subatomic'],
    versionLabel: 'Educational reference target',
    licenseNote: 'Link and attribution retained; no bulk CERN content bundled.',
    importedAt: DATASET_DATE
  },
  {
    id: 'src-curated',
    name: 'Matter Lab Golden Dataset',
    organization: 'Matter Lab',
    url: './docs/SCIENTIFIC-INTEGRITY.md',
    description: 'Small, reviewed demonstration dataset assembled to validate the product architecture.',
    domains: ['application rules', 'demonstration data'],
    versionLabel: DATASET_VERSION,
    licenseNote: 'Application-authored records are covered by the repository license.',
    importedAt: DATASET_DATE
  }
];

export const evidenceRegistry: EvidenceRecord[] = [
  {
    id: 'ev-periodic-identity',
    classification: 'measured',
    title: 'Canonical element identity',
    summary: 'Element name, symbol, atomic number, period, and group are treated as reference data.',
    sourceIds: ['src-iupac'],
    method: 'Curated reference transcription',
    applicability: 'Element identity and periodic placement',
    uncertainty: 'No material uncertainty for identity fields; detailed atomic weights may vary by isotopic composition.',
    reviewed: true
  },
  {
    id: 'ev-phase-reference',
    classification: 'measured',
    title: 'Reference phase-change value',
    summary: 'Representative phase-change values are included for educational condition matching.',
    sourceIds: ['src-nist', 'src-curated'],
    method: 'Curated literature reference value',
    applicability: 'Pure substance near the stated pressure unless otherwise noted',
    uncertainty: 'Rounded values; impurities, pressure, morphology, and measurement method can shift behavior.',
    reviewed: true
  },
  {
    id: 'ev-mineral-reference',
    classification: 'measured',
    title: 'Mineral reference properties',
    summary: 'Formula, crystal system, density, and hardness are representative mineral reference values.',
    sourceIds: ['src-rruff', 'src-cod', 'src-curated'],
    method: 'Curated mineralogical reference values',
    applicability: 'Representative pure or near-pure specimen',
    uncertainty: 'Natural specimens vary with inclusions, defects, and composition.',
    reviewed: true
  },
  {
    id: 'ev-structure-schematic',
    classification: 'rule-based',
    title: 'Schematic structural model',
    summary: 'The visual model preserves core topology or coordination but is not a measurement-grade structure file.',
    sourceIds: ['src-cod', 'src-curated'],
    method: 'Application-authored educational geometry',
    applicability: 'Visual explanation only',
    uncertainty: 'Coordinates and scale are illustrative unless a future source adapter marks them as measured or computed.',
    reviewed: true
  },
  {
    id: 'ev-particle-reference',
    classification: 'measured',
    title: 'Standard Model relationship',
    summary: 'Particle identities and constituent relationships follow established Standard Model descriptions.',
    sourceIds: ['src-cern'],
    method: 'Curated educational reference',
    applicability: 'Conceptual particle hierarchy',
    uncertainty: 'Visual size and orbital placement are schematic and not literal.',
    reviewed: true
  },
  {
    id: 'ev-curated-transformation',
    classification: 'rule-based',
    title: 'Curated transformation rule',
    summary: 'A transparent deterministic rule maps a narrow set of known inputs and conditions to an educational outcome.',
    sourceIds: ['src-nist', 'src-rruff', 'src-curated'],
    method: 'Explicit threshold and condition matching',
    applicability: 'Only the condition range and material state stated by the rule',
    uncertainty: 'Does not replace kinetic, thermodynamic, microstructural, or engineering simulation.',
    reviewed: true
  },
  {
    id: 'ev-claim-water-atm-phase-thresholds',
    classification: 'measured',
    title: 'Water phase thresholds near atmospheric pressure',
    summary: 'The bundled water rules use 273.15 K for the liquid-solid threshold and 373.15 K for the liquid-vapor threshold near atmospheric pressure.',
    sourceIds: ['src-nist', 'src-curated'],
    method: 'Claim-scoped rounded reference transcription used as model input',
    applicability: 'Pure H₂O near atmospheric pressure; supports threshold comparison only, not transition timing or kinetics.',
    uncertainty: 'Does not resolve supercooling, nucleation, pressure dependence, dissolved material, vessel behavior, or heat transfer.',
    reviewed: true
  },
  {
    id: 'ev-claim-silica-transitions',
    classification: 'measured',
    title: 'Bundled quartz and silica transition thresholds',
    summary: 'The golden dataset uses approximately 846 K for the α↔β quartz transition and 1986 K for the simplified silica melting regime.',
    sourceIds: ['src-curated'],
    method: 'Claim-scoped curated threshold reference',
    applicability: 'Bundled quartz and silica rules near atmospheric pressure; not a complete silica phase diagram.',
    uncertainty: 'Rounded educational thresholds omit impurities, defects, pressure dependence, hysteresis, and kinetic lag.',
    reviewed: true
  },
  {
    id: 'ev-claim-nacl-dissolution-scope',
    classification: 'rule-based',
    title: 'Sodium chloride water-contact applicability bound',
    summary: 'Liquid-water contact is sufficient to consider dissolution qualitatively, but the bundled inputs cannot establish dissolved fraction or complete dissolution.',
    sourceIds: ['src-curated'],
    method: 'Explicit insufficiency rule requiring subject quantity and saturation data before a complete-solution conclusion',
    applicability: 'NaCl or halite with positive liquid-water additive inside the bundled temperature interval.',
    uncertainty: 'Subject quantity, solvent ratio, saturation, activity, kinetics, and final concentration are not modeled.',
    reviewed: true
  },
  {
    id: 'ev-claim-nacl-melt-threshold',
    classification: 'measured',
    title: 'Sodium chloride melting threshold',
    summary: 'The bundled NaCl melting rule uses a rounded 1074 K threshold near atmospheric pressure.',
    sourceIds: ['src-nist', 'src-curated'],
    method: 'Claim-scoped rounded reference transcription used as model input',
    applicability: 'Nominally pure sodium chloride near atmospheric pressure.',
    uncertainty: 'Does not resolve impurities, decomposition, pressure dependence, heat transfer, or melting kinetics.',
    reviewed: true
  },
  {
    id: 'ev-claim-iron-melt-threshold',
    classification: 'measured',
    title: 'Iron melting threshold',
    summary: 'The bundled elemental-iron melting rule uses a rounded 1811 K threshold near atmospheric pressure.',
    sourceIds: ['src-nist', 'src-curated'],
    method: 'Claim-scoped rounded reference transcription used as model input',
    applicability: 'Elemental iron near atmospheric pressure.',
    uncertainty: 'Does not resolve alloying, impurities, pressure dependence, heat transfer, or melting kinetics.',
    reviewed: true
  },
  {
    id: 'ev-claim-iron-curie-threshold',
    classification: 'measured',
    title: 'Iron Curie-temperature threshold',
    summary: 'The bundled magnetic rule uses 1043 K as its curated Curie-temperature threshold for elemental iron.',
    sourceIds: ['src-curated'],
    method: 'Claim-scoped curated reference threshold used as model input',
    applicability: 'Elemental solid iron in the bundled qualitative magnetic rule.',
    uncertainty: 'Does not resolve alloying, microstructure, field dependence, pressure dependence, or transition kinetics.',
    reviewed: true
  },
  {
    id: 'ev-claim-iron-oxidation-scope',
    classification: 'rule-based',
    title: 'Qualitative iron oxidation applicability',
    summary: 'The bundled rule treats warm, moist oxidizing exposure as sufficient to indicate possible surface oxidation without calculating rate or rust composition.',
    sourceIds: ['src-curated'],
    method: 'Application-authored qualitative applicability rule',
    applicability: 'Iron or steel inside the rule declared atmosphere, humidity, duration, and temperature bounds.',
    uncertainty: 'Corrosion rate, electrochemistry, geometry, coatings, salinity, and oxide assemblage are unresolved.',
    reviewed: true
  },
  {
    id: 'ev-claim-carbon-oxidation-scope',
    classification: 'rule-based',
    title: 'Qualitative carbon oxidation applicability',
    summary: 'The bundled rule treats hot oxygen exposure as sufficient to indicate carbon oxidation qualitatively without calculating rate or product ratio.',
    sourceIds: ['src-curated'],
    method: 'Application-authored qualitative applicability rule',
    applicability: 'Diamond or graphite in oxygen at or above the bundled activation threshold.',
    uncertainty: 'Kinetics, transport, heat release, ignition behavior, geometry, and gas composition are unresolved.',
    reviewed: true
  },
  {
    id: 'ev-claim-optical-exposure-scope',
    classification: 'rule-based',
    title: 'Bounded optical exposure record',
    summary: 'The generic optical rule records configured light exposure while explicitly declining to infer a permanent material transformation.',
    sourceIds: ['src-curated'],
    method: 'Application-authored non-transformation fallback rule',
    applicability: 'Subjects inside the generic optical rule declared temperature, additive, and exposure bounds.',
    uncertainty: 'Spectral response, absorption depth, dose, heating, electronic structure, emission, and photochemistry are not calculated.',
    reviewed: true
  },
  {
    id: 'ev-computed-placeholder',
    classification: 'computed',
    title: 'Computed-property integration target',
    summary: 'The application can represent computed results, but the starter dataset does not execute an external solver.',
    sourceIds: ['src-materials-project', 'src-curated'],
    method: 'Schema demonstration',
    applicability: 'Computed-result display and provenance workflow',
    uncertainty: 'No new scientific computation is performed in this build.',
    reviewed: true
  },
  {
    id: 'ev-unknown',
    classification: 'unknown',
    title: 'Insufficient applicable evidence',
    summary: 'No bundled observation or eligible deterministic model covers the requested inputs and conditions.',
    sourceIds: ['src-curated'],
    method: 'Model-registry rejection',
    applicability: 'Unsupported experiments',
    uncertainty: 'The absence of a bundled model does not establish that no physical change occurs.',
    reviewed: true
  }
];

const property = (
  id: string,
  key: string,
  label: string,
  category: PropertyCategory,
  value: number | string,
  unit: string | undefined,
  evidenceId: string,
  options: { displayValue?: string; conditions?: string; significance?: 'primary' | 'secondary' } = {}
): PropertyObservation => {
  const base: PropertyObservation = { id, key, label, category, value, evidenceId };
  if (unit !== undefined) base.unit = unit;
  if (options.displayValue !== undefined) base.displayValue = options.displayValue;
  if (options.conditions !== undefined) base.conditions = options.conditions;
  if (options.significance !== undefined) base.significance = options.significance;
  return base;
};

const atom = (id: string, element: string, x: number, y: number, z: number, color: string, radius = 1, label?: string): AtomSite => {
  const site: AtomSite = { id, element, x, y, z, color, radius };
  if (label !== undefined) site.label = label;
  return site;
};

const bond = (from: string, to: string, order: 1 | 2 | 3 = 1): BondSite => ({ from, to, order });

function waterStructure(): StructureModel {
  return {
    kind: 'molecule',
    label: 'H₂O bent molecular geometry',
    representation: 'structural',
    atoms: [
      atom('o', 'O', 0, 0, 0, '#ef6b6f', 1.2),
      atom('h1', 'H', -1.12, 0.72, 0, '#eaf2ff', 0.72),
      atom('h2', 'H', 1.12, 0.72, 0, '#eaf2ff', 0.72)
    ],
    bonds: [bond('o', 'h1'), bond('o', 'h2')],
    cameraScale: 1.25,
    note: 'Idealized molecular geometry for interaction and scale navigation.'
  };
}

function diatomicStructure(element: string, color: string): StructureModel {
  return {
    kind: 'molecule',
    label: `${element}₂ diatomic molecule`,
    representation: 'structural',
    atoms: [atom('a', element, -0.75, 0, 0, color, 1), atom('b', element, 0.75, 0, 0, color, 1)],
    bonds: [bond('a', 'b', element === 'O' ? 2 : 1)],
    cameraScale: 1.35,
    note: 'Idealized gas-phase molecular representation.'
  };
}

function tetrahedralSilica(): StructureModel {
  return {
    kind: 'crystal',
    label: 'Silicon–oxygen tetrahedral motif',
    representation: 'schematic',
    atoms: [
      atom('si', 'Si', 0, 0, 0, '#d9b568', 1.05),
      atom('o1', 'O', 1.2, 1.2, 1.2, '#ef6b6f', 0.8),
      atom('o2', 'O', -1.2, -1.2, 1.2, '#ef6b6f', 0.8),
      atom('o3', 'O', -1.2, 1.2, -1.2, '#ef6b6f', 0.8),
      atom('o4', 'O', 1.2, -1.2, -1.2, '#ef6b6f', 0.8)
    ],
    bonds: [bond('si', 'o1'), bond('si', 'o2'), bond('si', 'o3'), bond('si', 'o4')],
    repeat: { x: 2, y: 2, z: 2 },
    cameraScale: 0.8,
    note: 'Local tetrahedral coordination only; not a full crystallographic quartz unit cell.'
  };
}

function haliteLattice(): StructureModel {
  const atoms: AtomSite[] = [];
  for (let x = -1; x <= 1; x += 1) {
    for (let y = -1; y <= 1; y += 1) {
      for (let z = -1; z <= 1; z += 1) {
        const isSodium = Math.abs(x + y + z) % 2 === 0;
        atoms.push(atom(`${x}-${y}-${z}`, isSodium ? 'Na' : 'Cl', x * 1.2, y * 1.2, z * 1.2, isSodium ? '#ab8cff' : '#6fd784', isSodium ? 0.66 : 0.88));
      }
    }
  }
  return {
    kind: 'lattice',
    label: 'Rock-salt lattice motif',
    representation: 'schematic',
    atoms,
    bonds: [],
    repeat: { x: 3, y: 3, z: 3 },
    cameraScale: 0.72,
    note: 'Alternating ionic lattice rendered schematically; radii are illustrative.'
  };
}

function bccIronStructure(withCarbon = false): StructureModel {
  const corners: AtomSite[] = [];
  let index = 0;
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    corners.push(atom(`fe-${index++}`, 'Fe', x, y, z, '#aeb8c6', 0.72));
  }
  corners.push(atom('fe-center', 'Fe', 0, 0, 0, '#d4dce7', 0.86));
  if (withCarbon) corners.push(atom('c-interstitial', 'C', 0, 1, 0, '#4d5661', 0.42));
  return {
    kind: 'lattice',
    label: withCarbon ? 'Simplified ferritic steel cell' : 'Body-centered cubic iron cell',
    representation: 'schematic',
    atoms: corners,
    bonds: [],
    repeat: { x: 2, y: 2, z: 2 },
    cameraScale: 0.85,
    note: withCarbon
      ? 'Carbon is shown as a single illustrative interstitial; real steel microstructure depends on composition and processing.'
      : 'Ambient α-iron represented as an idealized BCC unit cell.'
  };
}

function diamondStructure(): StructureModel {
  return {
    kind: 'crystal',
    label: 'Diamond tetrahedral carbon network',
    representation: 'schematic',
    atoms: [
      atom('c0', 'C', 0, 0, 0, '#b8c0ca', 0.72),
      atom('c1', 'C', 1.2, 1.2, 1.2, '#d8dee6', 0.72),
      atom('c2', 'C', -1.2, -1.2, 1.2, '#d8dee6', 0.72),
      atom('c3', 'C', -1.2, 1.2, -1.2, '#d8dee6', 0.72),
      atom('c4', 'C', 1.2, -1.2, -1.2, '#d8dee6', 0.72)
    ],
    bonds: [bond('c0', 'c1'), bond('c0', 'c2'), bond('c0', 'c3'), bond('c0', 'c4')],
    repeat: { x: 2, y: 2, z: 2 },
    cameraScale: 0.9,
    note: 'Tetrahedral local network, not a complete conventional unit cell.'
  };
}

function graphiteStructure(): StructureModel {
  const atoms: AtomSite[] = [];
  const bonds: BondSite[] = [];
  const radius = 1.6;
  for (let layer = 0; layer < 2; layer += 1) {
    const z = layer === 0 ? -0.55 : 0.55;
    for (let i = 0; i < 6; i += 1) {
      const id = `c-${layer}-${i}`;
      const angle = (Math.PI * 2 * i) / 6 + (layer ? 0.18 : 0);
      atoms.push(atom(id, 'C', Math.cos(angle) * radius, Math.sin(angle) * radius, z, '#707a86', 0.55));
      bonds.push(bond(id, `c-${layer}-${(i + 1) % 6}`, i % 2 === 0 ? 2 : 1));
    }
  }
  return {
    kind: 'crystal',
    label: 'Layered graphite motif',
    representation: 'schematic',
    atoms,
    bonds,
    repeat: { x: 3, y: 3, z: 2 },
    cameraScale: 0.83,
    note: 'Two offset carbon sheets illustrate layered bonding; spacing is not to scale.'
  };
}

function amorphousSilica(): StructureModel {
  const atoms: AtomSite[] = [
    atom('si0', 'Si', -1.4, -0.9, -0.4, '#d9b568', 0.66),
    atom('si1', 'Si', 1.2, -0.8, 0.5, '#d9b568', 0.66),
    atom('si2', 'Si', -0.7, 1.1, 0.7, '#d9b568', 0.66),
    atom('si3', 'Si', 1.1, 1.0, -0.8, '#d9b568', 0.66),
    atom('o0', 'O', -0.2, -0.9, 0.0, '#ef6b6f', 0.52),
    atom('o1', 'O', -1.0, 0.1, 0.3, '#ef6b6f', 0.52),
    atom('o2', 'O', 0.3, 0.2, 0.7, '#ef6b6f', 0.52),
    atom('o3', 'O', 1.3, 0.1, -0.1, '#ef6b6f', 0.52),
    atom('o4', 'O', 0.2, 1.1, -0.2, '#ef6b6f', 0.52),
    atom('o5', 'O', -1.4, 1.1, 0.1, '#ef6b6f', 0.52)
  ];
  return {
    kind: 'amorphous',
    label: 'Amorphous silica network fragment',
    representation: 'schematic',
    atoms,
    bonds: [bond('si0', 'o0'), bond('si0', 'o1'), bond('si1', 'o0'), bond('si1', 'o2'), bond('si1', 'o3'), bond('si2', 'o1'), bond('si2', 'o2'), bond('si2', 'o4'), bond('si2', 'o5'), bond('si3', 'o3'), bond('si3', 'o4')],
    cameraScale: 0.9,
    note: 'Irregular connectivity distinguishes glass from a repeating crystal lattice.'
  };
}

function graniteStructure(): StructureModel {
  return {
    kind: 'schematic',
    label: 'Polymineralic granite specimen',
    representation: 'conceptual',
    atoms: [
      atom('q1', 'Quartz', -1.4, -0.8, 0, '#cbd7e7', 1.05, 'Quartz'),
      atom('f1', 'Feldspar', 0.2, -0.9, 0.3, '#e8b9aa', 1.25, 'Feldspar'),
      atom('m1', 'Mica', 1.35, 0.2, -0.2, '#5c6978', 0.75, 'Mica'),
      atom('q2', 'Quartz', -0.55, 0.9, 0.2, '#cbd7e7', 0.88, 'Quartz'),
      atom('f2', 'Feldspar', 0.7, 1.0, 0.1, '#d9a99a', 1.0, 'Feldspar')
    ],
    bonds: [],
    cameraScale: 0.85,
    note: 'Conceptual grain-scale specimen. Granite composition varies and does not have a single formula.'
  };
}

function genericElementEntity(element: PeriodicElement): MatterEntity {
  return {
    id: `element-${element.symbol.toLowerCase()}`,
    name: element.name,
    symbol: element.symbol,
    atomicNumber: element.atomicNumber,
    group: element.group,
    period: element.period,
    kind: 'element',
    scale: 'atomic',
    summary: `${element.name} is chemical element ${element.atomicNumber}. This starter record includes canonical identity and periodic placement; deeper properties are available for the golden matter families.`,
    classification: ['Chemical element', element.category.replaceAll('-', ' ')],
    tags: [element.symbol, element.name.toLowerCase(), element.category],
    color: '#6c9eff',
    components: [
      { entityId: 'particle-proton', amount: element.atomicNumber, unit: 'count', basis: 'conceptual', role: 'neutral-atom model', note: 'Proton count defines atomic number.' },
      { entityId: 'particle-electron', amount: element.atomicNumber, unit: 'count', basis: 'conceptual', role: 'neutral-atom model', note: 'Electron count assumes a neutral atom.' },
      { entityId: 'particle-neutron', amount: 'varies by isotope', unit: 'count', basis: 'variable', role: 'nuclear composition' }
    ],
    relations: [],
    properties: [
      property(`p-${element.symbol}-number`, 'atomic-number', 'Atomic number', 'identity', element.atomicNumber, undefined, 'ev-periodic-identity', { significance: 'primary' }),
      property(`p-${element.symbol}-group`, 'group', 'Group', 'identity', element.group, undefined, 'ev-periodic-identity', { significance: 'primary' }),
      property(`p-${element.symbol}-period`, 'period', 'Period', 'identity', element.period, undefined, 'ev-periodic-identity', { significance: 'primary' }),
      property(`p-${element.symbol}-category`, 'category', 'Category', 'identity', element.category.replaceAll('-', ' '), undefined, 'ev-periodic-identity', { significance: 'primary' })
    ],
    evidenceIds: ['ev-periodic-identity', 'ev-particle-reference'],
    defaultState: { phase: 'unknown', temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 100, morphology: 'bulk' },
    curated: false
  };
}

const genericElements = periodicElements.map(genericElementEntity);

const particles: MatterEntity[] = [
  {
    id: 'particle-electron', name: 'Electron', symbol: 'e⁻', kind: 'elementary-particle', scale: 'subatomic',
    summary: 'An elementary lepton carrying negative electric charge. Its visual position in atomic views is a teaching representation rather than a classical orbit.',
    classification: ['Elementary particle', 'Lepton', 'Fermion'], tags: ['electron', 'lepton', 'charge'], color: '#77a8ff',
    components: [], relations: [],
    properties: [
      property('p-electron-charge', 'electric-charge', 'Electric charge', 'electrical', -1, 'e', 'ev-particle-reference', { significance: 'primary' }),
      property('p-electron-kind', 'particle-family', 'Particle family', 'identity', 'Lepton', undefined, 'ev-particle-reference', { significance: 'primary' })
    ],
    evidenceIds: ['ev-particle-reference'], curated: true
  },
  {
    id: 'particle-up-quark', name: 'Up quark', symbol: 'u', kind: 'elementary-particle', scale: 'subatomic',
    summary: 'An elementary quark that contributes to the composition of protons and neutrons.',
    classification: ['Elementary particle', 'Quark', 'Fermion'], tags: ['up quark', 'quark'], color: '#ff8d7f',
    components: [], relations: [],
    properties: [property('p-up-charge', 'electric-charge', 'Electric charge', 'electrical', 2 / 3, 'e', 'ev-particle-reference', { displayValue: '+⅔ e', significance: 'primary' })],
    evidenceIds: ['ev-particle-reference'], curated: true
  },
  {
    id: 'particle-down-quark', name: 'Down quark', symbol: 'd', kind: 'elementary-particle', scale: 'subatomic',
    summary: 'An elementary quark that contributes to the composition of protons and neutrons.',
    classification: ['Elementary particle', 'Quark', 'Fermion'], tags: ['down quark', 'quark'], color: '#ffd16f',
    components: [], relations: [],
    properties: [property('p-down-charge', 'electric-charge', 'Electric charge', 'electrical', -1 / 3, 'e', 'ev-particle-reference', { displayValue: '−⅓ e', significance: 'primary' })],
    evidenceIds: ['ev-particle-reference'], curated: true
  },
  {
    id: 'particle-proton', name: 'Proton', symbol: 'p⁺', kind: 'composite-particle', scale: 'nuclear',
    summary: 'A positively charged nucleon composed of two up quarks and one down quark in the Standard Model description.',
    classification: ['Composite particle', 'Baryon', 'Nucleon'], tags: ['proton', 'nucleus', 'quark'], color: '#ff8379',
    components: [
      { entityId: 'particle-up-quark', amount: 2, unit: 'valence quarks', basis: 'conceptual' },
      { entityId: 'particle-down-quark', amount: 1, unit: 'valence quark', basis: 'conceptual' }
    ],
    relations: [],
    properties: [property('p-proton-charge', 'electric-charge', 'Electric charge', 'electrical', 1, 'e', 'ev-particle-reference', { significance: 'primary' })],
    evidenceIds: ['ev-particle-reference'], curated: true
  },
  {
    id: 'particle-neutron', name: 'Neutron', symbol: 'n⁰', kind: 'composite-particle', scale: 'nuclear',
    summary: 'An electrically neutral nucleon composed of one up quark and two down quarks in the Standard Model description.',
    classification: ['Composite particle', 'Baryon', 'Nucleon'], tags: ['neutron', 'nucleus', 'quark'], color: '#a9b4c2',
    components: [
      { entityId: 'particle-up-quark', amount: 1, unit: 'valence quark', basis: 'conceptual' },
      { entityId: 'particle-down-quark', amount: 2, unit: 'valence quarks', basis: 'conceptual' }
    ],
    relations: [],
    properties: [property('p-neutron-charge', 'electric-charge', 'Electric charge', 'electrical', 0, 'e', 'ev-particle-reference', { significance: 'primary' })],
    evidenceIds: ['ev-particle-reference'], curated: true
  },
  {
    id: 'particle-photon', name: 'Photon', symbol: 'γ', kind: 'elementary-particle', scale: 'subatomic',
    summary: 'The quantum associated with electromagnetic radiation. Matter Lab treats light as a condition profile rather than a chemical element.',
    classification: ['Elementary particle', 'Gauge boson', 'Radiation quantum'], tags: ['photon', 'light', 'radiation'], color: '#f0c86c',
    components: [], relations: [],
    properties: [property('p-photon-charge', 'electric-charge', 'Electric charge', 'electrical', 0, 'e', 'ev-particle-reference', { significance: 'primary' })],
    evidenceIds: ['ev-particle-reference'], curated: true
  }
];

const detailedElements: MatterEntity[] = [
  {
    ...genericElementEntity(periodicElements[0]!),
    atomicMass: 1.008,
    summary: 'Hydrogen is the lightest chemical element. The default element record represents neutral atomic hydrogen; molecular hydrogen is modeled separately as H₂.',
    classification: ['Chemical element', 'Nonmetal'], color: '#9ec4ff', curated: true,
    relations: [{ type: 'has-isotope', targetId: 'isotope-hydrogen-1', label: 'Common isotope' }, { type: 'has-isotope', targetId: 'isotope-hydrogen-2', label: 'Stable isotope' }],
    properties: [
      property('p-h-number', 'atomic-number', 'Atomic number', 'identity', 1, undefined, 'ev-periodic-identity', { significance: 'primary' }),
      property('p-h-mass', 'atomic-mass', 'Standard atomic weight', 'identity', 1.008, 'u', 'ev-periodic-identity', { significance: 'primary' }),
      property('p-h-state', 'state-stp', 'State at reference conditions', 'physical', 'Gas as H₂', undefined, 'ev-phase-reference', { conditions: '298.15 K, 101.325 kPa', significance: 'primary' }),
      property('p-h-melt', 'melting-point', 'Melting point', 'thermal', 14.01, 'K', 'ev-phase-reference', { conditions: 'Representative pure substance', significance: 'primary' }),
      property('p-h-boil', 'boiling-point', 'Boiling point', 'thermal', 20.28, 'K', 'ev-phase-reference', { conditions: 'Near 101.325 kPa', significance: 'primary' }),
      property('p-h-electronegativity', 'electronegativity', 'Electronegativity', 'chemical', 2.2, 'Pauling', 'ev-periodic-identity')
    ]
  },
  {
    ...genericElementEntity(periodicElements[5]!), atomicMass: 12.011, color: '#6f7a86', curated: true,
    summary: 'Carbon is a chemical element whose bonding and structure produce sharply different allotropes, including diamond and graphite.',
    classification: ['Chemical element', 'Nonmetal'],
    relations: [{ type: 'is-allotrope-of', targetId: 'material-diamond', label: 'Forms allotrope' }, { type: 'is-allotrope-of', targetId: 'material-graphite', label: 'Forms allotrope' }, { type: 'has-isotope', targetId: 'isotope-carbon-12', label: 'Common isotope' }],
    properties: [
      property('p-c-number', 'atomic-number', 'Atomic number', 'identity', 6, undefined, 'ev-periodic-identity', { significance: 'primary' }),
      property('p-c-mass', 'atomic-mass', 'Standard atomic weight', 'identity', 12.011, 'u', 'ev-periodic-identity', { significance: 'primary' }),
      property('p-c-state', 'state-stp', 'State at reference conditions', 'physical', 'Solid', undefined, 'ev-phase-reference', { conditions: '298.15 K, 101.325 kPa', significance: 'primary' }),
      property('p-c-allotropes', 'allotrope-count', 'Modeled allotropes', 'structural', 2, undefined, 'ev-curated-transformation', { significance: 'primary' })
    ],
    components: [{ entityId: 'particle-proton', amount: 6, unit: 'count', basis: 'conceptual' }, { entityId: 'particle-electron', amount: 6, unit: 'count', basis: 'conceptual' }, { entityId: 'particle-neutron', amount: 'varies by isotope', unit: 'count', basis: 'variable' }]
  },
  {
    ...genericElementEntity(periodicElements[7]!), atomicMass: 15.999, color: '#ef6b6f', curated: true,
    summary: 'Oxygen is a reactive nonmetal. Elemental oxygen at reference conditions is primarily represented as the diatomic molecule O₂.',
    classification: ['Chemical element', 'Nonmetal'], structure: diatomicStructure('O', '#ef6b6f'),
    relations: [{ type: 'has-isotope', targetId: 'isotope-oxygen-16', label: 'Common isotope' }],
    properties: [
      property('p-o-number', 'atomic-number', 'Atomic number', 'identity', 8, undefined, 'ev-periodic-identity', { significance: 'primary' }),
      property('p-o-mass', 'atomic-mass', 'Standard atomic weight', 'identity', 15.999, 'u', 'ev-periodic-identity', { significance: 'primary' }),
      property('p-o-state', 'state-stp', 'State at reference conditions', 'physical', 'Gas as O₂', undefined, 'ev-phase-reference', { conditions: '298.15 K, 101.325 kPa', significance: 'primary' }),
      property('p-o-melt', 'melting-point', 'Melting point', 'thermal', 54.36, 'K', 'ev-phase-reference'),
      property('p-o-boil', 'boiling-point', 'Boiling point', 'thermal', 90.19, 'K', 'ev-phase-reference')
    ]
  },
  {
    ...genericElementEntity(periodicElements[10]!), atomicMass: 22.99, color: '#aa89ff', curated: true,
    summary: 'Sodium is a reactive alkali metal. It is commonly encountered in ionic compounds such as sodium chloride rather than as free metal.',
    classification: ['Chemical element', 'Alkali metal'],
    relations: [{ type: 'has-isotope', targetId: 'isotope-sodium-23', label: 'Stable isotope' }],
    properties: [
      property('p-na-number', 'atomic-number', 'Atomic number', 'identity', 11, undefined, 'ev-periodic-identity', { significance: 'primary' }),
      property('p-na-mass', 'atomic-mass', 'Standard atomic weight', 'identity', 22.99, 'u', 'ev-periodic-identity', { significance: 'primary' }),
      property('p-na-state', 'state-stp', 'State at reference conditions', 'physical', 'Solid', undefined, 'ev-phase-reference', { conditions: '298.15 K, 101.325 kPa', significance: 'primary' }),
      property('p-na-melt', 'melting-point', 'Melting point', 'thermal', 370.87, 'K', 'ev-phase-reference')
    ]
  },
  {
    ...genericElementEntity(periodicElements[13]!), atomicMass: 28.085, color: '#d7b267', curated: true,
    summary: 'Silicon is a metalloid central to silicate minerals, silica materials, glass, and semiconductor technology.',
    classification: ['Chemical element', 'Metalloid'],
    relations: [{ type: 'has-isotope', targetId: 'isotope-silicon-28', label: 'Common isotope' }],
    properties: [
      property('p-si-number', 'atomic-number', 'Atomic number', 'identity', 14, undefined, 'ev-periodic-identity', { significance: 'primary' }),
      property('p-si-mass', 'atomic-mass', 'Standard atomic weight', 'identity', 28.085, 'u', 'ev-periodic-identity', { significance: 'primary' }),
      property('p-si-state', 'state-stp', 'State at reference conditions', 'physical', 'Solid', undefined, 'ev-phase-reference', { conditions: '298.15 K, 101.325 kPa', significance: 'primary' }),
      property('p-si-melt', 'melting-point', 'Melting point', 'thermal', 1687, 'K', 'ev-phase-reference', { significance: 'primary' })
    ]
  },
  {
    ...genericElementEntity(periodicElements[16]!), atomicMass: 35.45, color: '#70d783', curated: true,
    summary: 'Chlorine is a halogen. At reference conditions elemental chlorine is a diatomic gas, while chloride ions are widespread in compounds and solutions.',
    classification: ['Chemical element', 'Halogen'],
    relations: [{ type: 'has-isotope', targetId: 'isotope-chlorine-35', label: 'Common isotope' }],
    properties: [
      property('p-cl-number', 'atomic-number', 'Atomic number', 'identity', 17, undefined, 'ev-periodic-identity', { significance: 'primary' }),
      property('p-cl-mass', 'atomic-mass', 'Standard atomic weight', 'identity', 35.45, 'u', 'ev-periodic-identity', { significance: 'primary' }),
      property('p-cl-state', 'state-stp', 'State at reference conditions', 'physical', 'Gas as Cl₂', undefined, 'ev-phase-reference', { conditions: '298.15 K, 101.325 kPa', significance: 'primary' }),
      property('p-cl-boil', 'boiling-point', 'Boiling point', 'thermal', 239.11, 'K', 'ev-phase-reference')
    ]
  },
  {
    ...genericElementEntity(periodicElements[25]!), atomicMass: 55.845, color: '#aeb8c6', curated: true,
    summary: 'Iron is a transition metal central to steels, oxides, magnetic materials, and many geological and manufactured systems.',
    classification: ['Chemical element', 'Transition metal'], structure: bccIronStructure(),
    relations: [{ type: 'has-isotope', targetId: 'isotope-iron-56', label: 'Common isotope' }],
    properties: [
      property('p-fe-number', 'atomic-number', 'Atomic number', 'identity', 26, undefined, 'ev-periodic-identity', { significance: 'primary' }),
      property('p-fe-mass', 'atomic-mass', 'Standard atomic weight', 'identity', 55.845, 'u', 'ev-periodic-identity', { significance: 'primary' }),
      property('p-fe-state', 'state-stp', 'State at reference conditions', 'physical', 'Solid', undefined, 'ev-phase-reference', { conditions: '298.15 K, 101.325 kPa', significance: 'primary' }),
      property('p-fe-density', 'density', 'Density', 'physical', 7.874, 'g/cm³', 'ev-phase-reference', { conditions: 'Near room temperature', significance: 'primary' }),
      property('p-fe-melt', 'melting-point', 'Melting point', 'thermal', 1811, 'K', 'ev-phase-reference', { significance: 'primary' }),
      property('p-fe-curie', 'curie-temperature', 'Curie temperature', 'magnetic', 1043, 'K', 'ev-phase-reference', { significance: 'primary' })
    ]
  },
  {
    ...genericElementEntity(periodicElements[19]!), atomicMass: 40.078, color: '#c7d8e8', curated: true,
    summary: 'Calcium is an alkaline-earth element found widely in minerals such as calcite and in many engineered materials.',
    classification: ['Chemical element', 'Alkaline-earth metal'],
    properties: [
      property('p-ca-number', 'atomic-number', 'Atomic number', 'identity', 20, undefined, 'ev-periodic-identity', { significance: 'primary' }),
      property('p-ca-mass', 'atomic-mass', 'Standard atomic weight', 'identity', 40.078, 'u', 'ev-periodic-identity', { significance: 'primary' })
    ]
  }
];

const isotopes: MatterEntity[] = [
  { id: 'isotope-hydrogen-1', name: 'Hydrogen-1', shortName: 'Protium', symbol: '¹H', formula: '¹H', kind: 'isotope', scale: 'nuclear', summary: 'The most common hydrogen isotope, with one proton and no neutron in its nucleus.', classification: ['Isotope', 'Stable nuclide'], tags: ['protium', 'hydrogen isotope'], color: '#9ec4ff', components: [{ entityId: 'particle-proton', amount: 1, unit: 'count', basis: 'atomic-count' }, { entityId: 'particle-electron', amount: 1, unit: 'count', basis: 'atomic-count', role: 'neutral atom' }], relations: [], properties: [property('p-h1-mass-number', 'mass-number', 'Mass number', 'nuclear', 1, undefined, 'ev-particle-reference', { significance: 'primary' })], evidenceIds: ['ev-particle-reference'], curated: true },
  { id: 'isotope-hydrogen-2', name: 'Hydrogen-2', shortName: 'Deuterium', symbol: '²H', formula: '²H', kind: 'isotope', scale: 'nuclear', summary: 'A stable hydrogen isotope with one proton and one neutron.', classification: ['Isotope', 'Stable nuclide'], tags: ['deuterium', 'hydrogen isotope'], color: '#87b5ff', components: [{ entityId: 'particle-proton', amount: 1, unit: 'count', basis: 'atomic-count' }, { entityId: 'particle-neutron', amount: 1, unit: 'count', basis: 'atomic-count' }, { entityId: 'particle-electron', amount: 1, unit: 'count', basis: 'atomic-count', role: 'neutral atom' }], relations: [], properties: [property('p-h2-mass-number', 'mass-number', 'Mass number', 'nuclear', 2, undefined, 'ev-particle-reference', { significance: 'primary' })], evidenceIds: ['ev-particle-reference'], curated: true },
  { id: 'isotope-carbon-12', name: 'Carbon-12', symbol: '¹²C', formula: '¹²C', kind: 'isotope', scale: 'nuclear', summary: 'A stable carbon isotope with six protons and six neutrons.', classification: ['Isotope', 'Stable nuclide'], tags: ['carbon isotope'], color: '#6f7a86', components: [{ entityId: 'particle-proton', amount: 6, unit: 'count', basis: 'atomic-count' }, { entityId: 'particle-neutron', amount: 6, unit: 'count', basis: 'atomic-count' }, { entityId: 'particle-electron', amount: 6, unit: 'count', basis: 'atomic-count', role: 'neutral atom' }], relations: [], properties: [property('p-c12-mass-number', 'mass-number', 'Mass number', 'nuclear', 12, undefined, 'ev-particle-reference', { significance: 'primary' })], evidenceIds: ['ev-particle-reference'], curated: true },
  { id: 'isotope-oxygen-16', name: 'Oxygen-16', symbol: '¹⁶O', formula: '¹⁶O', kind: 'isotope', scale: 'nuclear', summary: 'A stable oxygen isotope with eight protons and eight neutrons.', classification: ['Isotope', 'Stable nuclide'], tags: ['oxygen isotope'], color: '#ef6b6f', components: [{ entityId: 'particle-proton', amount: 8, unit: 'count', basis: 'atomic-count' }, { entityId: 'particle-neutron', amount: 8, unit: 'count', basis: 'atomic-count' }, { entityId: 'particle-electron', amount: 8, unit: 'count', basis: 'atomic-count', role: 'neutral atom' }], relations: [], properties: [property('p-o16-mass-number', 'mass-number', 'Mass number', 'nuclear', 16, undefined, 'ev-particle-reference', { significance: 'primary' })], evidenceIds: ['ev-particle-reference'], curated: true },
  { id: 'isotope-sodium-23', name: 'Sodium-23', symbol: '²³Na', formula: '²³Na', kind: 'isotope', scale: 'nuclear', summary: 'The stable naturally occurring sodium isotope.', classification: ['Isotope', 'Stable nuclide'], tags: ['sodium isotope'], color: '#aa89ff', components: [{ entityId: 'particle-proton', amount: 11, unit: 'count', basis: 'atomic-count' }, { entityId: 'particle-neutron', amount: 12, unit: 'count', basis: 'atomic-count' }, { entityId: 'particle-electron', amount: 11, unit: 'count', basis: 'atomic-count', role: 'neutral atom' }], relations: [], properties: [property('p-na23-mass-number', 'mass-number', 'Mass number', 'nuclear', 23, undefined, 'ev-particle-reference', { significance: 'primary' })], evidenceIds: ['ev-particle-reference'], curated: true },
  { id: 'isotope-silicon-28', name: 'Silicon-28', symbol: '²⁸Si', formula: '²⁸Si', kind: 'isotope', scale: 'nuclear', summary: 'The most abundant stable silicon isotope.', classification: ['Isotope', 'Stable nuclide'], tags: ['silicon isotope'], color: '#d7b267', components: [{ entityId: 'particle-proton', amount: 14, unit: 'count', basis: 'atomic-count' }, { entityId: 'particle-neutron', amount: 14, unit: 'count', basis: 'atomic-count' }, { entityId: 'particle-electron', amount: 14, unit: 'count', basis: 'atomic-count', role: 'neutral atom' }], relations: [], properties: [property('p-si28-mass-number', 'mass-number', 'Mass number', 'nuclear', 28, undefined, 'ev-particle-reference', { significance: 'primary' })], evidenceIds: ['ev-particle-reference'], curated: true },
  { id: 'isotope-chlorine-35', name: 'Chlorine-35', symbol: '³⁵Cl', formula: '³⁵Cl', kind: 'isotope', scale: 'nuclear', summary: 'A stable and abundant chlorine isotope.', classification: ['Isotope', 'Stable nuclide'], tags: ['chlorine isotope'], color: '#70d783', components: [{ entityId: 'particle-proton', amount: 17, unit: 'count', basis: 'atomic-count' }, { entityId: 'particle-neutron', amount: 18, unit: 'count', basis: 'atomic-count' }, { entityId: 'particle-electron', amount: 17, unit: 'count', basis: 'atomic-count', role: 'neutral atom' }], relations: [], properties: [property('p-cl35-mass-number', 'mass-number', 'Mass number', 'nuclear', 35, undefined, 'ev-particle-reference', { significance: 'primary' })], evidenceIds: ['ev-particle-reference'], curated: true },
  { id: 'isotope-iron-56', name: 'Iron-56', symbol: '⁵⁶Fe', formula: '⁵⁶Fe', kind: 'isotope', scale: 'nuclear', summary: 'The most abundant stable iron isotope.', classification: ['Isotope', 'Stable nuclide'], tags: ['iron isotope'], color: '#aeb8c6', components: [{ entityId: 'particle-proton', amount: 26, unit: 'count', basis: 'atomic-count' }, { entityId: 'particle-neutron', amount: 30, unit: 'count', basis: 'atomic-count' }, { entityId: 'particle-electron', amount: 26, unit: 'count', basis: 'atomic-count', role: 'neutral atom' }], relations: [], properties: [property('p-fe56-mass-number', 'mass-number', 'Mass number', 'nuclear', 56, undefined, 'ev-particle-reference', { significance: 'primary' })], evidenceIds: ['ev-particle-reference'], curated: true }
];

const matterFamilies: MatterEntity[] = [
  {
    id: 'compound-water', name: 'Water', symbol: 'H₂O', formula: 'H₂O', kind: 'compound', scale: 'molecular',
    summary: 'Water is a molecular compound modeled here as a pure liquid at reference conditions, with linked solid and gas phase entities.',
    classification: ['Molecular compound', 'Liquid'], tags: ['water', 'liquid', 'h2o'], color: '#5da8ec',
    components: [{ entityId: 'element-h', amount: 2, unit: 'atoms', basis: 'atomic-count' }, { entityId: 'element-o', amount: 1, unit: 'atom', basis: 'atomic-count' }],
    relations: [{ type: 'transforms-to', targetId: 'phase-ice', label: 'Freezes to' }, { type: 'transforms-to', targetId: 'phase-water-vapor', label: 'Vaporizes to' }],
    structure: waterStructure(),
    properties: [
      property('p-water-formula', 'formula', 'Formula', 'identity', 'H₂O', undefined, 'ev-periodic-identity', { significance: 'primary' }),
      property('p-water-state', 'state-stp', 'State', 'physical', 'Liquid', undefined, 'ev-phase-reference', { conditions: '298.15 K, 101.325 kPa', significance: 'primary' }),
      property('p-water-density', 'density', 'Density', 'physical', 0.997, 'g/cm³', 'ev-phase-reference', { conditions: 'Near 298 K', significance: 'primary' }),
      property('p-water-melt', 'melting-point', 'Freezing / melting point', 'thermal', 273.15, 'K', 'ev-phase-reference', { conditions: 'Near 101.325 kPa', significance: 'primary' }),
      property('p-water-boil', 'boiling-point', 'Boiling point', 'thermal', 373.15, 'K', 'ev-phase-reference', { conditions: 'Near 101.325 kPa', significance: 'primary' }),
      property('p-water-geometry', 'molecular-geometry', 'Molecular geometry', 'structural', 'Bent', undefined, 'ev-structure-schematic')
    ],
    evidenceIds: ['ev-phase-reference', 'ev-structure-schematic'],
    defaultState: { phase: 'liquid', temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 100, morphology: 'droplet' }, curated: true
  },
  {
    id: 'phase-ice', name: 'Ice Ih', symbol: 'H₂O(s)', formula: 'H₂O', kind: 'phase', scale: 'crystal',
    summary: 'The common hexagonal crystalline phase of solid water near atmospheric pressure.',
    classification: ['Solid phase', 'Molecular crystal'], tags: ['ice', 'water phase', 'solid'], color: '#b7ddff',
    components: [{ entityId: 'compound-water', amount: 1, unit: 'formula unit', basis: 'conceptual' }],
    relations: [{ type: 'is-phase-of', targetId: 'compound-water', label: 'Solid phase of' }, { type: 'transforms-to', targetId: 'compound-water', label: 'Melts to' }],
    structure: { ...waterStructure(), kind: 'crystal', label: 'Ice molecular motif', representation: 'schematic', note: 'A single water molecule is shown as a placeholder for a future hydrogen-bonded ice lattice adapter.' },
    properties: [
      property('p-ice-state', 'state-stp', 'State', 'physical', 'Solid', undefined, 'ev-phase-reference', { significance: 'primary' }),
      property('p-ice-density', 'density', 'Density', 'physical', 0.917, 'g/cm³', 'ev-phase-reference', { conditions: 'Near 273 K', significance: 'primary' }),
      property('p-ice-system', 'crystal-system', 'Crystal system', 'structural', 'Hexagonal', undefined, 'ev-structure-schematic', { significance: 'primary' })
    ],
    evidenceIds: ['ev-phase-reference', 'ev-structure-schematic'],
    defaultState: { phase: 'solid', temperatureK: 260, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 100, morphology: 'crystal' }, curated: true
  },
  {
    id: 'phase-water-vapor', name: 'Water vapor', symbol: 'H₂O(g)', formula: 'H₂O', kind: 'phase', scale: 'molecular',
    summary: 'Gas-phase water molecules. The phase boundary depends strongly on pressure as well as temperature.',
    classification: ['Gas phase', 'Molecular gas'], tags: ['steam', 'water vapor', 'gas'], color: '#dbeeff',
    components: [{ entityId: 'compound-water', amount: 1, unit: 'molecule', basis: 'conceptual' }],
    relations: [{ type: 'is-phase-of', targetId: 'compound-water', label: 'Gas phase of' }, { type: 'transforms-to', targetId: 'compound-water', label: 'Condenses to' }],
    structure: waterStructure(),
    properties: [property('p-vapor-state', 'state-stp', 'State', 'physical', 'Gas', undefined, 'ev-phase-reference', { significance: 'primary' })],
    evidenceIds: ['ev-phase-reference'], defaultState: { phase: 'gas', temperatureK: 400, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 100, morphology: 'gas' }, curated: true
  },
  {
    id: 'molecule-hydrogen', name: 'Molecular hydrogen', symbol: 'H₂', formula: 'H₂', kind: 'molecule', scale: 'molecular',
    summary: 'A diatomic molecule composed of two hydrogen atoms and the common reference form of elemental hydrogen gas.',
    classification: ['Diatomic molecule', 'Elemental molecule'], tags: ['hydrogen gas', 'h2'], color: '#e8f1ff',
    components: [{ entityId: 'element-h', amount: 2, unit: 'atoms', basis: 'atomic-count' }], relations: [], structure: diatomicStructure('H', '#eaf2ff'),
    properties: [property('p-h2-state', 'state-stp', 'State', 'physical', 'Gas', undefined, 'ev-phase-reference', { conditions: '298.15 K, 101.325 kPa', significance: 'primary' })],
    evidenceIds: ['ev-phase-reference', 'ev-structure-schematic'], defaultState: { phase: 'gas', temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 100, morphology: 'gas' }, curated: true
  },
  {
    id: 'compound-silicon-dioxide', name: 'Silicon dioxide', symbol: 'SiO₂', formula: 'SiO₂', kind: 'compound', scale: 'crystal',
    summary: 'A compound of silicon and oxygen that can occur in multiple crystalline phases and in amorphous glass. Formula alone does not identify a unique material structure.',
    classification: ['Inorganic compound', 'Network solid'], tags: ['silica', 'sio2'], color: '#cfd9e6',
    components: [{ entityId: 'element-si', amount: 1, unit: 'atom', basis: 'atomic-count' }, { entityId: 'element-o', amount: 2, unit: 'atoms', basis: 'atomic-count' }],
    relations: [{ type: 'has-phase', targetId: 'mineral-quartz', label: 'Crystalline phase' }, { type: 'has-phase', targetId: 'material-silica-glass', label: 'Amorphous form' }],
    structure: tetrahedralSilica(),
    properties: [
      property('p-sio2-formula', 'formula', 'Formula', 'identity', 'SiO₂', undefined, 'ev-mineral-reference', { significance: 'primary' }),
      property('p-sio2-melt', 'melting-point', 'Representative melting range', 'thermal', 1986, 'K', 'ev-phase-reference', { conditions: 'Silica; phase and purity dependent', significance: 'primary' }),
      property('p-sio2-network', 'bonding', 'Network', 'structural', 'Si–O tetrahedral network', undefined, 'ev-structure-schematic', { significance: 'primary' })
    ],
    evidenceIds: ['ev-mineral-reference', 'ev-structure-schematic'], defaultState: { phase: 'solid', temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 100, morphology: 'bulk' }, curated: true
  },
  {
    id: 'mineral-quartz', name: 'Quartz', symbol: 'Qz', formula: 'SiO₂', kind: 'mineral', scale: 'crystal',
    summary: 'Quartz is a crystalline mineral form of silicon dioxide. Its properties depend on crystal structure, defects, impurities, and temperature.',
    classification: ['Mineral', 'Silicate', 'Tectosilicate'], tags: ['quartz', 'mineral', 'silica'], color: '#cbd7e7',
    components: [{ entityId: 'compound-silicon-dioxide', amount: 1, unit: 'formula unit', basis: 'conceptual' }],
    relations: [{ type: 'is-phase-of', targetId: 'compound-silicon-dioxide', label: 'Crystalline phase of' }, { type: 'transforms-to', targetId: 'phase-beta-quartz', label: 'Transitions at elevated temperature' }],
    structure: tetrahedralSilica(),
    properties: [
      property('p-quartz-formula', 'formula', 'Formula', 'identity', 'SiO₂', undefined, 'ev-mineral-reference', { significance: 'primary' }),
      property('p-quartz-system', 'crystal-system', 'Crystal system', 'structural', 'Trigonal (α-quartz)', undefined, 'ev-mineral-reference', { significance: 'primary' }),
      property('p-quartz-hardness', 'mohs-hardness', 'Mohs hardness', 'mechanical', 7, 'Mohs', 'ev-mineral-reference', { significance: 'primary' }),
      property('p-quartz-density', 'density', 'Density', 'physical', 2.65, 'g/cm³', 'ev-mineral-reference', { conditions: 'Representative pure specimen', significance: 'primary' }),
      property('p-quartz-transition', 'phase-transition-temperature', 'α→β transition', 'thermal', 846, 'K', 'ev-phase-reference', { conditions: 'Near atmospheric pressure; rounded', significance: 'primary' }),
      property('p-quartz-luster', 'luster', 'Luster', 'optical', 'Vitreous', undefined, 'ev-mineral-reference')
    ],
    evidenceIds: ['ev-mineral-reference', 'ev-structure-schematic', 'ev-phase-reference'], defaultState: { phase: 'solid', temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 99, morphology: 'crystal' }, curated: true
  },
  {
    id: 'phase-beta-quartz', name: 'β-quartz', symbol: 'β-Qz', formula: 'SiO₂', kind: 'phase', scale: 'crystal',
    summary: 'A higher-temperature quartz polymorph represented as a distinct matter state and phase relationship.',
    classification: ['Mineral phase', 'Silica polymorph'], tags: ['beta quartz', 'silica phase'], color: '#dce7f4',
    components: [{ entityId: 'compound-silicon-dioxide', amount: 1, unit: 'formula unit', basis: 'conceptual' }],
    relations: [{ type: 'is-polymorph-of', targetId: 'mineral-quartz', label: 'High-temperature polymorph' }, { type: 'transforms-to', targetId: 'mineral-quartz', label: 'Reverts on cooling' }],
    structure: tetrahedralSilica(),
    properties: [property('p-beta-system', 'crystal-system', 'Crystal system', 'structural', 'Hexagonal', undefined, 'ev-mineral-reference', { significance: 'primary' })],
    evidenceIds: ['ev-mineral-reference', 'ev-phase-reference'], defaultState: { phase: 'solid', temperatureK: 900, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 99, morphology: 'crystal' }, curated: true
  },
  {
    id: 'material-silica-glass', name: 'Silica glass', symbol: 'SiO₂ glass', formula: 'SiO₂', kind: 'glass', scale: 'material',
    summary: 'An amorphous silicon-dioxide material. It has the same nominal formula as quartz but lacks long-range periodic crystal order.',
    classification: ['Glass', 'Amorphous solid'], tags: ['glass', 'fused silica', 'amorphous'], color: '#a8d0e8',
    components: [{ entityId: 'compound-silicon-dioxide', amount: 1, unit: 'network composition', basis: 'conceptual' }],
    relations: [{ type: 'is-phase-of', targetId: 'compound-silicon-dioxide', label: 'Amorphous form of' }], structure: amorphousSilica(),
    properties: [
      property('p-glass-order', 'long-range-order', 'Long-range order', 'structural', 'Absent', undefined, 'ev-structure-schematic', { significance: 'primary' }),
      property('p-glass-density', 'density', 'Density', 'physical', 2.2, 'g/cm³', 'ev-mineral-reference', { conditions: 'Representative fused silica', significance: 'primary' }),
      property('p-glass-soften', 'softening-behavior', 'Thermal behavior', 'thermal', 'Softens over a range', undefined, 'ev-phase-reference', { significance: 'primary' })
    ],
    evidenceIds: ['ev-structure-schematic', 'ev-mineral-reference'], defaultState: { phase: 'solid', temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 99, morphology: 'bulk' }, curated: true
  },
  {
    id: 'compound-sodium-chloride', name: 'Sodium chloride', symbol: 'NaCl', formula: 'NaCl', kind: 'compound', scale: 'crystal',
    summary: 'An ionic compound of sodium and chloride. Its crystalline mineral form is halite; in water it can form an aqueous ionic solution.',
    classification: ['Ionic compound', 'Salt'], tags: ['sodium chloride', 'salt', 'nacl'], color: '#d9ecff',
    components: [{ entityId: 'element-na', amount: 1, unit: 'ion-equivalent', basis: 'atomic-count' }, { entityId: 'element-cl', amount: 1, unit: 'ion-equivalent', basis: 'atomic-count' }],
    relations: [{ type: 'has-phase', targetId: 'mineral-halite', label: 'Mineral form' }, { type: 'dissolves-in', targetId: 'compound-water', label: 'Dissolves in' }], structure: haliteLattice(),
    properties: [
      property('p-nacl-formula', 'formula', 'Formula', 'identity', 'NaCl', undefined, 'ev-mineral-reference', { significance: 'primary' }),
      property('p-nacl-melt', 'melting-point', 'Melting point', 'thermal', 1074, 'K', 'ev-phase-reference', { significance: 'primary' }),
      property('p-nacl-bond', 'bonding', 'Bonding model', 'structural', 'Ionic lattice', undefined, 'ev-structure-schematic', { significance: 'primary' })
    ],
    evidenceIds: ['ev-mineral-reference', 'ev-phase-reference', 'ev-structure-schematic'], defaultState: { phase: 'solid', temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 100, morphology: 'crystal' }, curated: true
  },
  {
    id: 'mineral-halite', name: 'Halite', symbol: 'Hl', formula: 'NaCl', kind: 'mineral', scale: 'crystal',
    summary: 'Halite is the cubic mineral form of sodium chloride, commonly known as rock salt.',
    classification: ['Mineral', 'Halide mineral'], tags: ['halite', 'rock salt', 'mineral'], color: '#dcefff',
    components: [{ entityId: 'compound-sodium-chloride', amount: 1, unit: 'formula unit', basis: 'conceptual' }],
    relations: [{ type: 'is-phase-of', targetId: 'compound-sodium-chloride', label: 'Mineral phase of' }, { type: 'dissolves-in', targetId: 'compound-water', label: 'Dissolves in' }], structure: haliteLattice(),
    properties: [
      property('p-halite-system', 'crystal-system', 'Crystal system', 'structural', 'Cubic', undefined, 'ev-mineral-reference', { significance: 'primary' }),
      property('p-halite-hardness', 'mohs-hardness', 'Mohs hardness', 'mechanical', 2.5, 'Mohs', 'ev-mineral-reference', { significance: 'primary' }),
      property('p-halite-density', 'density', 'Density', 'physical', 2.17, 'g/cm³', 'ev-mineral-reference', { significance: 'primary' }),
      property('p-halite-melt', 'melting-point', 'Melting point', 'thermal', 1074, 'K', 'ev-phase-reference', { significance: 'primary' })
    ],
    evidenceIds: ['ev-mineral-reference', 'ev-phase-reference'], defaultState: { phase: 'solid', temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 98, morphology: 'crystal' }, curated: true
  },
  {
    id: 'solution-salt-water', name: 'Aqueous sodium chloride', symbol: 'NaCl(aq)', formula: 'Na⁺(aq) + Cl⁻(aq)', kind: 'mixture', scale: 'material',
    summary: 'A liquid solution containing solvated sodium and chloride ions. Concentration is a required state variable rather than a fixed identity property.',
    classification: ['Solution', 'Electrolyte'], tags: ['salt water', 'brine', 'solution'], color: '#6da9d8',
    components: [{ entityId: 'compound-water', amount: 'variable', unit: 'fraction', basis: 'variable' }, { entityId: 'compound-sodium-chloride', amount: 'variable', unit: 'fraction', basis: 'variable' }],
    relations: [{ type: 'derived-from', targetId: 'compound-sodium-chloride', label: 'Solute source' }, { type: 'derived-from', targetId: 'compound-water', label: 'Solvent source' }],
    properties: [
      property('p-brine-state', 'state-stp', 'State', 'physical', 'Aqueous solution', undefined, 'ev-curated-transformation', { significance: 'primary' }),
      property('p-brine-concentration', 'concentration', 'Concentration', 'chemical', 'Variable', undefined, 'ev-curated-transformation', { significance: 'primary' })
    ],
    evidenceIds: ['ev-curated-transformation'], defaultState: { phase: 'aqueous', temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 95, morphology: 'solution' }, curated: true
  },
  {
    id: 'material-diamond', name: 'Diamond', symbol: 'C(diamond)', formula: 'C', kind: 'allotrope', scale: 'crystal',
    summary: 'A crystalline carbon allotrope with a three-dimensional tetrahedral bonding network and very high hardness.',
    classification: ['Carbon allotrope', 'Mineral', 'Covalent network solid'], tags: ['diamond', 'carbon', 'allotrope'], color: '#dbe9f5',
    components: [{ entityId: 'element-c', amount: 1, unit: 'atom', basis: 'atomic-count' }],
    relations: [{ type: 'is-allotrope-of', targetId: 'element-c', label: 'Allotrope of' }], structure: diamondStructure(),
    properties: [
      property('p-diamond-hardness', 'mohs-hardness', 'Mohs hardness', 'mechanical', 10, 'Mohs', 'ev-mineral-reference', { significance: 'primary' }),
      property('p-diamond-density', 'density', 'Density', 'physical', 3.51, 'g/cm³', 'ev-mineral-reference', { significance: 'primary' }),
      property('p-diamond-system', 'crystal-system', 'Crystal system', 'structural', 'Cubic', undefined, 'ev-mineral-reference', { significance: 'primary' }),
      property('p-diamond-network', 'coordination', 'Carbon coordination', 'structural', 'Tetrahedral', undefined, 'ev-structure-schematic', { significance: 'primary' })
    ],
    evidenceIds: ['ev-mineral-reference', 'ev-structure-schematic'], defaultState: { phase: 'solid', temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 99, morphology: 'crystal' }, curated: true
  },
  {
    id: 'material-graphite', name: 'Graphite', symbol: 'C(graphite)', formula: 'C', kind: 'allotrope', scale: 'crystal',
    summary: 'A layered carbon allotrope with strong in-plane bonding and weak interactions between layers.',
    classification: ['Carbon allotrope', 'Mineral', 'Layered material'], tags: ['graphite', 'carbon', 'allotrope'], color: '#555f6a',
    components: [{ entityId: 'element-c', amount: 1, unit: 'atom', basis: 'atomic-count' }],
    relations: [{ type: 'is-allotrope-of', targetId: 'element-c', label: 'Allotrope of' }], structure: graphiteStructure(),
    properties: [
      property('p-graphite-hardness', 'mohs-hardness', 'Mohs hardness', 'mechanical', '1–2', 'Mohs', 'ev-mineral-reference', { significance: 'primary' }),
      property('p-graphite-density', 'density', 'Density', 'physical', 2.26, 'g/cm³', 'ev-mineral-reference', { significance: 'primary' }),
      property('p-graphite-system', 'crystal-system', 'Crystal system', 'structural', 'Hexagonal', undefined, 'ev-mineral-reference', { significance: 'primary' }),
      property('p-graphite-conductivity', 'electrical-behavior', 'Electrical behavior', 'electrical', 'Conductive in-plane', undefined, 'ev-mineral-reference', { significance: 'primary' })
    ],
    evidenceIds: ['ev-mineral-reference', 'ev-structure-schematic'], defaultState: { phase: 'solid', temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 99, morphology: 'bulk' }, curated: true
  },
  {
    id: 'material-steel', name: 'Carbon steel', symbol: 'Fe–C', formula: 'Fe + C (variable)', kind: 'alloy', scale: 'material',
    summary: 'A family of iron–carbon alloys. Composition, heat treatment, phases, defects, and processing history are required to predict behavior.',
    classification: ['Alloy', 'Ferrous material'], tags: ['steel', 'iron alloy', 'carbon steel'], color: '#8794a4',
    components: [{ entityId: 'element-fe', amount: 'majority', unit: 'mass fraction', basis: 'variable', role: 'matrix' }, { entityId: 'element-c', amount: 'minor variable', unit: 'mass fraction', basis: 'variable', role: 'alloying element' }],
    relations: [{ type: 'derived-from', targetId: 'element-fe', label: 'Primary metal' }], structure: bccIronStructure(true),
    properties: [
      property('p-steel-composition', 'composition-range', 'Composition', 'chemical', 'Variable Fe–C alloy', undefined, 'ev-curated-transformation', { significance: 'primary' }),
      property('p-steel-density', 'density', 'Representative density', 'physical', 7.85, 'g/cm³', 'ev-phase-reference', { conditions: 'Varies by grade', significance: 'primary' }),
      property('p-steel-strength', 'strength', 'Mechanical strength', 'mechanical', 'Grade and treatment dependent', undefined, 'ev-curated-transformation', { significance: 'primary' }),
      property('p-steel-magnetic', 'magnetic-behavior', 'Magnetic behavior', 'magnetic', 'Phase dependent', undefined, 'ev-curated-transformation', { significance: 'primary' })
    ],
    evidenceIds: ['ev-curated-transformation', 'ev-structure-schematic'], defaultState: { phase: 'solid', temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 98, morphology: 'bulk' }, curated: true
  },
  {
    id: 'mineral-hematite', name: 'Hematite', symbol: 'Hem', formula: 'Fe₂O₃', kind: 'mineral', scale: 'crystal',
    summary: 'An iron-oxide mineral and common oxidation product. It is one component that may occur in complex rust layers.',
    classification: ['Mineral', 'Oxide mineral'], tags: ['hematite', 'iron oxide', 'rust'], color: '#a8493d',
    components: [{ entityId: 'element-fe', amount: 2, unit: 'atoms', basis: 'atomic-count' }, { entityId: 'element-o', amount: 3, unit: 'atoms', basis: 'atomic-count' }],
    relations: [{ type: 'derived-from', targetId: 'element-fe', label: 'Contains iron' }],
    structure: { kind: 'crystal', label: 'Iron oxide coordination motif', representation: 'schematic', atoms: [atom('fe1', 'Fe', -0.8, 0, 0, '#9d6a55', 0.82), atom('fe2', 'Fe', 0.8, 0, 0, '#9d6a55', 0.82), atom('o1', 'O', 0, 1.0, 0.8, '#ef6b6f', 0.62), atom('o2', 'O', 0, -1.0, 0.8, '#ef6b6f', 0.62), atom('o3', 'O', 0, 0, -1.0, '#ef6b6f', 0.62)], bonds: [bond('fe1', 'o1'), bond('fe1', 'o2'), bond('fe1', 'o3'), bond('fe2', 'o1'), bond('fe2', 'o2'), bond('fe2', 'o3')], cameraScale: 0.95, note: 'Simplified coordination motif; not a full hematite unit cell.' },
    properties: [
      property('p-hematite-formula', 'formula', 'Formula', 'identity', 'Fe₂O₃', undefined, 'ev-mineral-reference', { significance: 'primary' }),
      property('p-hematite-system', 'crystal-system', 'Crystal system', 'structural', 'Trigonal', undefined, 'ev-mineral-reference', { significance: 'primary' }),
      property('p-hematite-hardness', 'mohs-hardness', 'Mohs hardness', 'mechanical', '5.5–6.5', 'Mohs', 'ev-mineral-reference', { significance: 'primary' }),
      property('p-hematite-density', 'density', 'Density', 'physical', 5.26, 'g/cm³', 'ev-mineral-reference', { significance: 'primary' })
    ],
    evidenceIds: ['ev-mineral-reference', 'ev-structure-schematic'], defaultState: { phase: 'solid', temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 95, morphology: 'powder' }, curated: true
  },
  {
    id: 'mineral-calcite', name: 'Calcite', symbol: 'Cal', formula: 'CaCO₃', kind: 'mineral', scale: 'crystal',
    summary: 'A common carbonate mineral and major constituent of limestone and marble.',
    classification: ['Mineral', 'Carbonate mineral'], tags: ['calcite', 'calcium carbonate'], color: '#e5e0d5',
    components: [{ entityId: 'element-ca', amount: 1, unit: 'atom', basis: 'atomic-count' }, { entityId: 'element-c', amount: 1, unit: 'atom', basis: 'atomic-count' }, { entityId: 'element-o', amount: 3, unit: 'atoms', basis: 'atomic-count' }],
    relations: [],
    structure: { kind: 'crystal', label: 'Carbonate coordination motif', representation: 'schematic', atoms: [atom('ca', 'Ca', 0, 0, -0.9, '#cad3dd', 0.9), atom('c', 'C', 0, 0, 0.45, '#626d78', 0.55), atom('o1', 'O', 1.1, 0, 0.45, '#ef6b6f', 0.62), atom('o2', 'O', -0.55, 0.95, 0.45, '#ef6b6f', 0.62), atom('o3', 'O', -0.55, -0.95, 0.45, '#ef6b6f', 0.62)], bonds: [bond('c', 'o1', 2), bond('c', 'o2'), bond('c', 'o3')], cameraScale: 0.95, note: 'Local carbonate group and calcium relation; not a full calcite unit cell.' },
    properties: [
      property('p-calcite-system', 'crystal-system', 'Crystal system', 'structural', 'Trigonal', undefined, 'ev-mineral-reference', { significance: 'primary' }),
      property('p-calcite-hardness', 'mohs-hardness', 'Mohs hardness', 'mechanical', 3, 'Mohs', 'ev-mineral-reference', { significance: 'primary' }),
      property('p-calcite-density', 'density', 'Density', 'physical', 2.71, 'g/cm³', 'ev-mineral-reference', { significance: 'primary' })
    ],
    evidenceIds: ['ev-mineral-reference', 'ev-structure-schematic'], defaultState: { phase: 'solid', temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 97, morphology: 'crystal' }, curated: true
  },
  {
    id: 'rock-granite', name: 'Granite', symbol: 'Granite', kind: 'rock', scale: 'macroscopic',
    summary: 'A coarse-grained igneous rock composed primarily of variable proportions of quartz and feldspars, commonly with mica and accessory minerals.',
    classification: ['Rock', 'Igneous rock', 'Polymineralic material'], tags: ['granite', 'rock', 'mixture'], color: '#b59b92',
    components: [
      { entityId: 'mineral-quartz', amount: 'variable', unit: 'volume fraction', basis: 'variable', role: 'major or minor phase' },
      { entityId: 'material-feldspar-placeholder', amount: 'variable', unit: 'volume fraction', basis: 'variable', role: 'major phase' },
      { entityId: 'material-mica-placeholder', amount: 'variable', unit: 'volume fraction', basis: 'variable', role: 'common accessory phase' }
    ],
    relations: [{ type: 'contains', targetId: 'mineral-quartz', label: 'Commonly contains' }], structure: graniteStructure(),
    properties: [
      property('p-granite-composition', 'composition-range', 'Composition', 'chemical', 'Variable mineral mixture', undefined, 'ev-mineral-reference', { significance: 'primary' }),
      property('p-granite-texture', 'texture', 'Texture', 'structural', 'Coarse-grained', undefined, 'ev-mineral-reference', { significance: 'primary' }),
      property('p-granite-density', 'density', 'Representative bulk density', 'physical', '2.63–2.75', 'g/cm³', 'ev-mineral-reference', { significance: 'primary' })
    ],
    evidenceIds: ['ev-mineral-reference', 'ev-structure-schematic'], defaultState: { phase: 'mixed', temperatureK: 298.15, pressureKPa: 101.325, atmosphere: 'air', purityPercent: 100, morphology: 'bulk' }, curated: true
  },
  {
    id: 'material-feldspar-placeholder', name: 'Feldspar group', symbol: 'Fsp', kind: 'material', scale: 'crystal',
    summary: 'A placeholder group node representing feldspar minerals in the granite composition graph. Future dataset releases should resolve individual species and compositions.',
    classification: ['Mineral group', 'Silicate'], tags: ['feldspar', 'mineral group'], color: '#d9a99a', components: [], relations: [],
    properties: [property('p-fsp-status', 'dataset-status', 'Dataset status', 'identity', 'Group placeholder', undefined, 'ev-unknown', { significance: 'primary' })], evidenceIds: ['ev-unknown'], curated: true
  },
  {
    id: 'material-mica-placeholder', name: 'Mica group', symbol: 'Mica', kind: 'material', scale: 'crystal',
    summary: 'A placeholder group node representing sheet-silicate mica minerals in the granite composition graph.',
    classification: ['Mineral group', 'Sheet silicate'], tags: ['mica', 'mineral group'], color: '#5c6978', components: [], relations: [],
    properties: [property('p-mica-status', 'dataset-status', 'Dataset status', 'identity', 'Group placeholder', undefined, 'ev-unknown', { significance: 'primary' })], evidenceIds: ['ev-unknown'], curated: true
  }
];

const detailedById = new Map(detailedElements.map((entity) => [entity.id, entity]));
const mergedGenericElements = genericElements.map((entity) => detailedById.get(entity.id) ?? entity);

export const matterEntities: MatterEntity[] = [
  ...particles,
  ...mergedGenericElements,
  ...isotopes,
  ...matterFamilies
];

export const entityById = new Map(matterEntities.map((entity) => [entity.id, entity]));
export const sourceById = new Map(sourceRegistry.map((source) => [source.id, source]));
export const evidenceById = new Map(evidenceRegistry.map((evidence) => [evidence.id, evidence]));

export const featuredEntityIds = [
  'mineral-quartz',
  'compound-water',
  'element-fe',
  'mineral-halite',
  'material-diamond',
  'material-graphite',
  'material-steel',
  'rock-granite'
];

export const chamberSubjectIds = [
  'compound-water',
  'phase-ice',
  'mineral-quartz',
  'compound-silicon-dioxide',
  'element-fe',
  'material-steel',
  'compound-sodium-chloride',
  'mineral-halite',
  'material-diamond',
  'material-graphite'
];

export const additiveEntityIds = [
  'compound-water',
  'element-o',
  'molecule-hydrogen',
  'compound-sodium-chloride',
  'element-c',
  'element-fe'
];
