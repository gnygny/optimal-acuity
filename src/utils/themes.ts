export type ThemeFamily =
  | 'atelier'
  | 'ocean'
  | 'botanical'
  | 'twilight'
  | 'ember'
  | 'abstract';

export type PlasmaStyle = 'drift' | 'aurora' | 'prism';

export interface ColorThemeDefinition {
  id: string;
  name: string;
  family: ThemeFamily;
  lightAccent: string;
  lightAccentHover: string;
  darkAccent: string;
  darkAccentHover: string;
  plasmaLight: [string, string, string, string];
  plasmaDark: [string, string, string, string];
}

export interface PlasmaSettings {
  enabled: boolean;
  style: PlasmaStyle;
  intensity: number; // 0..100
  speed: number; // 0.3..2.0 multiplier
  paused: boolean;
}

export type TransparencyPreset = 'solid' | 'frosted' | 'crystal' | 'clear';

export interface TransparencySettings {
  enabled: boolean;
  preset: TransparencyPreset;
  canvasOpacity: number; // 0..100 (root background alpha)
  surfaceOpacity: number; // 0..100 (sidebar, header, cards, panels alpha)
  blurPx: number; // 0..28 backdrop blur
  showCheckerPreview: boolean; // show subtle checkerboard behind transparent canvas
}

export const TRANSPARENCY_PRESETS: Record<
  TransparencyPreset,
  Pick<TransparencySettings, 'canvasOpacity' | 'surfaceOpacity' | 'blurPx'>
> = {
  solid: { canvasOpacity: 100, surfaceOpacity: 100, blurPx: 0 },
  frosted: { canvasOpacity: 86, surfaceOpacity: 74, blurPx: 14 },
  crystal: { canvasOpacity: 44, surfaceOpacity: 50, blurPx: 10 },
  clear: { canvasOpacity: 0, surfaceOpacity: 24, blurPx: 6 },
};

export const DEFAULT_THEME_ID = 'pine';

export const DEFAULT_PLASMA_SETTINGS: PlasmaSettings = {
  enabled: true,
  style: 'aurora',
  intensity: 58,
  speed: 1,
  paused: false,
};

export const DEFAULT_TRANSPARENCY_SETTINGS: TransparencySettings = {
  enabled: false,
  preset: 'frosted',
  canvasOpacity: 86,
  surfaceOpacity: 74,
  blurPx: 14,
  showCheckerPreview: true,
};

export const THEME_FAMILY_LABELS: Record<ThemeFamily | 'all', { fr: string; en: string }> = {
  all: { fr: 'Toutes', en: 'All' },
  atelier: { fr: 'Atelier', en: 'Atelier' },
  ocean: { fr: 'Océan', en: 'Ocean' },
  botanical: { fr: 'Botanique', en: 'Botanical' },
  twilight: { fr: 'Crépuscule', en: 'Twilight' },
  ember: { fr: 'Braise', en: 'Ember' },
  abstract: { fr: 'Abstrait', en: 'Abstract' },
};

