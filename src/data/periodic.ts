export type ElementCategory =
  | 'alkali-metal'
  | 'alkaline-earth'
  | 'transition-metal'
  | 'post-transition-metal'
  | 'metalloid'
  | 'nonmetal'
  | 'halogen'
  | 'noble-gas'
  | 'lanthanide'
  | 'actinide'
  | 'unknown';

export interface PeriodicElement {
  atomicNumber: number;
  symbol: string;
  name: string;
  period: number;
  group: number;
  category: ElementCategory;
  series?: 'lanthanide' | 'actinide';
  seriesIndex?: number;
}

const identity: ReadonlyArray<readonly [string, string]> = [
  ['H', 'Hydrogen'], ['He', 'Helium'], ['Li', 'Lithium'], ['Be', 'Beryllium'], ['B', 'Boron'],
  ['C', 'Carbon'], ['N', 'Nitrogen'], ['O', 'Oxygen'], ['F', 'Fluorine'], ['Ne', 'Neon'],
  ['Na', 'Sodium'], ['Mg', 'Magnesium'], ['Al', 'Aluminum'], ['Si', 'Silicon'], ['P', 'Phosphorus'],
  ['S', 'Sulfur'], ['Cl', 'Chlorine'], ['Ar', 'Argon'], ['K', 'Potassium'], ['Ca', 'Calcium'],
  ['Sc', 'Scandium'], ['Ti', 'Titanium'], ['V', 'Vanadium'], ['Cr', 'Chromium'], ['Mn', 'Manganese'],
  ['Fe', 'Iron'], ['Co', 'Cobalt'], ['Ni', 'Nickel'], ['Cu', 'Copper'], ['Zn', 'Zinc'],
  ['Ga', 'Gallium'], ['Ge', 'Germanium'], ['As', 'Arsenic'], ['Se', 'Selenium'], ['Br', 'Bromine'],
  ['Kr', 'Krypton'], ['Rb', 'Rubidium'], ['Sr', 'Strontium'], ['Y', 'Yttrium'], ['Zr', 'Zirconium'],
  ['Nb', 'Niobium'], ['Mo', 'Molybdenum'], ['Tc', 'Technetium'], ['Ru', 'Ruthenium'], ['Rh', 'Rhodium'],
  ['Pd', 'Palladium'], ['Ag', 'Silver'], ['Cd', 'Cadmium'], ['In', 'Indium'], ['Sn', 'Tin'],
  ['Sb', 'Antimony'], ['Te', 'Tellurium'], ['I', 'Iodine'], ['Xe', 'Xenon'], ['Cs', 'Cesium'],
  ['Ba', 'Barium'], ['La', 'Lanthanum'], ['Ce', 'Cerium'], ['Pr', 'Praseodymium'], ['Nd', 'Neodymium'],
  ['Pm', 'Promethium'], ['Sm', 'Samarium'], ['Eu', 'Europium'], ['Gd', 'Gadolinium'], ['Tb', 'Terbium'],
  ['Dy', 'Dysprosium'], ['Ho', 'Holmium'], ['Er', 'Erbium'], ['Tm', 'Thulium'], ['Yb', 'Ytterbium'],
  ['Lu', 'Lutetium'], ['Hf', 'Hafnium'], ['Ta', 'Tantalum'], ['W', 'Tungsten'], ['Re', 'Rhenium'],
  ['Os', 'Osmium'], ['Ir', 'Iridium'], ['Pt', 'Platinum'], ['Au', 'Gold'], ['Hg', 'Mercury'],
  ['Tl', 'Thallium'], ['Pb', 'Lead'], ['Bi', 'Bismuth'], ['Po', 'Polonium'], ['At', 'Astatine'],
  ['Rn', 'Radon'], ['Fr', 'Francium'], ['Ra', 'Radium'], ['Ac', 'Actinium'], ['Th', 'Thorium'],
  ['Pa', 'Protactinium'], ['U', 'Uranium'], ['Np', 'Neptunium'], ['Pu', 'Plutonium'], ['Am', 'Americium'],
  ['Cm', 'Curium'], ['Bk', 'Berkelium'], ['Cf', 'Californium'], ['Es', 'Einsteinium'], ['Fm', 'Fermium'],
  ['Md', 'Mendelevium'], ['No', 'Nobelium'], ['Lr', 'Lawrencium'], ['Rf', 'Rutherfordium'], ['Db', 'Dubnium'],
  ['Sg', 'Seaborgium'], ['Bh', 'Bohrium'], ['Hs', 'Hassium'], ['Mt', 'Meitnerium'], ['Ds', 'Darmstadtium'],
  ['Rg', 'Roentgenium'], ['Cn', 'Copernicium'], ['Nh', 'Nihonium'], ['Fl', 'Flerovium'], ['Mc', 'Moscovium'],
  ['Lv', 'Livermorium'], ['Ts', 'Tennessine'], ['Og', 'Oganesson']
];

