/** Soft pastel palette — cheerful without being babyish. */
export const colors = {
  background: '#FFF8F3', // warm cream
  card: '#FFFFFF',
  text: '#4A3B52', // deep plum, softer than black
  textSoft: '#5C4F66', // secondary text: 7.6:1 on white (was #8C7C96, 3.9:1)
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
  done: '#2F7D5B', // done ticks and earned amounts: 5:1 on white

  // Parent screens (the redesign): white, quiet, one accent per child.
  surface: '#FFFFFF',
  ring: '#8E7F98', // unchecked task circle: 3.7:1 on white
  divider: '#E8E1E5',
  link: '#5F58A0',
  linkSoft: '#EEEDF8',
  overdue: '#B0353F',
  neutralSoft: '#F1ECEF',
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
    textSoft: '#4E3C5E',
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
    ring: '#9C79B8',
  },
  sunny: {
    background: '#FFF8E7',
    text: '#4A2E22',
    textSoft: '#5C3E2C',
    tab: '#FFD54A',
    highlight: '#B8322A',
    soft: '#FFF6DA',
    shadow: '#D67828',
    heart: '#D93B30',
    headerFlower: '#F0533E',
    signBg: '#94592F',
    signBorder: '#7A4626',
    signText: '#FFF6E0',
    signAccent: '#FFF1C2', // 5:1 on the wooden sign (was #FFE08A, 4.4:1)
    signSoft: '#F6E2C4',
    bubbleTitle: '#B8322A',
    ring: '#A97F4B',
  },
} as const;

export type GardenTheme = (typeof gardenThemes)[keyof typeof gardenThemes];

/**
 * Each girl's identity on the parent screens, taken from her own garden: its flower, its colour for
 * her name, its heart colour. Arbel = sunny, Naomi = fairy (see gardenKindFor).
 */
export const kidIdentity = {
  sunny: { name: '#A8521C', heart: '#D93B30', heartSoft: '#FDECE6', flower: 'sunflower', border: '#FFD27A', soft: '#FFF6DA' },
  fairy: { name: '#6A3FB8', heart: '#D81B60', heartSoft: '#FCE6EF', flower: 'daisy', border: '#D7C3F5', soft: '#FAF2FF' },
} as const;

/** The warm parent card (D98): task rows on the girl's soft colour, done rows mint, values in a chip. */
export const cardTask = {
  doneSoft: '#E7F5EE',
  valueSoft: '#FFF0B8',
  valueDoneSoft: '#D3EEE1',
  chipLine: '#E2D5DD',
  reminderText: '#5C548F', // on colors.sadSoft: 6.3:1
} as const;

/** The parents' planner and to-do cards (D98): one calm blue, with a soft red for overdue tasks. */
export const planner = {
  accent: '#4F6E96', // buttons, links, the selected filter: 5.2:1 on white
  accentSoft: '#DCE7F4',
  accentText: '#2F4F78',
  ring: '#8E9DB4',
  icon: '#6A7D96', // the thin bell in a task's meta line: 4.5:1 on white
  creator: '#A3285C', // "מאמא": who created a task, when it was someone else
  overdue: '#B0353F',
  overdueSoft: '#FDF0F1',
  overdueLine: '#F0C9CC',
} as const;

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
