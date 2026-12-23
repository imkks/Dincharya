import type { AppState, Birthday, Block, HealthDay } from './types';
import { addDaysIso, clamp, iso, monthKey, nowIso, todayIso, uid } from './time';

export const stamp = <T extends object>(rec: T): T & { updatedAt: string; deletedAt: string | null } => ({
  ...rec, updatedAt: nowIso(), deletedAt: null,
});
export const touch = (rec: { updatedAt: string }) => { rec.updatedAt = nowIso(); };
export const live = <T extends { deletedAt: string | null }>(rows: T[]): T[] => rows.filter((r) => !r.deletedAt);

export const EXPENSE_CATEGORIES: { category: string; color: string }[] = [
  { category: 'Home', color: '#6c6ce5' }, { category: 'Food', color: '#43b581' },
  { category: 'Fun', color: '#e56ca0' }, { category: 'Shopping', color: '#f2b84b' },
  { category: 'Transport', color: '#4aa3df' }, { category: 'Health', color: '#f28c5a' },
];

/* ---------- sleep / timeline math ---------- */
export function sleepDurationMinutes(bedtime: number, wake: number): number {
  return ((wake - bedtime) % 1440 + 1440) % 1440;
}
export function blocksOverlap(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return a.start < b.end && a.end > b.start;
}
/** Snap a dragged block to 15-min increments inside the axis; null if it would overlap. */
export function snapBlockStart(
  blocks: Block[], id: string, newStart: number, axisStart = 360, axisEnd = 1320,
): number | null {
  const block = blocks.find((b) => b.id === id);
  if (!block) return null;
  const dur = block.end - block.start;
  const snapped = clamp(Math.round(newStart / 15) * 15, axisStart, axisEnd - dur);
  const clash = blocks.some((b) => b.id !== id && b.date === block.date && !b.deletedAt &&
    blocksOverlap({ start: snapped, end: snapped + dur }, b));
  return clash ? null : snapped;
}

/* ---------- health days ---------- */
export function healthFor(state: AppState, date: string): HealthDay | undefined {
  return state.healthDays.find((h) => h.date === date && !h.deletedAt);
}
export function ensureHealthDay(d: AppState, date: string): HealthDay {
  let h = d.healthDays.find((x) => x.date === date);
  if (!h) {
    const prev = [...d.healthDays].filter((x) => x.date < date).sort((a, b) => b.date.localeCompare(a.date))[0];
    const bedtime = prev?.bedtime ?? 22 * 60 + 15;
    const wake = prev?.wake ?? 6 * 60 + 45;
    h = stamp({ id: uid(), date, waterMl: 0, steps: 0, bedtime, wake, sleepMinutes: sleepDurationMinutes(bedtime, wake) });
    d.healthDays.push(h);
  }
  return h;
}
export const todayHealth = (state: AppState): HealthDay =>
  healthFor(state, state.date) ?? {
    id: 'today', date: state.date, waterMl: 0, steps: 0,
    bedtime: 22 * 60 + 15, wake: 6 * 60 + 45, sleepMinutes: 510,
    updatedAt: state.updatedAt, deletedAt: null,
  };
/** Last 7 health days ending at state.date, oldest first; missing days are zero rows. */
export function last7Health(state: AppState): HealthDay[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDaysIso(state.date, i - 6);
    return healthFor(state, date) ?? { ...todayHealth(state), id: `missing-${date}`, date, waterMl: 0, steps: 0, sleepMinutes: 0 };
  });
}
export function addWater(d: AppState, ml: number, date = d.date): number {
  const h = ensureHealthDay(d, date);
  const applied = Math.max(-h.waterMl, ml); // over-goal allowed, never below zero
  h.waterMl += applied; touch(h);
  if (applied !== 0) d.waterEvents.push(stamp({ id: uid(), date, ml: applied }));
  return h.waterMl;
}
export function setSteps(d: AppState, steps: number, date = d.date): number {
  const h = ensureHealthDay(d, date);
  h.steps = Math.max(0, Math.round(steps)); touch(h);
  return h.steps;
}
export function setSleep(d: AppState, bedtime: number, wake: number, date = d.date): number {
  const h = ensureHealthDay(d, date);
  h.bedtime = ((bedtime % 1440) + 1440) % 1440;
  h.wake = ((wake % 1440) + 1440) % 1440;
  h.sleepMinutes = sleepDurationMinutes(h.bedtime, h.wake);
  touch(h);
  return h.sleepMinutes;
}

