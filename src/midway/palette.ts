import { theme } from '../carnival';

const { colors } = theme;

/**
 * The midway map's winter palette: a fair in a northern castle yard. The
 * weirwood red, snow white, lantern gold and timber come from the carnival
 * theme; the sky, snow, stone, pines and other scenery shades only the map
 * uses live here.
 */
export const palette = {
  sky: '#9fb4c8',
  skyHigh: '#6f87a1',
  cloud: '#e6edf3',
  cloudShade: '#c9d5e0',
  haze: '#c4d1dc',

  snow: '#e9eff5',
  snowShade: '#cfdae5',
  snowEdge: '#b6c4d3',
  snowLight: '#f7fafc',
  /** Snow packed down by feet, with the dark ground showing through. */
  track: '#b9bcbf',
  trackDark: '#6e6257',
  stone: '#9aa3ad',
  stoneShade: '#7d8691',
  stoneDark: '#5f6873',
  pine: '#3f5e4f',
  pineDark: '#2c4639',
  pineLight: '#557a66',
  /** The heart tree: a weirwood's white bark and red leaves. */
  bark: '#ece7de',
  barkShade: '#c8beb0',
  barkDark: '#9c8f80',
  leaf: colors.stripeA,
  leafShade: '#8a1c2c',
  leafLight: '#d0485a',
  shadow: 'rgba(40, 56, 80, 0.22)',

  /** The strongest red, kept for the heart tree's leaves. */
  red: colors.stripeA,
  redShade: '#8a1c2c',
  /** A weirwood's bone-white bark. */
  bark: '#ece7dc',
  barkShade: '#c4bcae',
  /** Plain undyed and plant-dyed wool, for the stall awnings. */
  wool: ['#7d8a78', '#8c7a62', '#6f7f93', '#9a8466'],
  woolShade: ['#636f60', '#71614c', '#58667a', '#7c6950'],
  /** Grey slush where the snow has been trampled and half melted. */
  slush: '#a3a39f',
  slushDark: '#8a8780',
  cream: colors.stripeB,
  creamShade: '#cdd6df',
  gold: colors.accent,
  goldShade: '#d98a2b',
  /** Warm light round a lantern, drawn over the scene. */
  glow: 'rgba(255, 179, 71, 0.38)',
  glowEdge: 'rgba(255, 179, 71, 0)',
  grey: '#6e7a88',
  greyShade: '#55606d',
  ice: colors.water,
  heather: '#9a7fa6',
  heatherShade: '#7b6388',
  wood: colors.wood,
  woodDark: '#563a24',
  woodLight: '#9c7650',
  board: '#b89068',
  straw: '#d9b65c',
  strawShade: '#b8933f',
  metal: '#dfe5ec',
  metalShade: '#a7b1bd',
  ink: colors.background,
  opening: '#2d241f',
  closed: '#8f9aa8',
  closedShade: '#717c8b',
  white: '#ffffff',

  skins: ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#ffdbac'],
  hairs: ['#3b2219', '#1b1b22', '#a55728', '#d8c07a', '#6b4429'],
  /** Wool cloaks in undyed and plant-dyed shades. */
  shirts: ['#6e7a88', '#7a5536', '#4f6b5a', '#8a1c2c', '#8a7a66', '#5a5f7a'],
  pants: ['#2f3440', '#3b3229', '#4a4a52'],
  /** The fur collars on the cloaks. */
  furs: ['#d9d2c5', '#8a7560', '#5a4a3a'],
  bunting: ['#8c7a62', '#6e7a88', colors.stripeB, '#55606d'],
  /** The prizes on a stall's counter. */
  prizes: ['#8c7a62', colors.accent, '#6e7a88', colors.water, colors.stripeB],
} as const;
