export type MasonryStyleId =
  | 'editorial'
  | 'justified'
  | 'compact'
  | 'gallery'
  | 'polaroid'
  | 'ribbon'
  | 'spotlight'
  | 'staggered'
  | 'minimal'
  | 'mosaic';

export interface MasonryStyleDefinition {
  id: MasonryStyleId;
  nameFr: string;
  nameEn: string;
  descFr: string;
  descEn: string;
  gapPx: number;
  cardPaddingClass: string;
  cardRadiusClass: string;
  showShadow: boolean;
  /** Compact wireframe block specs (flex basis %, height px) for Settings preview */
  previewTiles: { w: number; h: number }[];
}

export const DEFAULT_MASONRY_STYLE: MasonryStyleId = 'editorial';

export const MASONRY_STYLES: MasonryStyleDefinition[] = [
  {
    id: 'editorial',
    nameFr: 'Éditorial',
    nameEn: 'Editorial',
    descFr: 'Rythme magazine équilibré, espacement généreux',
    descEn: 'Balanced magazine rhythm with generous gaps',
    gapPx: 16,
    cardPaddingClass: '',
    cardRadiusClass: 'rounded-lg',
    showShadow: true,
    previewTiles: [
      { w: 31, h: 20 },
      { w: 31, h: 14 },
      { w: 31, h: 18 },
      { w: 47, h: 14 },
      { w: 47, h: 16 },
    ],
  },
  {
    id: 'justified',
    nameFr: 'Flex Justifié',
    nameEn: 'Justified Flex',
    descFr: 'Lignes fluides qui remplissent toute la largeur',
    descEn: 'Fluid flex rows stretching edge-to-edge',
    gapPx: 10,
    cardPaddingClass: '',
    cardRadiusClass: 'rounded-md',
    showShadow: false,
    previewTiles: [
      { w: 38, h: 15 },
      { w: 26, h: 15 },
      { w: 28, h: 15 },
      { w: 54, h: 15 },
      { w: 40, h: 15 },
    ],
  },
  {
    id: 'compact',
    nameFr: 'Mur Compact',
    nameEn: 'Compact Wall',
    descFr: 'Gouttières serrées 6 px, densité maximale',
    descEn: 'Tight 6px gutters for high density',
    gapPx: 6,
    cardPaddingClass: '',
    cardRadiusClass: 'rounded',
    showShadow: false,
    previewTiles: [
      { w: 22, h: 16 },
      { w: 22, h: 12 },
      { w: 22, h: 16 },
      { w: 22, h: 14 },
      { w: 22, h: 14 },
      { w: 22, h: 14 },
      { w: 22, h: 14 },
      { w: 22, h: 14 },
    ],
  },
  {
    id: 'gallery',
    nameFr: 'Cadre Galerie',
    nameEn: 'Gallery Frame',
    descFr: 'Marges passe-partout façon musée',
    descEn: 'Museum whitespace with matted cards',
    gapPx: 22,
    cardPaddingClass: 'p-2.5',
    cardRadiusClass: 'rounded-sm',
    showShadow: true,
    previewTiles: [
      { w: 44, h: 16 },
      { w: 44, h: 16 },
      { w: 44, h: 16 },
      { w: 44, h: 16 },
    ],
  },
  {
    id: 'polaroid',
    nameFr: 'Pile Polaroid',
    nameEn: 'Polaroid Stack',
    descFr: 'Bordure basse épaisse et légère inclinaison',
    descEn: 'Thick lower border with subtle alternating tilt',
    gapPx: 18,
    cardPaddingClass: 'p-2 pb-4',
    cardRadiusClass: 'rounded-[3px]',
    showShadow: true,
    previewTiles: [
      { w: 29, h: 18 },
      { w: 29, h: 18 },
      { w: 29, h: 18 },
      { w: 29, h: 14 },
      { w: 29, h: 14 },
    ],
  },
  {
    id: 'ribbon',
    nameFr: 'Ruban Large',
    nameEn: 'Wide Ribbon',
    descFr: 'Lignes panoramiques orientées paysage',
    descEn: 'Panoramic landscape-biased flex rows',
    gapPx: 12,
    cardPaddingClass: '',
    cardRadiusClass: 'rounded-lg',
    showShadow: true,
    previewTiles: [
      { w: 48, h: 12 },
      { w: 48, h: 12 },
      { w: 98, h: 11 },
      { w: 48, h: 11 },
      { w: 48, h: 11 },
    ],
  },
  {
    id: 'spotlight',
    nameFr: 'Mise en Avant',
    nameEn: 'Spotlight Hero',
    descFr: 'Première carte large, flux flexible ensuite',
    descEn: 'First card featured wide, rest flow flexibly',
    gapPx: 14,
    cardPaddingClass: '',
    cardRadiusClass: 'rounded-xl',
    showShadow: true,
    previewTiles: [
      { w: 62, h: 20 },
      { w: 34, h: 20 },
      { w: 31, h: 13 },
      { w: 31, h: 13 },
      { w: 31, h: 13 },
    ],
  },
  {
    id: 'staggered',
    nameFr: 'Vague Décalée',
    nameEn: 'Staggered Wave',
    descFr: 'Décalage vertical alterné façon planche contact',
    descEn: 'Alternating vertical offsets for dynamic flow',
    gapPx: 16,
    cardPaddingClass: '',
    cardRadiusClass: 'rounded-xl',
    showShadow: true,
    previewTiles: [
      { w: 30, h: 18 },
      { w: 30, h: 13 },
      { w: 30, h: 18 },
      { w: 30, h: 13 },
      { w: 30, h: 18 },
      { w: 30, h: 13 },
    ],
  },
  {
    id: 'minimal',
    nameFr: 'Sans Bordure',
    nameEn: 'Borderless',
    descFr: 'Œuvres bord à bord, gouttières 4 px',
    descEn: 'Edge-to-edge frameless artwork, 4px gutters',
    gapPx: 4,
    cardPaddingClass: '',
    cardRadiusClass: 'rounded-none',
    showShadow: false,
    previewTiles: [
      { w: 32, h: 17 },
      { w: 32, h: 17 },
      { w: 32, h: 17 },
      { w: 49, h: 16 },
      { w: 49, h: 16 },
    ],
  },
  {
    id: 'mosaic',
    nameFr: 'Mosaïque Mix',
    nameEn: 'Mosaic Mix',
    descFr: 'Tuiles de tailles variées style collage libre',
    descEn: 'Varied flex-basis collage tiles',
    gapPx: 10,
    cardPaddingClass: '',
    cardRadiusClass: 'rounded-lg',
    showShadow: true,
    previewTiles: [
      { w: 52, h: 16 },
      { w: 22, h: 16 },
      { w: 20, h: 16 },
      { w: 24, h: 15 },
      { w: 48, h: 15 },
      { w: 22, h: 15 },
    ],
  },
];