/* ---------- habits / streaks ---------- */
export const habitDoneOn = (state: AppState, habitId: string, date: string): boolean =>
  state.habitLogs.some((l) => l.habitId === habitId && l.date === date && l.done && !l.deletedAt);
export function toggleHabit(d: AppState, habitId: string, date = d.date): boolean {
  const existing = d.habitLogs.find((l) => l.habitId === habitId && l.date === date);
  if (existing) { existing.done = !existing.done; existing.deletedAt = null; touch(existing); return existing.done; }
  d.habitLogs.push(stamp({ id: uid(), habitId, date, done: true }));
  return true;
}
/** Consecutive done days ending today (or yesterday if today not yet done). */
export function habitStreak(state: AppState, habitId: string, today = state.date): number {
  let cursor = habitDoneOn(state, habitId, today) ? today : addDaysIso(today, -1);
  let streak = 0;
  while (habitDoneOn(state, habitId, cursor)) { streak++; cursor = addDaysIso(cursor, -1); }
  return streak;
}

/* ---------- money ---------- */
export const spentOn = (state: AppState, date: string): number =>
  live(state.expenses).filter((e) => e.date === date).reduce((a, e) => a + e.amount, 0);
export function categorySpend(state: AppState, month = monthKey(state.date)) {
  return EXPENSE_CATEGORIES.map(({ category, color }) => ({
    category, color,
    amount: live(state.expenses)
      .filter((e) => e.category === category && monthKey(e.date) === month)
      .reduce((a, e) => a + e.amount, 0),
  })).filter((c) => c.amount > 0);
}
export function addJarDeposit(d: AppState, jarId: string, amount: number, date = d.date): number {
  const jar = d.jars.find((j) => j.id === jarId);
  if (!jar) return 0;
  const applied = Math.min(amount, Math.max(0, jar.target - jar.saved));
  if (applied > 0) {
    jar.saved += applied; touch(jar);
    d.jarDeposits.push(stamp({ id: uid(), jarId, date, amount: applied }));
  }
  return jar.saved;
}

/* ---------- reading ---------- */
export function logPages(d: AppState, bookId: string, pages: number, date = d.date): number {
  const book = d.books.find((b) => b.id === bookId);
  if (!book) return 0;
  const applied = Math.min(pages, Math.max(0, book.pages - book.pagesRead));
  book.pagesRead += applied; touch(book);
  if (book.pagesRead >= book.pages && book.status !== 'finished') {
    book.status = 'finished'; book.finishedDate = date;
  }
  if (applied > 0) {
    d.pageEvents.push(stamp({ id: uid(), bookId, date, pages: applied }));
    const day = d.readingLog.find((r) => r.date === date);
    if (day) { day.pages += applied; touch(day); }
    else d.readingLog.push(stamp({ id: uid(), date, pages: applied }));
  }
  return applied;
}
export const booksFinishedInYear = (state: AppState, year: number): number =>
  live(state.books).filter((b) => b.status === 'finished' && b.finishedDate?.startsWith(String(year))).length;

/* ---------- birthdays (annual) ---------- */
export function nextBirthdayDate(b: Birthday, from = new Date()): string {
  const start = new Date(from); start.setHours(0, 0, 0, 0);
  let candidate = new Date(start.getFullYear(), b.month - 1, b.day);
  if (candidate < start) candidate = new Date(start.getFullYear() + 1, b.month - 1, b.day);
  return iso(candidate);
}
export function daysUntilBirthday(b: Birthday, from = new Date()): number {
  const start = new Date(from); start.setHours(0, 0, 0, 0);
  const target = new Date(nextBirthdayDate(b, from) + 'T00:00:00');
  return Math.round((target.getTime() - start.getTime()) / 86400000);
}

