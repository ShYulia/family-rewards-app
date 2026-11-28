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
  childDetails: 'שבוע · כסף · היסטוריה',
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
  lifetimeChild: 'אספת כבר {count} לבבות בסך הכול',
  myChoices: 'הבחירות המשפחתיות שלי',
  choiceWaiting: 'הרווחת בחירה משפחתית! ההורים יתאמו איתך מועד',
  choiceScheduled: '{activity} · {date}',
  choiceDone: 'היה כיף! {activity}',
  recentHearts: 'לבבות אחרונים',
  noHeartsChild: 'הלבבות שלך יופיעו כאן 💗',
  heartFrom: 'מ{who}',
  celebrateFairyTitle: 'וואו, {name}! הגינה הקסומה שלך פרחה!',
  celebrateSunnyTitle: 'וואו, {name}! הגינה השמשית שלך פרחה!',
  celebrateBody: 'אספת {total} לבבות והרווחת בחירה משפחתית',
  celebrateFairyButton: 'איזה כיף!',
  celebrateSunnyButton: 'מעולה!',
  fairySubtitle: 'כל לב הוא פרח חדש בגינה הקסומה שלך',
  sunnySubtitle: 'כל לב מצמיח פרח בגינה השמשית שלך',
  flowersToGo: 'עוד {n} פרחים עד לבחירה משפחתית!',
  oneFlowerToGo: 'עוד פרח אחד עד לבחירה משפחתית!',
  gardenFull: 'הגינה מלאה! הגיע הזמן לבחירה משפחתית',
  newHeartFrom: 'לב חדש מ{who}!',
  gardenA11y: 'הגינה שלי: {count} פרחי לב מתוך {total}',
  holdToSignOut: 'לחיצה ארוכה ליציאה',

  // Phase 2 — tabs
  tabWeek: 'שבוע',
  tabMoney: 'כסף',
  tabHistory: 'היסטוריה',
  childTabHome: 'הלבבות שלי',
  childTabWeek: 'השבוע שלי',
  childTabMoney: 'הכסף שלי',

  // Tasks and calendar
  todayTasks: 'המשימות של היום',
  myTasksToday: 'המשימות שלי היום',
  noTasksWeekend: 'סוף שבוע – אין משימות היום 🌸',
  noTasksToday: 'אין משימות היום',
  dayExcused: 'יום פטור 🌷',
  excuseDay: 'פטור ליום הזה',
  unexcuseDay: 'ביטול הפטור',
  weekLocked: 'השבוע הזה כבר שולם, ולכן נעול',
  taskDone: 'בוצע',
  taskNotDone: 'לא בוצע',
  taskDoneChild: 'בוצע! 🌟',
  taskWaitingChild: 'עוד לא',
  prevWeek: 'הקודם',
  nextWeek: 'הבא',
  // Date ranges use an ASCII hyphen: an en dash is bidi-neutral and would swap the two dates in RTL text.
  weekRange: '{start}-{end}',
  dayHearts: 'לבבות',
  dayTasks: 'משימות',
  daySad: 'עצוב (רק להורים)',
  noHeartsDay: 'אין לבבות ביום הזה',
  noTasksDay: 'אין משימות ביום הזה',
  noSadDay: 'אין',
  tasksCount: '{done}/{total}',

  // Money
  balance: 'יתרה',
  moneyHistory: 'היסטוריה',
  weeklyPay: 'תשלום שבועי',
  purchase: 'קנייה',
  bonus: 'בונוס',
  correction: 'תיקון',
  moneyAdd: 'הוספה',
  moneySubtract: 'הורדה',
  amountPlaceholder: 'סכום בשקלים',
  purchaseNote: 'מה נקנה?',
  bonusNote: 'סיבה (לא חובה)',
  correctionNote: 'סיבת התיקון',
  invalidAmount: 'נא להזין סכום חיובי, למשל 12 או 12.90',
  noteRequired: 'נא לכתוב תיאור קצר',
  rejectedInsufficient: 'נדחה – אין מספיק כסף ביתרה',
  rejectedInvalid: 'נדחה – סכום לא תקין',
  processing: 'בעיבוד…',
  nextPayout: 'התשלום הבא: יום שישי {date}, עבור המשימות של {start}-{end}',
  moneyEmpty: 'עוד אין תנועות',
  childBalance: 'יש לך',

  // Weekly pay
  payoutsTitle: 'תשלום שבועי לאישור',
  payoutLine: '{name}: {completed}/{expected} משימות ← {amount}',
  payoutPeriod: 'עבור המשימות של {start}-{end}',
  confirmPayout: 'אישור תשלום',
  confirmPayoutTitle: 'לאשר את התשלום השבועי?',
  confirmPayoutBody: '{name} תקבל {amount} עבור {start}-{end} ({completed} מתוך {expected} משימות).',
  payoutProcessing: 'התשלום בעיבוד…',

  // Sad faces and consequences (parents only)
  sadThisWeek: '😢 השבוע: {count}',
  lastSad: 'עצוב אחרון: {who}, {when}',
  consequenceDue: '{name} הגיעה ל-3 פרצופים עצובים. מגיע יום אחד בלי טאבלט.',
  consequenceScheduled: 'יום בלי טאבלט ל{name}: {day}',
  consequenceRule: 'רק משחק ובידור; שימוש ללימודים מותר. האפליקציה לא חוסמת את הטאבלט.',
  chooseDay: 'בחירת יום:',
  changeDay: 'שינוי יום',
  markCompleted: 'התקיים ✓',
  confirmCompleteTitle: 'היום בלי טאבלט התקיים?',
  dayLabel: 'יום {weekday} {date}',

  // Reminders (children's tablets)
  reminderChannel: 'תזכורות סידור',
  reminderTitle: 'הגיע הזמן לבדוק שהכול מסודר! 🦋',

  // Excused date ranges (parents)
  excuseRange: 'פטור לכמה ימים…',
  excuseSheetTitle: 'ימי פטור (חופשה, מחלה, חג)',
  onlyChild: 'רק {name}',
  bothChildren: 'שתי הבנות',
  excuseOn: 'פטור',
  excuseOff: 'ביטול פטור',
  excuseFrom: 'מ{day}, עד:',
  excuseNote: 'ימי שישי ושבת, ושבועות שכבר שולמו, לא משתנים. ימי פטור לא מורידים מהתשלום ואין בהם תזכורות.',

  // Task management (parents)
  tabTasks: 'משימות',
  tasksTitle: 'המשימות של {name}',
  addTask: 'הוספת משימה',
  editTask: 'עריכת משימה',
  edit: 'עריכה',
  taskTitlePlaceholder: 'שם המשימה',
  taskLabelPlaceholder: 'מתי? (לא חובה, למשל: במהלך היום)',
  taskDaysLabel: 'ימים (ראשון–חמישי):',
  taskReminderLabel: 'תזכורת בטאבלט:',
  noReminder: 'בלי תזכורת',
  withReminder: 'עם תזכורת',
  reminderTimePlaceholder: 'שעה, למשל 19:30',
  reminderAt: '🔔 {time}',
  invalidTime: 'נא להזין שעה כמו 19:30',
  taskTitleRequired: 'נא לכתוב שם למשימה',
  chooseDays: 'נא לבחור לפחות יום אחד',
  scheduleChangeNote: 'שינוי ימים נכנס לתוקף ממחר. ימים שעברו ותשלומים לא משתנים.',
  removeTask: 'הסרת המשימה',
  removeTaskBody: 'המשימה נספרת היום ומפסיקה ממחר. ההיסטוריה נשמרת.',
  taskStarts: 'מתחילה ב-{date}',
  noTasksYet: 'אין משימות',
  payoutAllExcused: '{name}: כל הימים פטורים ← {amount}',
  confirmPayoutBodyExcused: '{name} תקבל {amount} עבור {start}-{end} (כל הימים היו פטורים).',
} as const;

export const WEEKDAY_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'] as const;
export const WEEKDAY_LONG = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'] as const;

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