export const COLOR_THEMES: readonly ColorThemeDefinition[] = [
  // ── 1. Atelier & Earth (8) ───────────────────────────────────────────────
  {
    id: 'pine',
    name: 'Pine',
    family: 'atelier',
    lightAccent: '#2B5F56',
    lightAccentHover: '#224C45',
    darkAccent: '#6CB3A4',
    darkAccentHover: '#84C5B7',
    plasmaLight: ['#9ED2C6', '#E5D3B3', '#B6C9C4', '#D7E5DE'],
    plasmaDark: ['#1E514A', '#2B414D', '#4A4331', '#143330'],
  },
  {
    id: 'sandstone',
    name: 'Sandstone',
    family: 'atelier',
    lightAccent: '#8C5B35',
    lightAccentHover: '#704829',
    darkAccent: '#E0B286',
    darkAccentHover: '#EBC49F',
    plasmaLight: ['#EDD2B4', '#DFB695', '#E8DDD0', '#F0C79C'],
    plasmaDark: ['#5C3C24', '#3D3229', '#6B4E37', '#2B231E'],
  },
  {
    id: 'terracotta',
    name: 'Terracotta',
    family: 'atelier',
    lightAccent: '#A64B34',
    lightAccentHover: '#883D2A',
    darkAccent: '#EB9B82',
    darkAccentHover: '#F2B19C',
    plasmaLight: ['#F0BDA9', '#E6A88E', '#EBD5B8', '#D9B6AB'],
    plasmaDark: ['#6E3122', '#4D2B27', '#6E4934', '#2F1D1B'],
  },
  {
    id: 'ochre',
    name: 'Ochre',
    family: 'atelier',
    lightAccent: '#8F6314',
    lightAccentHover: '#734F10',
    darkAccent: '#E8C068',
    darkAccentHover: '#F0CF85',
    plasmaLight: ['#F3DFA4', '#E6C987', '#D9DFC8', '#F2E5C4'],
    plasmaDark: ['#5E4310', '#403B24', '#6E5120', '#2B2413'],
  },
  {
    id: 'graphite',
    name: 'Graphite',
    family: 'atelier',
    lightAccent: '#3D444E',
    lightAccentHover: '#2D323A',
    darkAccent: '#B5C0CF',
    darkAccentHover: '#CCD4E0',
    plasmaLight: ['#CBD3DE', '#D7D5D0', '#BCC5D1', '#E2E6EC'],
    plasmaDark: ['#2D3542', '#3B3F47', '#242B35', '#1C2027'],
  },
  {
    id: 'walnut',
    name: 'Walnut',
    family: 'atelier',
    lightAccent: '#634332',
    lightAccentHover: '#4E3426',
    darkAccent: '#D3AE96',
    darkAccentHover: '#E0C2AE',
    plasmaLight: ['#DEC6B4', '#CBB3A1', '#E5D9CA', '#D4BFB2'],
    plasmaDark: ['#4A3226', '#332823', '#5C4332', '#261D19'],
  },
  {
    id: 'limestone',
    name: 'Limestone',
    family: 'atelier',
    lightAccent: '#5C5B4D',
    lightAccentHover: '#47463B',
    darkAccent: '#C9C7B2',
    darkAccentHover: '#D8D6C5',
    plasmaLight: ['#DFDECF', '#C9CBB9', '#E6E1D3', '#D4DACB'],
    plasmaDark: ['#3E3E33', '#2E332D', '#4A4738', '#22231E'],
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    family: 'atelier',
    lightAccent: '#23262E',
    lightAccentHover: '#14171D',
    darkAccent: '#DCE2EC',
    darkAccentHover: '#F0F3F8',
    plasmaLight: ['#C7CFD9', '#D6D9E2', '#B7C1CE', '#DEE3EA'],
    plasmaDark: ['#232938', '#303440', '#1B2230', '#14171F'],
  },

  // ── 2. Ocean & Mineral (8) ───────────────────────────────────────────────
  {
    id: 'fjord',
    name: 'Fjord',
    family: 'ocean',
    lightAccent: '#1F5673',
    lightAccentHover: '#18445B',
    darkAccent: '#7CC0E3',
    darkAccentHover: '#96CFEB',
    plasmaLight: ['#A6D4EA', '#C2DBE8', '#B8E0D8', '#D3DDF0'],
    plasmaDark: ['#163D54', '#1F4A59', '#253559', '#112536'],
  },
  {
    id: 'cobalt',
    name: 'Cobalt',
    family: 'ocean',
    lightAccent: '#254AA5',
    lightAccentHover: '#1D3B85',
    darkAccent: '#86AEFF',
    darkAccentHover: '#A3C1FF',
    plasmaLight: ['#B4C9F7', '#C9C6F5', '#A9D6F5', '#D6E0FA'],
    plasmaDark: ['#1A3575', '#28296B', '#14446E', '#111F45'],
  },
  {
    id: 'cerulean',
    name: 'Cerulean',
    family: 'ocean',
    lightAccent: '#0F6B94',
    lightAccentHover: '#0B5576',
    darkAccent: '#6FD1F5',
    darkAccentHover: '#91DCF8',
    plasmaLight: ['#9EE0F7', '#B3D5F5', '#A6E8DD', '#CFEAFA'],
    plasmaDark: ['#0F4866', '#153966', '#125959', '#0B283A'],
  },
  {
    id: 'lagoon',
    name: 'Lagoon',
    family: 'ocean',
    lightAccent: '#0E7278',
    lightAccentHover: '#0A5A5F',
    darkAccent: '#63D6DB',
    darkAccentHover: '#84E0E4',
    plasmaLight: ['#9CE3E6', '#A7DCEB', '#B6E6C8', '#C6EEF0'],
    plasmaDark: ['#0F4D52', '#123F5C', '#16523F', '#0B2D33'],
  },
  {
    id: 'glacier',
    name: 'Glacier',
    family: 'ocean',
    lightAccent: '#2B6280',
    lightAccentHover: '#224E66',
    darkAccent: '#95D4F0',
    darkAccentHover: '#B0E0F5',
    plasmaLight: ['#BDE3F5', '#D1E0F0', '#C3ECEA', '#E2F0F7'],
    plasmaDark: ['#1B445E', '#2A3F59', '#1D4D54', '#132736'],
  },
  {
    id: 'aegean',
    name: 'Aegean',
    family: 'ocean',
    lightAccent: '#1B4B82',
    lightAccentHover: '#143B67',
    darkAccent: '#7CB3F0',
    darkAccentHover: '#98C4F5',
    plasmaLight: ['#A8CCF5', '#BBD8F0', '#B3C8EB', '#D4E4F7'],
    plasmaDark: ['#163761', '#1D466E', '#282F63', '#10213D'],
  },
  {
    id: 'petrol',
    name: 'Petrol',
    family: 'ocean',
    lightAccent: '#1A525E',
    lightAccentHover: '#133F49',
    darkAccent: '#6DC0CC',
    darkAccentHover: '#8ACED8',
    plasmaLight: ['#9ECBD4', '#B5CBD4', '#A2D4C6', '#D1E3E6'],
    plasmaDark: ['#133B45', '#1F3A47', '#17473E', '#0E242B'],
  },
  {
    id: 'abyss',
    name: 'Abyss',
    family: 'ocean',
    lightAccent: '#1E3459',
    lightAccentHover: '#162744',
    darkAccent: '#8DA9DE',
    darkAccentHover: '#A8BFE8',
    plasmaLight: ['#AEBFDF', '#C4C2E0', '#A3C5DB', '#D4DCEF'],
    plasmaDark: ['#162647', '#26214A', '#13354C', '#0E172E'],
  },

  // ── 3. Botanical & Forest (8) ────────────────────────────────────────────
  {
    id: 'fern',
    name: 'Fern',
    family: 'botanical',
    lightAccent: '#2F683E',
    lightAccentHover: '#245230',
    darkAccent: '#7FD192',
    darkAccentHover: '#9ADEAA',
    plasmaLight: ['#AEDEC0', '#C9E3B6', '#A7D6C8', '#D8ECD8'],
    plasmaDark: ['#1C4B2A', '#2D4F24', '#17473B', '#112B1B'],
  },
  {
    id: 'matcha',
    name: 'Matcha',
    family: 'botanical',
    lightAccent: '#526B2B',
    lightAccentHover: '#415522',
    darkAccent: '#B5D67C',
    darkAccentHover: '#C6E099',
    plasmaLight: ['#CFE3AE', '#DCE5B8', '#B8DBB8', '#EAEED4'],
    plasmaDark: ['#354A19', '#4A4E1E', '#214526', '#1F2B11'],
  },
  {
    id: 'emerald',
    name: 'Emerald',
    family: 'botanical',
    lightAccent: '#0F6F52',
    lightAccentHover: '#0B5740',
    darkAccent: '#63DBB2',
    darkAccentHover: '#84E4C3',
    plasmaLight: ['#9CE6CC', '#B2E8B8', '#A1DCE0', '#CCF0E3'],
    plasmaDark: ['#0F4F3C', '#16522C', '#104554', '#0B2E24'],
  },
  {
    id: 'sage',
    name: 'Sage',
    family: 'botanical',
    lightAccent: '#486352',
    lightAccentHover: '#384E40',
    darkAccent: '#A5C9B2',
    darkAccentHover: '#BAD6C4',
    plasmaLight: ['#C3DACB', '#CFD9C3', '#B8D4CE', '#E0EAE2'],
    plasmaDark: ['#2F4538', '#3B4530', '#25403B', '#1C2922'],
  },
  {
    id: 'olive',
    name: 'Olive',
    family: 'botanical',
    lightAccent: '#595E26',
    lightAccentHover: '#464A1E',
    darkAccent: '#C9CF7A',
    darkAccentHover: '#D6DB97',
    plasmaLight: ['#D9DEC0', '#E3D9B0', '#C4D4B0', '#EAEBD6'],
    plasmaDark: ['#3C4018', '#4F421D', '#2B3B1E', '#222610'],
  },
  {
    id: 'jade',
    name: 'Jade',
    family: 'botanical',
    lightAccent: '#1D6B5F',
    lightAccentHover: '#16544A',
    darkAccent: '#70D6C5',
    darkAccentHover: '#8FE0D2',
    plasmaLight: ['#A3E0D6', '#B3DCE6', '#B0E0C4', '#D1EFEA'],
    plasmaDark: ['#134A42', '#174254', '#1A4F33', '#0D2B27'],
  },
  {
    id: 'spruce',
    name: 'Spruce',
    family: 'botanical',
    lightAccent: '#1E594F',
    lightAccentHover: '#16453D',
    darkAccent: '#78C7B8',
    darkAccentHover: '#94D4C8',
    plasmaLight: ['#A8D6CC', '#B8CFD6', '#B5D9C0', '#D4E6E1'],
    plasmaDark: ['#164039', '#1D3947', '#1C452B', '#0E2623'],
  },
  {
    id: 'mint',
    name: 'Mint',
    family: 'botanical',
    lightAccent: '#137563',
    lightAccentHover: '#0F5C4E',
    darkAccent: '#6CE3CC',
    darkAccentHover: '#8CEAD7',
    plasmaLight: ['#A1ECDD', '#B8EBD0', '#AEE0F0', '#D4F5EE'],
    plasmaDark: ['#114F43', '#155237', '#12465C', '#0C2E28'],
  },

  // ── 4. Twilight & Violet (8) ─────────────────────────────────────────────
  {
    id: 'indigo',
    name: 'Indigo',
    family: 'twilight',
    lightAccent: '#3C3A9E',
    lightAccentHover: '#2E2D7D',
    darkAccent: '#A19EFF',
    darkAccentHover: '#B9B7FF',
    plasmaLight: ['#C0BFF7', '#D6BDF5', '#B0CCF5', '#DFDFFA'],
    plasmaDark: ['#29276E', '#40246B', '#1C356E', '#171640'],
  },
  {
    id: 'iris',
    name: 'Iris',
    family: 'twilight',
    lightAccent: '#5838A8',
    lightAccentHover: '#452B85',
    darkAccent: '#B79EFF',
    darkAccentHover: '#CBB8FF',
    plasmaLight: ['#CBBFF7', '#E3C0F5', '#B8CBF5', '#E4DFFA'],
    plasmaDark: ['#3B2473', '#52246E', '#21356B', '#211542'],
  },
  {
    id: 'plum',
    name: 'Plum',
    family: 'twilight',
    lightAccent: '#732F64',
    lightAccentHover: '#59244E',
    darkAccent: '#E397D0',
    darkAccentHover: '#ECB0DD',
    plasmaLight: ['#E8BDD9', '#D6C0F0', '#F0C7CF', '#EFDFEC'],
    plasmaDark: ['#521F46', '#3E225E', '#5C2637', '#2E1328'],
  },
  {
    id: 'orchid',
    name: 'Orchid',
    family: 'twilight',
    lightAccent: '#862E8A',
    lightAccentHover: '#6B236E',
    darkAccent: '#EC99F0',
    darkAccentHover: '#F2B2F5',
    plasmaLight: ['#EBC0F0', '#D9C0F7', '#F5C4D8', '#F2DDF5'],
    plasmaDark: ['#5E1E61', '#42206B', '#662447', '#331236'],
  },
  {
    id: 'amethyst',
    name: 'Amethyst',
    family: 'twilight',
    lightAccent: '#6A3299',
    lightAccentHover: '#532678',
    darkAccent: '#CA9BFF',
    darkAccentHover: '#D8B5FF',
    plasmaLight: ['#D9C0F5', '#EBC0EC', '#BFC9F5', '#E9DFF7'],
    plasmaDark: ['#49216B', '#5E2466', '#26316B', '#28143D'],
  },
  {
    id: 'dusk',
    name: 'Dusk',
    family: 'twilight',
    lightAccent: '#484878',
    lightAccentHover: '#37375E',
    darkAccent: '#B2B2E8',
    darkAccentHover: '#C6C6F0',
    plasmaLight: ['#C7C7E8', '#DBC7E3', '#BFCFE8', '#E0E0F0'],
    plasmaDark: ['#313159', '#452E52', '#263B59', '#1D1D36'],
  },
  {
    id: 'mulberry',
    name: 'Mulberry',
    family: 'twilight',
    lightAccent: '#70294C',
    lightAccentHover: '#571F3B',
    darkAccent: '#E38FB8',
    darkAccentHover: '#ECAACA',
    plasmaLight: ['#E8BCCF', '#DAC0EB', '#F0C7BF', '#F0DFE6'],
    plasmaDark: ['#521C36', '#3F2157', '#5E2B2B', '#2E1120'],
  },
  {
    id: 'wisteria',
    name: 'Wisteria',
    family: 'twilight',
    lightAccent: '#5C4B8A',
    lightAccentHover: '#483A6E',
    darkAccent: '#C3B4F0',
    darkAccentHover: '#D3C7F5',
    plasmaLight: ['#D3CAF0', '#E3C9EB', '#C4D4F0', '#E8E3F5'],
    plasmaDark: ['#3F3263', '#4E2F5E', '#2A3B63', '#241D38'],
  },

  // ── 5. Ember & Solar (8) ─────────────────────────────────────────────────
  {
    id: 'crimson',
    name: 'Crimson',
    family: 'ember',
    lightAccent: '#9E2339',
    lightAccentHover: '#7E1B2D',
    darkAccent: '#F28A9B',
    darkAccentHover: '#F6A6B3',
    plasmaLight: ['#F2BAC4', '#EBC0DF', '#F5CDB5', '#F7DFE3'],
    plasmaDark: ['#6B1626', '#541E45', '#6E3622', '#380E17'],
  },
  {
    id: 'coral',
    name: 'Coral',
    family: 'ember',
    lightAccent: '#B54032',
    lightAccentHover: '#913226',
    darkAccent: '#F59B8E',
    darkAccentHover: '#F8B2A8',
    plasmaLight: ['#F7C1B8', '#F5CEB0', '#F0B8CD', '#FAE1DC'],
    plasmaDark: ['#73281F', '#6B3D20', '#63213D', '#3B1612'],
  },
  {
    id: 'vermilion',
    name: 'Vermilion',
    family: 'ember',
    lightAccent: '#B03A1E',
    lightAccentHover: '#8E2E17',
    darkAccent: '#F59573',
    darkAccentHover: '#F8AD92',
    plasmaLight: ['#F5C0A8', '#F7D2A3', '#F0B6C2', '#FAE3D7'],
    plasmaDark: ['#732512', '#6B4214', '#612232', '#3B150B'],
  },
  {
    id: 'copper',
    name: 'Copper',
    family: 'ember',
    lightAccent: '#964926',
    lightAccentHover: '#78391D',
    darkAccent: '#E8A17A',
    darkAccentHover: '#F0B697',
    plasmaLight: ['#F0C6AD', '#EBD4B0', '#E0B8B8', '#F5E3D7'],
    plasmaDark: ['#663018', '#59421E', '#542A2D', '#331A0F'],
  },
  {
    id: 'rosewood',
    name: 'Rosewood',
    family: 'ember',
    lightAccent: '#8F334B',
    lightAccentHover: '#72283B',
    darkAccent: '#EB96AC',
    darkAccentHover: '#F2AFC0',
    plasmaLight: ['#F0C0CC', '#E6C2DE', '#F0CBC0', '#F5DFE5'],
    plasmaDark: ['#612132', '#4F244A', '#613329', '#33131C'],
  },
  {
    id: 'garnet',
    name: 'Garnet',
    family: 'ember',
    lightAccent: '#7D1E2E',
    lightAccentHover: '#611623',
    darkAccent: '#E08493',
    darkAccentHover: '#EA9EA9',
    plasmaLight: ['#E6B3BC', '#DBB8CE', '#E8C3B3', '#F0D8DC'],
    plasmaDark: ['#571420', '#4A1B3B', '#592F20', '#2E0C13'],
  },
  {
    id: 'marigold',
    name: 'Marigold',
    family: 'ember',
    lightAccent: '#9C550E',
    lightAccentHover: '#7D430A',
    darkAccent: '#F5B867',
    darkAccentHover: '#F8CA8C',
    plasmaLight: ['#F7D9A6', '#F5C4A6', '#EAE3B8', '#FAEAD2'],
    plasmaDark: ['#66380A', '#662F18', '#4F4619', '#361E07'],
  },
  {
    id: 'magenta',
    name: 'Magenta',
    family: 'ember',
    lightAccent: '#9E1E63',
    lightAccentHover: '#7D174E',
    darkAccent: '#F285BF',
    darkAccentHover: '#F6A1CE',
    plasmaLight: ['#F5B5D6', '#DEC0F5', '#F7C2BD', '#FADEEB'],
    plasmaDark: ['#6B1343', '#491E6B', '#6E2631', '#380C24'],
  },

  // ── 6. Abstract & Kinetic (20) ───────────────────────────────────────────
  {
    id: 'chroma_veil',
    name: 'Chroma Veil',
    family: 'abstract',
    lightAccent: '#1D5E6B',
    lightAccentHover: '#154954',
    darkAccent: '#78D0DE',
    darkAccentHover: '#96DCE8',
    plasmaLight: ['#9AD9E0', '#F0C0D8', '#F2D8A8', '#C6CEF5'],
    plasmaDark: ['#134454', '#572245', '#5C431C', '#242A5E'],
  },
  {
    id: 'prism_drift',
    name: 'Prism Drift',
    family: 'abstract',
    lightAccent: '#3948A8',
    lightAccentHover: '#2B3785',
    darkAccent: '#9AA8FF',
    darkAccentHover: '#B5C0FF',
    plasmaLight: ['#A6DDF7', '#D2BAFA', '#F7BEA8', '#F2E2AD'],
    plasmaDark: ['#143B5E', '#3E226E', '#63292E', '#4F3E18'],
  },
  {
    id: 'bauhaus_echo',
    name: 'Bauhaus Echo',
    family: 'abstract',
    lightAccent: '#1E438A',
    lightAccentHover: '#16336B',
    darkAccent: '#82B0FF',
    darkAccentHover: '#A3C4FF',
    plasmaLight: ['#B3CBF7', '#F2B8A8', '#F2DDA0', '#EAE2D3'],
    plasmaDark: ['#162F66', '#662620', '#5E4716', '#2B2520'],
  },
  {
    id: 'vapor_marble',
    name: 'Vapor Marble',
    family: 'abstract',
    lightAccent: '#6E447A',
    lightAccentHover: '#54335E',
    darkAccent: '#D9A8E6',
    darkAccentHover: '#E6C2F0',
    plasmaLight: ['#F2C6DA', '#B6E6DA', '#D6C2F5', '#E8E4F0'],
    plasmaDark: ['#592647', '#184A45', '#3B2861', '#23202E'],
  },
  {
    id: 'glass_mirage',
    name: 'Glass Mirage',
    family: 'abstract',
    lightAccent: '#23666D',
    lightAccentHover: '#1A4E54',
    darkAccent: '#80D4DB',
    darkAccentHover: '#9FE0E6',
    plasmaLight: ['#B0E6EB', '#EED8C0', '#C4D0DE', '#EDF2F5'],
    plasmaDark: ['#16474D', '#543F2C', '#24303D', '#182126'],
  },
  {
    id: 'solstice_arc',
    name: 'Solstice Arc',
    family: 'abstract',
    lightAccent: '#A64628',
    lightAccentHover: '#85361E',
    darkAccent: '#FA9F7A',
    darkAccentHover: '#FCB69A',
    plasmaLight: ['#F7D59C', '#F7B89C', '#D8B4E8', '#FAE8D7'],
    plasmaDark: ['#634014', '#6E2A1A', '#4D235C', '#331A17'],
  },
  {
    id: 'neon_silk',
    name: 'Neon Silk',
    family: 'abstract',
    lightAccent: '#6424A6',
    lightAccentHover: '#4D1B82',
    darkAccent: '#C994FF',
    darkAccentHover: '#DAB5FF',
    plasmaLight: ['#CBB8FF', '#F7B0E0', '#A1E3F7', '#F0D4FA'],
    plasmaDark: ['#321A6E', '#6B1852', '#124666', '#261445'],
  },
  {
    id: 'spectral_ink',
    name: 'Spectral Ink',
    family: 'abstract',
    lightAccent: '#1E4D59',
    lightAccentHover: '#153A42',
    darkAccent: '#74C7D9',
    darkAccentHover: '#93D6E6',
    plasmaLight: ['#A6D2D9', '#D6E8A6', '#BAC4F0', '#DCE6EB'],
    plasmaDark: ['#143842', '#374A1C', '#212B5E', '#132029'],
  },
  {
    id: 'liquid_quartz',
    name: 'Liquid Quartz',
    family: 'abstract',
    lightAccent: '#8A4763',
    lightAccentHover: '#6B364C',
    darkAccent: '#E8A5C1',
    darkAccentHover: '#F0BED3',
    plasmaLight: ['#F5CADB', '#C9E6F2', '#DFCCF5', '#F7F0F2'],
    plasmaDark: ['#5C243D', '#1F3F52', '#42285E', '#291D26'],
  },
  {
    id: 'opal_vortex',
    name: 'Opal Vortex',
    family: 'abstract',
    lightAccent: '#1E6966',
    lightAccentHover: '#16524F',
    darkAccent: '#7AE0DC',
    darkAccentHover: '#99EBE8',
    plasmaLight: ['#A6EBD6', '#B3D9FA', '#F7CEB8', '#DEC8F5'],
    plasmaDark: ['#144F40', '#183C66', '#613426', '#3C225E'],
  },
  {
    id: 'meridian_fog',
    name: 'Meridian Fog',
    family: 'abstract',
    lightAccent: '#39556E',
    lightAccentHover: '#2B4154',
    darkAccent: '#99BDD9',
    darkAccentHover: '#B5D0E6',
    plasmaLight: ['#BDD4E6', '#C9DBCE', '#E8DAC4', '#DFE5EB'],
    plasmaDark: ['#20354A', '#263D31', '#4A3D29', '#1B2229'],
  },
  {
    id: 'fracture_gold',
    name: 'Fracture Gold',
    family: 'abstract',
    lightAccent: '#855E17',
    lightAccentHover: '#694911',
    darkAccent: '#E8C26A',
    darkAccentHover: '#F0D28B',
    plasmaLight: ['#F2DFA4', '#A8C9C9', '#E0BE9C', '#EFE9DC'],
    plasmaDark: ['#593E12', '#173E42', '#4F321E', '#242018'],
  },
  {
    id: 'velvet_static',
    name: 'Velvet Static',
    family: 'abstract',
    lightAccent: '#73294D',
    lightAccentHover: '#591F3C',
    darkAccent: '#E691BA',
    darkAccentHover: '#F0AECE',
    plasmaLight: ['#E6BAD4', '#F0B6BE', '#A8CFD4', '#D6CCE8'],
    plasmaDark: ['#4D1A3B', '#5E1E2B', '#174047', '#292040'],
  },
  {
    id: 'chromatic_dust',
    name: 'Chromatic Dust',
    family: 'abstract',
    lightAccent: '#8F5040',
    lightAccentHover: '#703D31',
    darkAccent: '#EBAC9B',
    darkAccentHover: '#F2C3B6',
    plasmaLight: ['#F5CBB5', '#C7CCF5', '#C2DEC9', '#F0EBE6'],
    plasmaDark: ['#5E3024', '#262B5C', '#24402E', '#2B2421'],
  },
  {
    id: 'lumen_fold',
    name: 'Lumen Fold',
    family: 'abstract',
    lightAccent: '#234C8A',
    lightAccentHover: '#1A3B6B',
    darkAccent: '#85B3F5',
    darkAccentHover: '#A4C6F7',
    plasmaLight: ['#F5D69E', '#A8C7F5', '#A8E0CC', '#F2EFE8'],
    plasmaDark: ['#5C4212', '#173466', '#164A3B', '#212224'],
  },
  {
    id: 'aura_matrix',
    name: 'Aura Matrix',
    family: 'abstract',
    lightAccent: '#0F6B5D',
    lightAccentHover: '#0A5247',
    darkAccent: '#63DBC7',
    darkAccentHover: '#84E6D5',
    plasmaLight: ['#9CE8D4', '#A8E0F5', '#CFC0FA', '#DDF5F0'],
    plasmaDark: ['#0F4D3F', '#12405C', '#382266', '#0D2B2A'],
  },
  {
    id: 'monolith_mist',
    name: 'Monolith Mist',
    family: 'abstract',
    lightAccent: '#3D4C4A',
    lightAccentHover: '#2E3A38',
    darkAccent: '#A6C2BD',
    darkAccentHover: '#BFD4D0',
    plasmaLight: ['#C7D4D1', '#C8DCD4', '#DCD5CB', '#E4EAE9'],
    plasmaDark: ['#24302F', '#223630', '#3B342B', '#181E1E'],
  },
  {
    id: 'halcyon_wave',
    name: 'Halcyon Wave',
    family: 'abstract',
    lightAccent: '#14628A',
    lightAccentHover: '#0F4B6B',
    darkAccent: '#70CCF5',
    darkAccentHover: '#94DAF8',
    plasmaLight: ['#A3DDF7', '#9EEBD9', '#F7EAB2', '#CFEFF5'],
    plasmaDark: ['#104261', '#114F44', '#544619', '#0D2A36'],
  },
  {
    id: 'iridescent_ash',
    name: 'Iridescent Ash',
    family: 'abstract',
    lightAccent: '#52495E',
    lightAccentHover: '#3F384A',
    darkAccent: '#C9BBD9',
    darkAccentHover: '#D8CEE6',
    plasmaLight: ['#D1CDD9', '#EAC4D4', '#B5DAD9', '#E6E8ED'],
    plasmaDark: ['#2D2938', '#4F293B', '#1E4042', '#1C1E24'],
  },
  {
    id: 'zenith_bloom',
    name: 'Zenith Bloom',
    family: 'abstract',
    lightAccent: '#692E8C',
    lightAccentHover: '#51226E',
    darkAccent: '#D199F2',
    darkAccentHover: '#DEB5F7',
    plasmaLight: ['#D8B8FA', '#F5B5CA', '#F7D89C', '#F7E1EC'],
    plasmaDark: ['#421B63', '#661D3B', '#614212', '#2B1436'],
  },
];

