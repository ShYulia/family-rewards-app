/**
 * One-time (re-runnable) family setup. Runs on a parent's computer with admin credentials;
 * it is never shipped in the app.
 *
 *   1. cp scripts/family.example.json scripts/family.local.json   (gitignored) and edit it
 *   2. gcloud auth application-default login                       (or GOOGLE_APPLICATION_CREDENTIALS)
 *   3. npm run bootstrap -- --project <your-project-id>
 *
 * What it does (idempotent):
 *   - creates the four Auth accounts if missing (prints generated passwords ONCE)
 *   - sets custom claims { familyId, role, childId, superAdmin } — the basis of all security rules
 *   - writes members, children, settings and empty summaries (never resets existing balances)
 *   - creates the default household chores (Sunday–Thursday) ONLY for a child who has no chores
 *     at all yet. After that, parents manage chores in the app (add, edit, move, delete);
 *     re-running this script never changes or re-adds them.
 *
 * Flags:
 *   --project <id>       Firebase project id (required unless GCLOUD_PROJECT is set)
 *   --config <path>      defaults to scripts/family.local.json
 *   --reset-password <email>   generate a new password for one existing account
 *
 * Against the local emulator, set FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

interface PersonConfig {
  email: string;
  displayName: string;
  /** parents only: true for Mom, the Super Admin (D88) */
  superAdmin?: boolean;
}
interface ChildConfig extends PersonConfig {
  id: string;
}
interface TaskConfig {
  id: string;
  childId: string;
  title: string;
  /** label shown to the family, e.g. "במהלך היום, לפני הערב" (optional) */
  time?: string;
  /** "HH:MM" for a tablet reminder, or null / omitted for none */
  reminderTime?: string | null;
  /** weekdays 0 = Sunday … 4 = Thursday (Friday and Saturday are days off) */
  days?: number[];
}
interface FamilyConfig {
  familyId: string;
  heartThreshold?: number;
  weeklyMaxIls?: number;
  parents: PersonConfig[];
  children: ChildConfig[];
  tasks?: TaskConfig[];
}

/** Today's date in Israel as YYYY-MM-DD (Node has full time-zone support). */
function israelToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function generatePassword(): string {
  // ~120 bits, URL-safe, no ambiguous characters needed since it is pasted once.
  return randomBytes(15).toString('base64url');
}

function validate(config: FamilyConfig): void {
  const idPattern = /^[a-z0-9-]{2,32}$/;
  if (!idPattern.test(config.familyId)) throw new Error('familyId must be lowercase letters, digits or dashes');
  if (config.parents.length < 1) throw new Error('at least one parent is required');
  if (config.parents.filter((p) => p.superAdmin === true).length > 1) throw new Error('at most one parent can be "superAdmin"');
  if (config.children.some((c) => 'superAdmin' in c)) throw new Error('"superAdmin" is for a parent only');
  for (const c of config.children) {
    if (!idPattern.test(c.id)) throw new Error(`child id "${c.id}" must be lowercase letters, digits or dashes`);
  }
  const emails = [...config.parents, ...config.children].map((p) => p.email.toLowerCase());
  if (new Set(emails).size !== emails.length) throw new Error('every account needs a different email');
  const childIds = new Set(config.children.map((c) => c.id));
  const taskIds = new Set<string>();
  for (const task of config.tasks ?? []) {
    if (!idPattern.test(task.id)) throw new Error(`task id "${task.id}" must be lowercase letters, digits or dashes`);
    if (taskIds.has(task.id)) throw new Error(`task id "${task.id}" is used twice`);
    taskIds.add(task.id);
    if (!childIds.has(task.childId)) throw new Error(`task "${task.id}" belongs to unknown child "${task.childId}"`);
    if (!task.title?.trim()) throw new Error(`task "${task.id}" needs a title`);
    if (task.days && (task.days.length === 0 || !task.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 4))) {
      throw new Error(`task "${task.id}": days must be 0 (Sunday) … 4 (Thursday)`);
    }
    if (task.reminderTime != null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(task.reminderTime)) {
      throw new Error(`task "${task.id}": reminderTime must look like "19:30"`);
    }
  }
  if (config.weeklyMaxIls != null && !(Number.isInteger(config.weeklyMaxIls) && config.weeklyMaxIls >= 0 && config.weeklyMaxIls <= 1000)) {
    throw new Error('weeklyMaxIls must be a whole number of shekels');
  }
}

async function ensureUser(auth: Auth, person: PersonConfig, resetEmail?: string) {
  try {
    const user = await auth.getUserByEmail(person.email);
    if (resetEmail && resetEmail.toLowerCase() === person.email.toLowerCase()) {
      const password = generatePassword();
      await auth.updateUser(user.uid, { password });
      return { uid: user.uid, password };
    }
    if (user.displayName !== person.displayName) await auth.updateUser(user.uid, { displayName: person.displayName });
    return { uid: user.uid, password: undefined };
  } catch (err: unknown) {
    if ((err as { code?: string }).code !== 'auth/user-not-found') throw err;
    const password = generatePassword();
    const user = await auth.createUser({
      email: person.email,
      password,
      displayName: person.displayName,
      emailVerified: true,
    });
    return { uid: user.uid, password };
  }
}