/* ---------- day rollover ---------- */
/**
 * Advance state to `today`: archive the previous day, carry unfinished tasks
 * forward, start a fresh health day. Dated history (blocks, expenses, logs)
 * stays where it belongs. Mutates and returns the draft.
 */
export function rollover(d: AppState, today: string = todayIso()): AppState {
  if (d.date >= today) { ensureHealthDay(d, d.date); return d; }
  const prev = d.date;
  const prevHealth = healthFor(d, prev);
  const prevTasks = live(d.tasks).filter((t) => t.date === prev);
  if (!d.archives.some((a) => a.date === prev)) {
    d.archives.push({
      date: prev,
      tasksDone: prevTasks.filter((t) => t.done).length,
      tasksTotal: prevTasks.length,
      waterMl: prevHealth?.waterMl ?? 0,
      steps: prevHealth?.steps ?? 0,
      spent: spentOn(d, prev),
      habitsDone: d.habits.filter((h) => habitDoneOn(d, h.id, prev)).length,
      habitsTotal: d.habits.length,
    });
  }
  // Carry unfinished tasks from any past day into today.
  for (const t of d.tasks) {
    if (!t.deletedAt && !t.done && t.date < today) { t.date = today; touch(t); }
  }
  d.date = today;
  ensureHealthDay(d, today);
  d.updatedAt = nowIso();
  return d;
}

/* ---------- phase 2: jars withdraw, wheel fairness, block resize, timer ---------- */
export function withdrawJar(d: AppState, jarId: string, amount: number, date = d.date): number {
  const jar = d.jars.find((j) => j.id === jarId);
  if (!jar) return 0;
  const applied = Math.min(Math.abs(amount), Math.max(0, jar.saved));
  if (applied > 0) {
    jar.saved -= applied; touch(jar);
    d.jarDeposits.push(stamp({ id: uid(), jarId, date, amount: -applied }));
  }
  return jar.saved;
}
/** Fairness-weighted pick: member(s) with fewest past assignments, random tie-break. */
export function fairnessPick<T extends { name: string }>(
  members: T[], history: { member: string; deletedAt?: string | null }[], rand: () => number = Math.random,
): T | null {
  const liveMembers = members.filter((m) => !(m as { deletedAt?: string | null }).deletedAt);
  if (!liveMembers.length) return null;
  const counts = liveMembers.map((m) => history.filter((h) => h.member === m.name && !h.deletedAt).length);
  const min = Math.min(...counts);
  const tied = liveMembers.filter((_, i) => counts[i] === min);
  return tied[Math.min(tied.length - 1, Math.floor(rand() * tied.length))];
}
export const assignmentCounts = (members: { name: string }[], history: { member: string; deletedAt?: string | null }[]) =>
  members.map((m) => ({ name: m.name, count: history.filter((h) => h.member === m.name && !h.deletedAt).length }));
/** Snap a resized block end to 15-min, min 15m long, null on overlap/axis overflow. */
export function snapBlockEnd(blocks: Block[], id: string, newEnd: number, axisEnd = 1320): number | null {
  const block = blocks.find((b) => b.id === id);
  if (!block) return null;
  const snapped = clamp(Math.round(newEnd / 15) * 15, block.start + 15, axisEnd);
  const clash = blocks.some((b) => b.id !== id && b.date === block.date && !b.deletedAt &&
    blocksOverlap({ start: block.start, end: snapped }, b));
  return clash ? null : snapped;
}
export interface FocusTimerState { presetMinutes: number; endsAt: number | null; remainingSec: number }
export const defaultTimer = (): FocusTimerState => ({ presetMinutes: 25, endsAt: null, remainingSec: 25 * 60 });
export function timerRemainingSec(t: FocusTimerState, nowMs: number): number {
  if (t.endsAt === null) return Math.max(0, t.remainingSec);
  return Math.max(0, Math.ceil((t.endsAt - nowMs) / 1000));
}
export const timerDue = (t: FocusTimerState, nowMs: number): boolean => t.endsAt !== null && nowMs >= t.endsAt;