export function getThemeById(id: string | undefined | null): ColorThemeDefinition {
  if (!id) return COLOR_THEMES[0];
  return COLOR_THEMES.find((t) => t.id === id) ?? COLOR_THEMES[0];
}

export function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [43, 95, 86];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgbTuple(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Picks a WCAG-legible foreground color (#FFFFFF or #0F1012) for text/icons rendered on `bgHex`.
 */
export function contrastForeground(bgHex: string): '#FFFFFF' | '#0F1012' {
  const lum = relativeLuminance(bgHex);
  // Contrast vs white = 1.05 / (lum + 0.05); vs #0F1012 (~0.0055) = (lum + 0.05) / 0.0555
  const contrastWhite = 1.05 / (lum + 0.05);
  const contrastDark = (lum + 0.05) / 0.0555;
  return contrastWhite >= contrastDark ? '#FFFFFF' : '#0F1012';
}

export function filterThemes(
  themes: readonly ColorThemeDefinition[],
  family: ThemeFamily | 'all',
  query: string
): ColorThemeDefinition[] {
  const q = query.trim().toLowerCase();
  return themes.filter((theme) => {
    if (family !== 'all' && theme.family !== family) return false;
    if (!q) return true;
    return (
      theme.name.toLowerCase().includes(q) ||
      theme.id.toLowerCase().includes(q) ||
      theme.family.toLowerCase().includes(q) ||
      THEME_FAMILY_LABELS[theme.family].fr.toLowerCase().includes(q) ||
      THEME_FAMILY_LABELS[theme.family].en.toLowerCase().includes(q)
    );
  });
}

export function sanitizePlasmaSettings(raw: unknown): PlasmaSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PLASMA_SETTINGS };
  const obj = raw as Partial<PlasmaSettings>;
  const validStyles: PlasmaStyle[] = ['drift', 'aurora', 'prism'];
  const style = obj.style && validStyles.includes(obj.style) ? obj.style : DEFAULT_PLASMA_SETTINGS.style;
  const intensity =
    typeof obj.intensity === 'number' && Number.isFinite(obj.intensity)
      ? Math.max(0, Math.min(100, Math.round(obj.intensity)))
      : DEFAULT_PLASMA_SETTINGS.intensity;
  const speed =
    typeof obj.speed === 'number' && Number.isFinite(obj.speed)
      ? Math.max(0.3, Math.min(2, Number(obj.speed.toFixed(2))))
      : DEFAULT_PLASMA_SETTINGS.speed;
  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_PLASMA_SETTINGS.enabled,
    style,
    intensity,
    speed,
    paused: typeof obj.paused === 'boolean' ? obj.paused : DEFAULT_PLASMA_SETTINGS.paused,
  };
}