const placements: Record<string, readonly [number, number]> = {
  H: [1, 1], He: [1, 18],
  Li: [2, 1], Be: [2, 2], B: [2, 13], C: [2, 14], N: [2, 15], O: [2, 16], F: [2, 17], Ne: [2, 18],
  Na: [3, 1], Mg: [3, 2], Al: [3, 13], Si: [3, 14], P: [3, 15], S: [3, 16], Cl: [3, 17], Ar: [3, 18],
  K: [4, 1], Ca: [4, 2], Sc: [4, 3], Ti: [4, 4], V: [4, 5], Cr: [4, 6], Mn: [4, 7], Fe: [4, 8], Co: [4, 9], Ni: [4, 10], Cu: [4, 11], Zn: [4, 12], Ga: [4, 13], Ge: [4, 14], As: [4, 15], Se: [4, 16], Br: [4, 17], Kr: [4, 18],
  Rb: [5, 1], Sr: [5, 2], Y: [5, 3], Zr: [5, 4], Nb: [5, 5], Mo: [5, 6], Tc: [5, 7], Ru: [5, 8], Rh: [5, 9], Pd: [5, 10], Ag: [5, 11], Cd: [5, 12], In: [5, 13], Sn: [5, 14], Sb: [5, 15], Te: [5, 16], I: [5, 17], Xe: [5, 18],
  Cs: [6, 1], Ba: [6, 2], La: [6, 3], Hf: [6, 4], Ta: [6, 5], W: [6, 6], Re: [6, 7], Os: [6, 8], Ir: [6, 9], Pt: [6, 10], Au: [6, 11], Hg: [6, 12], Tl: [6, 13], Pb: [6, 14], Bi: [6, 15], Po: [6, 16], At: [6, 17], Rn: [6, 18],
  Fr: [7, 1], Ra: [7, 2], Ac: [7, 3], Rf: [7, 4], Db: [7, 5], Sg: [7, 6], Bh: [7, 7], Hs: [7, 8], Mt: [7, 9], Ds: [7, 10], Rg: [7, 11], Cn: [7, 12], Nh: [7, 13], Fl: [7, 14], Mc: [7, 15], Lv: [7, 16], Ts: [7, 17], Og: [7, 18]
};

const lanthanides = ['Ce', 'Pr', 'Nd', 'Pm', 'Sm', 'Eu', 'Gd', 'Tb', 'Dy', 'Ho', 'Er', 'Tm', 'Yb', 'Lu'];
const actinides = ['Th', 'Pa', 'U', 'Np', 'Pu', 'Am', 'Cm', 'Bk', 'Cf', 'Es', 'Fm', 'Md', 'No', 'Lr'];
const metalloids = new Set(['B', 'Si', 'Ge', 'As', 'Sb', 'Te']);
const nonmetals = new Set(['H', 'C', 'N', 'O', 'P', 'S', 'Se']);
const postTransition = new Set(['Al', 'Ga', 'In', 'Sn', 'Tl', 'Pb', 'Bi', 'Po', 'Nh', 'Fl', 'Mc', 'Lv']);

function categoryFor(symbol: string, group: number): ElementCategory {
  if (lanthanides.includes(symbol) || symbol === 'La') return 'lanthanide';
  if (actinides.includes(symbol) || symbol === 'Ac') return 'actinide';
  if (symbol === 'H') return 'nonmetal';
  if (group === 1) return 'alkali-metal';
  if (group === 2) return 'alkaline-earth';
  if (group === 17) return 'halogen';
  if (group === 18) return 'noble-gas';
  if (metalloids.has(symbol)) return 'metalloid';
  if (nonmetals.has(symbol)) return 'nonmetal';
  if (postTransition.has(symbol)) return 'post-transition-metal';
  if (group >= 3 && group <= 12) return 'transition-metal';
  return 'unknown';
}

export const periodicElements: PeriodicElement[] = identity.map(([symbol, name], index) => {
  const mainPlacement = placements[symbol];
  const lanthanideIndex = lanthanides.indexOf(symbol);
  const actinideIndex = actinides.indexOf(symbol);
  const period = mainPlacement?.[0] ?? (lanthanideIndex >= 0 ? 6 : 7);
  const group = mainPlacement?.[1] ?? 3;
  const base: PeriodicElement = {
    atomicNumber: index + 1,
    symbol,
    name,
    period,
    group,
    category: categoryFor(symbol, group)
  };
  if (lanthanideIndex >= 0) return { ...base, series: 'lanthanide', seriesIndex: lanthanideIndex };
  if (actinideIndex >= 0) return { ...base, series: 'actinide', seriesIndex: actinideIndex };
  return base;
});

export const periodicBySymbol = new Map(periodicElements.map((element) => [element.symbol, element]));
