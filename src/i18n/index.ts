/**
 * Minimal typed translations. Hebrew is the default; Russian is added in Phase 3 by creating
 * a `ru` dictionary with the same keys.
 */
const he = {
  appName: 'הלבבות שלנו',
  signInTitle: 'ברוכים הבאים',
  signInSubtitle: 'כניסה לחשבון המשפחה',
  email: 'אימייל',
  password: 'סיסמה',
  signIn: 'כניסה',
  signingIn: 'נכנסים…',
  signInError: 'האימייל או הסיסמה אינם נכונים',
  signInNetworkError: 'אין חיבור לאינטרנט. נסו שוב.',
  signOut: 'יציאה',
  signOutConfirm: 'לצאת מהחשבון במכשיר הזה?',
  cancel: 'ביטול',
  save: 'שמירה',
  close: 'סגירה',
  notSetUpTitle: 'החשבון עדיין לא הוגדר',
  notSetUpBody: 'יש להריץ את סקריפט ההגדרה של המשפחה ואז להיכנס מחדש.',
  loadError: 'משהו השתבש בטעינה. בדקו את החיבור ונסו שוב.',

  // Parent
  hello: 'שלום, {name}',
  parentSubtitle: 'רגע טוב שווה לב',
  heartsProgress: '{count} מתוך {total}',
  giveHeart: 'לב',
  recordSad: 'עצוב',
  heartSaved: '❤️ נשמר ל{name}',
  sadSaved: '😢 נרשם ל{name}',
  addNote: 'הוספת הערה',
  undo: 'ביטול',
  lastHeart: 'לב אחרון: {who}, {when}',
  noHeartsYet: 'עוד אין לבבות',
  justNow: 'עכשיו',
  minutesAgo: 'לפני {n} דק׳',
  hoursAgo: 'לפני {n} שע׳',
  today: 'היום',
  yesterday: 'אתמול',
  notePlaceholderHeart: 'מה היה הרגע הטוב? (לא חובה)',
  notePlaceholderSad: 'מה קרה? (לא חובה, רק להורים)',
  noteTitleHeart: 'הערה ללב של {name}',
  noteTitleSad: 'הערה (רק להורים)',
  choicesWaiting: '{count} בחירות משפחתיות ממתינות לתכנון',
  choiceWaitingFor: 'בחירה משפחתית של {name} 🎉',
  history: 'היסטוריה',
  back: 'חזרה',
  editNote: 'הערה',
  progressNow: 'עכשיו: {count} מתוך {total}',
  heartsTab: 'לבבות',
  sadTab: 'עצוב (רק להורים)',
  remove: 'הסרה',
  removeTitle: 'להסיר את הרישום?',
  removeBody: 'הרישום יישאר בהיסטוריה כמוסר.',
  removeReasonPlaceholder: 'סיבה (לא חובה)',
  removed: 'הוסר',
  pendingSync: 'ממתין לסנכרון',
  emptyHistory: 'אין עדיין רישומים',
  undoReason: 'ביטול מיידי',
  by: 'על ידי {who}',
  lifetimeHearts: 'סך הכול: {count} לבבות',
  choicesEarnedCount: 'בחירות משפחתיות שהושגו: {count}',

  // Child
  childHello: 'שלום, {name}',
  childSubtitle: 'כל לב הוא רגע טוב שלך',
  heartsToGo: 'עוד {n} לבבות לבחירה משפחתית!',
  oneHeartToGo: 'עוד לב אחד בלבד לבחירה משפחתית!',
  lifetimeChild: 'אספת כבר {count} לבבות בסך הכול',
  myChoices: 'הבחירות המשפחתיות שלי',
  choiceWaiting: 'הרווחת בחירה משפחתית! ההורים יתאמו איתך מועד',
  choiceScheduled: '{activity} · {date}',
  choiceDone: 'היה כיף! {activity}',
  recentHearts: 'לבבות אחרונים',
  noHeartsChild: 'הלבבות שלך יופיעו כאן 💗',
  heartFrom: 'מ{who}',
  celebrateTitle: 'כל הכבוד, {name}!',
  celebrateBody: 'אספת {total} לבבות! עכשיו את בוחרת פעילות לכל המשפחה 🎉',
  celebrateButton: 'יש!',
  holdToSignOut: 'לחיצה ארוכה ליציאה',
} as const;

export type TranslationKey = keyof typeof he;

const dictionaries = { he } as const;
let current: keyof typeof dictionaries = 'he';

export function t(key: TranslationKey, params?: Record<string, string | number>): string {
  let text: string = dictionaries[current][key];
  if (params) {
    for (const [name, value] of Object.entries(params)) text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

export function currentLanguage() {
  return current;
}