export function sanitizeTransparencySettings(raw: unknown): TransparencySettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_TRANSPARENCY_SETTINGS };
  const obj = raw as Partial<TransparencySettings>;
  const validPresets: TransparencyPreset[] = ['solid', 'frosted', 'crystal', 'clear'];
  const preset =
    obj.preset && validPresets.includes(obj.preset)
      ? obj.preset
      : DEFAULT_TRANSPARENCY_SETTINGS.preset;
  const clampPct = (val: unknown, fallback: number) =>
    typeof val === 'number' && Number.isFinite(val)
      ? Math.max(0, Math.min(100, Math.round(val)))
      : fallback;
  const blurPx =
    typeof obj.blurPx === 'number' && Number.isFinite(obj.blurPx)
      ? Math.max(0, Math.min(28, Math.round(obj.blurPx)))
      : DEFAULT_TRANSPARENCY_SETTINGS.blurPx;
  return {
    enabled:
      typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_TRANSPARENCY_SETTINGS.enabled,
    preset,
    canvasOpacity: clampPct(obj.canvasOpacity, DEFAULT_TRANSPARENCY_SETTINGS.canvasOpacity),
    surfaceOpacity: clampPct(obj.surfaceOpacity, DEFAULT_TRANSPARENCY_SETTINGS.surfaceOpacity),
    blurPx,
    showCheckerPreview:
      typeof obj.showCheckerPreview === 'boolean'
        ? obj.showCheckerPreview
        : DEFAULT_TRANSPARENCY_SETTINGS.showCheckerPreview,
  };
}

