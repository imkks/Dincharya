import type { AppState } from './types';
import { SCHEMA_VERSION } from './types';
import { rollover, sleepDurationMinutes, stamp } from './domain';
import { freshState } from './seed';
import { addDaysIso, nowIso, todayIso, uid } from './time';

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyRec = Record<string, any>;

const ARRAY_KEYS = [
  'blocks', 'tasks', 'healthDays', 'waterEvents', 'habits', 'habitLogs', 'goals', 'trips',
  'jars', 'jarDeposits', 'expenses', 'bills', 'chores', 'members', 'choreHistory', 'plants',
  'birthdays', 'books', 'readingLog', 'pageEvents', 'journal', 'focusSessions', 'dayNotes',
  'notesLog', 'archives', 'modules',
] as const;

export function validateState(raw: unknown): { ok: true; state: AppState } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') return { ok: false, errors: ['not an object'] };
  const s = raw as AnyRec;
  if (s.version !== SCHEMA_VERSION) errors.push(`version must be ${SCHEMA_VERSION}, got ${String(s.version)}`);
  if (typeof s.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s.date)) errors.push('date missing/invalid');
  if (typeof s.name !== 'string') errors.push('name missing');
  for (const k of ARRAY_KEYS) if (!Array.isArray(s[k])) errors.push(`${k} must be an array`);
  for (const k of ['waterGoalMl', 'stepsGoal', 'dailyBudget', 'booksGoal']) {
    if (typeof s[k] !== 'number' || Number.isNaN(s[k])) errors.push(`${k} must be a number`);
  }
  return errors.length ? { ok: false, errors } : { ok: true, state: s as AppState };
}

const withSync = (rec: AnyRec): AnyRec => ({
  ...rec,
  id: typeof rec.id === 'string' && rec.id ? rec.id : uid(),
  updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : nowIso(),
  deletedAt: rec.deletedAt ?? null,
});