async function main() {
  const project = arg('project') ?? process.env.GCLOUD_PROJECT;
  if (!project) throw new Error('pass --project <firebase-project-id>');
  const configPath = resolve(arg('config') ?? 'scripts/family.local.json');
  const config = JSON.parse(readFileSync(configPath, 'utf8')) as FamilyConfig;
  validate(config);

  initializeApp({ projectId: project });
  const auth = getAuth();
  const db = getFirestore();
  const familyRef = db.collection('families').doc(config.familyId);
  const resetEmail = arg('reset-password');
  const newPasswords: { email: string; password: string }[] = [];

  await familyRef.set({ createdAt: FieldValue.serverTimestamp() }, { merge: true });
  await familyRef.collection('settings').doc('config').set(
    { heartThreshold: config.heartThreshold ?? 20, weeklyMaxAgorot: (config.weeklyMaxIls ?? 20) * 100, timezone: 'Asia/Jerusalem' },
    { merge: true },
  );

  for (const parent of config.parents) {
    const { uid, password } = await ensureUser(auth, parent, resetEmail);
    // The Super Admin (D88) is a parent with one extra claim. Setting the claims replaces the old
    // ones, so removing "superAdmin" from the file and running again takes it away.
    const superAdmin = parent.superAdmin === true;
    await auth.setCustomUserClaims(uid, superAdmin ? { familyId: config.familyId, role: 'parent', superAdmin: true } : { familyId: config.familyId, role: 'parent' });
    await familyRef.collection('members').doc(uid).set({ role: 'parent', displayName: parent.displayName, superAdmin });
    if (password) newPasswords.push({ email: parent.email, password });
  }

  for (const [order, child] of config.children.entries()) {
    const { uid, password } = await ensureUser(auth, child, resetEmail);
    await auth.setCustomUserClaims(uid, { familyId: config.familyId, role: 'child', childId: child.id });
    await familyRef.collection('members').doc(uid).set({ role: 'child', displayName: child.displayName, childId: child.id });
    await familyRef.collection('children').doc(child.id).set({ name: child.displayName, order }, { merge: true });

    // Fill in missing summary fields only — never overwrite real balances.
    const summaryRef = familyRef.collection('summaries').doc(child.id);
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(summaryRef);
      const defaults: Record<string, unknown> = {
        childId: child.id,
        heartProgress: 0,
        heartsLifetime: 0,
        choicesEarned: 0,
        moneyAgorot: 0,
        paidThrough: '',
      };
      const missing = Object.fromEntries(Object.entries(defaults).filter(([key]) => snap.data()?.[key] === undefined));
      if (Object.keys(missing).length > 0) {
        tx.set(summaryRef, { ...missing, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      }
    });
    if (password) newPasswords.push({ email: child.email, password });
  }

  const today = israelToday();
  const skippedTasks: string[] = [];
  // A child who already has any chore (even an ended one) is managed in the app: don't touch.
  const childHasTasks = new Map<string, boolean>();
  for (const child of config.children) {
    const existing = await familyRef.collection('tasks').where('childId', '==', child.id).limit(1).get();
    childHasTasks.set(child.id, !existing.empty);
  }
  for (const [order, task] of (config.tasks ?? []).entries()) {
    const taskRef = familyRef.collection('tasks').doc(task.id);
    if (childHasTasks.get(task.childId)) {
      skippedTasks.push(task.id);
      continue;
    }
    const created = await db.runTransaction(async (tx) => {
      if ((await tx.get(taskRef)).exists) return false; // managed in the app from now on
      tx.create(taskRef, {
        childId: task.childId,
        title: task.title.trim(),
        time: task.time ?? null,
        reminderTime: task.reminderTime ?? null,
        days: task.days ?? [0, 1, 2, 3, 4],
        order,
        startDate: today,
        endDate: null,
        createdBy: 'setup',
        createdAt: FieldValue.serverTimestamp(),
      });
      return true;
    });
    if (!created) skippedTasks.push(task.id);
  }
  if (skippedTasks.length) console.log(`Chores are already set up (left unchanged, manage them in the app): ${skippedTasks.join(', ')}`);

  console.log(`\nFamily "${config.familyId}" is set up in project ${project}.`);
  if (newPasswords.length) {
    console.log('\nNew passwords (shown only now — save them in a password manager):');
    for (const p of newPasswords) console.log(`  ${p.email}  ${p.password}`);
  } else {
    console.log('No new accounts were created; existing passwords are unchanged.');
  }
  console.log('\nAnyone already signed in must sign out and in again to pick up role changes.');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