export function buildThemeCssVars(
  theme: ColorThemeDefinition,
  darkMode: boolean,
  plasma: PlasmaSettings,
  transparency: TransparencySettings = DEFAULT_TRANSPARENCY_SETTINGS
): Record<string, string> {
  const accent = darkMode ? theme.darkAccent : theme.lightAccent;
  const accentHover = darkMode ? theme.darkAccentHover : theme.lightAccentHover;
  const accentFg = contrastForeground(accent);
  const [r, g, b] = hexToRgbTuple(accent);
  const [c1, c2, c3, c4] = darkMode ? theme.plasmaDark : theme.plasmaLight;

  // Map 0..100 slider to a calibrated opacity range so both light and dark modes stay crisp & legible
  const maxOpacity = darkMode ? 0.92 : 0.78;
  const opacity = plasma.enabled ? Number(((plasma.intensity / 100) * maxOpacity).toFixed(3)) : 0;
  const cycleSeconds = Number((26 / Math.max(0.3, plasma.speed)).toFixed(2));

  // Surface & canvas opacity (used for customizable transparent background / frosted glass)
  const canvasAlpha = transparency.enabled
    ? Number((transparency.canvasOpacity / 100).toFixed(3))
    : 1;
  const surfaceAlpha = transparency.enabled
    ? Number((transparency.surfaceOpacity / 100).toFixed(3))
    : plasma.enabled
      ? darkMode
        ? 0.76
        : 0.82
      : 1;
  const cardAlpha = transparency.enabled
    ? Number(Math.min(1, surfaceAlpha + 0.04).toFixed(3))
    : surfaceAlpha;
  const drawerAlpha = transparency.enabled
    ? Number(Math.max(surfaceAlpha, Math.min(0.92, surfaceAlpha + 0.14)).toFixed(3))
    : 0.88;
  const blurPx = transparency.enabled ? transparency.blurPx : plasma.enabled ? 12 : 0;

  const baseRgb = darkMode ? '15, 16, 18' : '246, 245, 241';
  const sidebarRgb = darkMode ? '20, 22, 25' : '239, 236, 230';
  const surfaceRgb = darkMode ? '20, 22, 25' : '255, 255, 255';
  const panelRgb = darkMode ? '20, 23, 29' : '255, 255, 255';

  return {
    '--theme-accent': accent,
    '--theme-accent-hover': accentHover,
    '--theme-accent-fg': accentFg,
    '--theme-accent-rgb': `${r}, ${g}, ${b}`,
    '--plasma-c1': c1,
    '--plasma-c2': c2,
    '--plasma-c3': c3,
    '--plasma-c4': c4,
    '--plasma-opacity': String(opacity),
    '--plasma-duration': `${cycleSeconds}s`,
    '--app-canvas-bg': `rgba(${baseRgb}, ${canvasAlpha})`,
    '--app-header-bg': `rgba(${baseRgb}, ${surfaceAlpha})`,
    '--app-sidebar-bg': `rgba(${sidebarRgb}, ${surfaceAlpha})`,
    '--app-card-bg': `rgba(${surfaceRgb}, ${cardAlpha})`,
    '--app-surface-bg': `rgba(${panelRgb}, ${surfaceAlpha})`,
    '--app-drawer-bg': `rgba(${surfaceRgb}, ${drawerAlpha})`,
    '--app-surface-blur': `${blurPx}px`,
  };
}

