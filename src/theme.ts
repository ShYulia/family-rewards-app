/** Soft pastel palette — cheerful without being babyish. */
export const colors = {
  background: '#FFF8F3', // warm cream
  card: '#FFFFFF',
  text: '#4A3B52', // deep plum, softer than black
  textSoft: '#8C7C96',
  line: '#F1E6EC',

  heart: '#F36B9A',
  heartSoft: '#FDE4EC',
  heartEmpty: '#F6D5E1',

  sad: '#9C95C9',
  sadSoft: '#ECEAF8',

  lavender: '#CDBDF2',
  mint: '#BFE8D6',
  peach: '#FFD6BD',
  sky: '#C3E4F7',
  butter: '#FFF0B8',
  rose: '#F9C6D6',

  success: '#5DBB93',
  shadow: '#C9A3B6',
} as const;

/** Each child gets her own gentle accent pair, chosen by order. */
export const childAccents = [
  { main: colors.lavender, soft: '#F3EEFD', deep: '#8F77D6' },
  { main: colors.peach, soft: '#FFF2EA', deep: '#E08A5A' },
] as const;

export function accentFor(order: number) {
  return childAccents[order % childAccents.length];
}

/**
 * The children's screens: Naomi's fairy garden (pink and purple) and Arbel's sunny garden
 * (yellow and red). Parent screens keep the pastel palette above.
 */
export const gardenThemes = {
  fairy: {
    background: '#FAF2FF',
    text: '#4A3B52',
    textSoft: '#5E4B6C',
    tab: '#F9D3E6',
    highlight: '#6A3FB8',
    soft: '#FFF4FA',
    shadow: '#8E6CCF',
    heart: '#D81B60',
    headerFlower: '#F7A8CB',
    signBg: 'rgba(255,255,255,0.92)',
    signBorder: 'transparent',
    signText: '#4A3B52',
    signAccent: '#6A3FB8',
    signSoft: '#5E4B6C',
    bubbleTitle: '#C23E78',
  },
  sunny: {
    background: '#FFF8E7',
    text: '#4A2E22',
    textSoft: '#6B4A36',
    tab: '#FFD54A',
    highlight: '#B8322A',
    soft: '#FFF6DA',
    shadow: '#D67828',
    heart: '#D93B30',
    headerFlower: '#F0533E',
    signBg: '#94592F',
    signBorder: '#7A4626',
    signText: '#FFF6E0',
    signAccent: '#FFE08A',
    signSoft: '#F6E2C4',
    bubbleTitle: '#B8322A',
  },
} as const;

export type GardenTheme = (typeof gardenThemes)[keyof typeof gardenThemes];

export const fonts = {
  regular: 'Rubik_400Regular',
  medium: 'Rubik_500Medium',
  bold: 'Rubik_700Bold',
} as const;

export const radius = { sm: 12, md: 20, lg: 28, pill: 999 } as const;

export const shadow = {
  shadowColor: colors.shadow,
  shadowOpacity: 0.18,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
  elevation: 4,
} as const;
