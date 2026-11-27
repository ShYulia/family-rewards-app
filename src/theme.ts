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