export function buildPlasmaPreviewGradient(
  theme: ColorThemeDefinition,
  darkMode: boolean
): string {
  const [c1, c2, c3, c4] = darkMode ? theme.plasmaDark : theme.plasmaLight;
  const accent = darkMode ? theme.darkAccent : theme.lightAccent;
  return [
    `radial-gradient(ellipse 78% 72% at 16% 18%, ${accent} 0%, color-mix(in oklab, ${accent} 58%, transparent) 26%, color-mix(in oklab, ${accent} 22%, transparent) 52%, transparent 78%)`,
    `radial-gradient(ellipse 74% 68% at 84% 24%, ${c2} 0%, color-mix(in oklab, ${c2} 62%, transparent) 28%, color-mix(in oklab, ${c2} 24%, transparent) 56%, transparent 82%)`,
    `radial-gradient(ellipse 80% 70% at 36% 88%, ${c3} 0%, color-mix(in oklab, ${c3} 60%, transparent) 30%, color-mix(in oklab, ${c3} 22%, transparent) 58%, transparent 84%)`,
    `radial-gradient(ellipse 72% 66% at 86% 86%, ${c1} 0%, color-mix(in oklab, ${c1} 58%, transparent) 28%, color-mix(in oklab, ${c1} 20%, transparent) 54%, transparent 80%)`,
    `linear-gradient(135deg, ${c4} 0%, color-mix(in oklab, ${c4} 55%, ${c1}) 50%, ${c2} 100%)`,
  ].join(', ');
}