/** v1 (single-day snapshot blob) → v2 (dated records). Never reseeds. */
export function migrateV1(v1: AnyRec, today: string = todayIso()): AppState {
  const s = freshState({ name: typeof v1.name === 'string' ? v1.name : 'Friend', template: 'blank' });
  s.onboarded = true; // existing user with data — don't re-onboard
  s.isDemo = s.name === 'Maya';
  s.theme = v1.theme === 'dark' ? 'dark' : 'light';
  s.skyMode = ['auto', 'sunrise', 'day', 'sunset', 'night'].includes(v1.skyMode) ? v1.skyMode : 'auto';
  s.currency = 'USD'; // v1 amounts were dollars; keep them truthful, user can switch in Settings
  s.waterGoalMl = num(v1.waterGoalMl, 2000);
  s.stepsGoal = num(v1.stepsGoal, 8000);
  s.dailyBudget = num(v1.dailyBudget, 60);
  s.booksGoal = num(v1.booksGoal, 24);
  s.date = today;

  s.blocks = arr(v1.blocks).map((b) => withSync({ ...b, date: today, subtasks: arr(b.subtasks).map(withSync) })) as AppState['blocks'];
  s.tasks = arr(v1.tasks).map((t) => withSync({ ...t, date: today })) as AppState['tasks'];

  const bedtime = num(v1.bedtime, 22 * 60 + 15);
  const wake = num(v1.wake, 6 * 60 + 45);
  const stepsWeek: number[] = arr(v1.stepsWeek).map((n) => num(n, 0));
  const sleepWeek: number[] = arr(v1.sleepWeek).map((n) => num(n, 0));
  s.healthDays = Array.from({ length: 7 }, (_, i) => {
    const date = addDaysIso(today, i - 6);
    const isToday = i === 6;
    return stamp({
      id: uid(), date,
      waterMl: isToday ? num(v1.waterMl, 0) : 0,
      steps: isToday ? num(v1.steps, stepsWeek[i] ?? 0) : (stepsWeek[i] ?? 0),
      bedtime, wake,
      sleepMinutes: isToday ? sleepDurationMinutes(bedtime, wake) : Math.round((sleepWeek[i] ?? 0) * 60),
    });
  });
  if (num(v1.waterMl, 0) > 0) s.waterEvents = [stamp({ id: uid(), date: today, ml: num(v1.waterMl, 0) })];

  s.habits = [];
  s.habitLogs = [];
  for (const h of arr(v1.habits)) {
    const habit = withSync({ id: h.id, name: h.name, icon: h.icon ?? '🌿' });
    s.habits.push(habit as AppState['habits'][number]);
    const streak = Math.max(0, Math.round(num(h.streak, 0)));
    for (let back = h.done ? streak - 1 : streak; back >= (h.done ? 0 : 1); back--) {
      s.habitLogs.push(stamp({ id: uid(), habitId: habit.id, date: addDaysIso(today, -back), done: true }));
    }
    if (h.done && streak === 0) {
      s.habitLogs.push(stamp({ id: uid(), habitId: habit.id, date: today, done: true }));
    }
  }

  s.goals = arr(v1.goals).map((g) => withSync({ ...g, milestones: arr(g.milestones).map(withSync) })) as AppState['goals'];
  s.trips = arr(v1.trips).map((t) => withSync({ ...t, packing: arr(t.packing).map(withSync) })) as AppState['trips'];
  s.jars = arr(v1.jars).map(withSync) as AppState['jars'];
  s.jarDeposits = s.jars.filter((j) => j.saved > 0)
    .map((j) => stamp({ id: uid(), jarId: j.id, date: today, amount: j.saved }));

  s.expenses = arr(v1.expenses).map(withSync) as AppState['expenses'];
  // v1 categorySpend was a mutable month aggregate; materialise it as dated
  // expenses so the donut derives from one source of truth. Subtract what
  // today's dated expenses already contribute to avoid double counting.
  const monthStart = today.slice(0, 8) + '01';
  for (const cat of arr(v1.categorySpend)) {
    const already = s.expenses
      .filter((e) => e.category === cat.category && e.date.startsWith(today.slice(0, 7)))
      .reduce((a, e) => a + e.amount, 0);
    const rest = num(cat.amount, 0) - already;
    if (rest > 0) s.expenses.push(stamp({ id: uid(), date: monthStart, amount: rest, category: String(cat.category) }));
  }
  s.bills = arr(v1.bills).map((b) => withSync({ ...b, lastPaidMonth: null })) as AppState['bills'];
  s.chores = arr(v1.chores).map((c) => stamp({ id: uid(), name: String(c) }));
  s.members = arr(v1.members).map(withSync) as AppState['members'];
  s.choreHistory = arr(v1.choreHistory).map(withSync) as AppState['choreHistory'];
  s.plants = arr(v1.plants).map(withSync) as AppState['plants'];
  s.birthdays = arr(v1.birthdays).map((b) => {
    const d = typeof b.date === 'string' ? new Date(b.date + 'T00:00:00') : new Date();
    return withSync({
      id: b.id, name: b.name, gift: b.gift ?? '',
      month: Number.isNaN(d.getTime()) ? 1 : d.getMonth() + 1,
      day: Number.isNaN(d.getTime()) ? 1 : d.getDate(), birthYear: null,
    });
  }) as AppState['birthdays'];
  s.books = arr(v1.books).map((b) => withSync({
    ...b, archived: false,
    finishedDate: b.status === 'finished' ? today : null,
  })) as AppState['books'];
  s.readingLog = arr(v1.readingLog).map((r) => withSync({ ...r })) as AppState['readingLog'];
  s.journal = arr(v1.journal).map((j) => withSync({ ...j })) as AppState['journal'];
  s.focusSessions = arr(v1.focusSessions).map(withSync) as AppState['focusSessions'];
  s.dayNotes = v1.dayNote ? [stamp({ id: uid(), date: today, text: String(v1.dayNote) })] : [];
  s.notesLog = arr(v1.notesLog).map((n) => withSync({ ...n, date: today })) as AppState['notesLog'];
  s.updatedAt = nowIso();
  return s;
}

const arr = (v: unknown): AnyRec[] => (Array.isArray(v) ? v : []);
const num = (v: unknown, fallback: number): number =>
  typeof v === 'number' && !Number.isNaN(v) ? v : fallback;

/** Parse any stored/imported payload into a valid v2 state, or throw. */
export function parseState(raw: unknown, today: string = todayIso()): AppState {
  if (!raw || typeof raw !== 'object') throw new Error('Data is not an object');
  let obj = raw as AnyRec;
  // Export envelope { app, schemaVersion, exportedAt, state }
  if (obj.state && typeof obj.state === 'object') obj = obj.state as AnyRec;
  let state: AppState;
  if (obj.version === 1) state = migrateV1(obj, today);
  else if (obj.version === SCHEMA_VERSION) {
    const v = validateState(obj);
    if (!v.ok) throw new Error(`Invalid Dincharya data: ${v.errors.join('; ')}`);
    state = v.state;
  } else {
    throw new Error(`Unsupported schema version: ${String(obj.version)}`);
  }
  return rollover(structuredClone(state) as AppState, today);
}

export interface ExportEnvelope {
  app: 'dincharya';
  schemaVersion: number;
  exportedAt: string;
  state: AppState;
}
export const exportEnvelope = (state: AppState): ExportEnvelope => ({
  app: 'dincharya', schemaVersion: SCHEMA_VERSION, exportedAt: nowIso(), state,
});