export function sanitizeMasonryStyle(raw: unknown): MasonryStyleId {
  if (typeof raw === 'string' && MASONRY_STYLES.some((s) => s.id === raw)) {
    return raw as MasonryStyleId;
  }
  return DEFAULT_MASONRY_STYLE;
}

export function getMasonryStyle(id: MasonryStyleId): MasonryStyleDefinition {
  return MASONRY_STYLES.find((s) => s.id === id) ?? MASONRY_STYLES[0];
}

export function getMasonryCardBasis(
  style: MasonryStyleId,
  index: number,
  tileSize: 'compact' | 'normal' | 'large'
): { flexBasis: string; flexGrow: number; aspectOverride?: string; extraClass?: string } {
  const basePx = tileSize === 'compact' ? 190 : tileSize === 'large' ? 300 : 240;

  switch (style) {
    case 'editorial': {
      const mod = index % 5;
      const mult = mod === 0 ? 1.18 : mod === 3 ? 1.28 : 0.92;
      return { flexBasis: `${Math.round(basePx * mult)}px`, flexGrow: mod === 3 ? 2 : 1 };
    }
    case 'justified': {
      const mult = [1.22, 0.88, 1.05, 1.38, 0.95][index % 5];
      return { flexBasis: `${Math.round(basePx * mult)}px`, flexGrow: Math.round(mult * 10) };
    }
    case 'compact':
      return {
        flexBasis: `${Math.round(basePx * 0.72)}px`,
        flexGrow: 1,
      };
    case 'gallery':
      return {
        flexBasis: `${Math.round(basePx * 1.12)}px`,
        flexGrow: 1,
      };
    case 'polaroid': {
      const tilt = index % 3 === 0 ? '-rotate-1' : index % 3 === 1 ? 'rotate-1' : 'rotate-0';
      return {
        flexBasis: `${Math.round(basePx * 0.92)}px`,
        flexGrow: 0,
        extraClass: `${tilt} hover:rotate-0`,
      };
    }
    case 'ribbon':
      return {
        flexBasis: `${Math.round(basePx * (index % 3 === 2 ? 2.1 : 1.38))}px`,
        flexGrow: 2,
        aspectOverride: 'aspect-[16/8]',
      };
    case 'spotlight':
      return index === 0
        ? {
            flexBasis: `${Math.round(basePx * 2.15)}px`,
            flexGrow: 3,
            aspectOverride: 'aspect-[16/9]',
          }
        : {
            flexBasis: `${Math.round(basePx * 0.92)}px`,
            flexGrow: 1,
          };
    case 'staggered':
      return {
        flexBasis: `${Math.round(basePx * 0.95)}px`,
        flexGrow: 1,
        extraClass: index % 2 === 1 ? 'md:mt-6' : '',
      };
    case 'minimal':
      return {
        flexBasis: `${Math.round(basePx * 0.88)}px`,
        flexGrow: 1,
      };
    case 'mosaic': {
      const pattern = [
        { mult: 1.55, grow: 2, asp: 'aspect-[16/10]' },
        { mult: 0.78, grow: 1, asp: 'aspect-[3/4]' },
        { mult: 0.95, grow: 1, asp: 'aspect-square' },
        { mult: 0.84, grow: 1, asp: 'aspect-[4/5]' },
        { mult: 1.48, grow: 2, asp: 'aspect-[16/9]' },
        { mult: 0.92, grow: 1, asp: 'aspect-[4/3]' },
      ];
      const slot = pattern[index % pattern.length];
      return {
        flexBasis: `${Math.round(basePx * slot.mult)}px`,
        flexGrow: slot.grow,
        aspectOverride: slot.asp,
      };
    }
  }
}
