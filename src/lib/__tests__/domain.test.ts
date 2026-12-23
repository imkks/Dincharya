import { describe, expect, it } from 'vitest';
import {
  addJarDeposit, addWater, categorySpend, habitStreak, logPages, rollover,
  setSleep, sleepDurationMinutes, snapBlockStart, spentOn, toggleHabit, todayHealth,
} from '../domain';
import { migrateV1, parseState, validateState, exportEnvelope } from '../migrations';
import { freshState, seedState } from '../seed';
import { stamp } from '../domain';
import { uid } from '../time';

describe('sleep math', () => {
  it('handles bedtime before midnight', () => {
    expect(sleepDurationMinutes(22 * 60 + 15, 6 * 60 + 45)).toBe(510);
  });
  it('handles bedtime after midnight', () => {
    expect(sleepDurationMinutes(30, 7 * 60)).toBe(390);
  });
  it('setSleep writes duration into today health day (7-night chart source)', () => {
    const s = seedState();
    setSleep(s, 23 * 60, 7 * 60);
    expect(todayHealth(s).sleepMinutes).toBe(480);
    expect(todayHealth(s).bedtime).toBe(1380);
  });
});

describe('timeline snap/overlap', () => {
  it('snaps to 15 minutes and rejects overlaps', () => {
    const s = seedState();
    const blocks = s.blocks.filter((b) => b.date === s.date);
    const deep = blocks.find((b) => b.title.startsWith('Deep work'))!;
    expect(snapBlockStart(blocks, deep.id, deep.start + 7)).toBe(deep.start);
    expect(snapBlockStart(blocks, deep.id, deep.start + 22)).toBe(deep.start + 15);
    const lunch = blocks.find((b) => b.title.startsWith('Lunch'))!;
    expect(snapBlockStart(blocks, deep.id, lunch.start)).toBeNull();
  });
});

describe('rollover', () => {
  it('archives yesterday, carries unfinished tasks, resets daily health', () => {
    const s = seedState();
    const yesterday = s.date;
    const tomorrow = new Date(new Date(yesterday + 'T00:00:00').getTime() + 86400000)
      .toISOString().slice(0, 10);
    const unfinishedBefore = s.tasks.filter((t) => t.date === yesterday && !t.done).length;
    rollover(s, tomorrow);
    expect(s.date).toBe(tomorrow);
    expect(s.archives.find((a) => a.date === yesterday)?.waterMl).toBe(750);
    expect(s.tasks.filter((t) => t.date === tomorrow && !t.done).length).toBe(unfinishedBefore);
    expect(s.tasks.filter((t) => t.date === yesterday && t.done).length).toBeGreaterThan(0);
    expect(todayHealth(s).waterMl).toBe(0);
    expect(todayHealth(s).steps).toBe(0);
    // Idempotent for the same day
    rollover(s, tomorrow);
    expect(s.archives.filter((a) => a.date === yesterday)).toHaveLength(1);
  });
});

describe('water / jar / pages ledgers', () => {
  it('water can exceed goal and never goes below zero', () => {
    const s = freshState({ template: 'blank' });
    addWater(s, 2500);
    expect(todayHealth(s).waterMl).toBe(2500);
    addWater(s, -9999);
    expect(todayHealth(s).waterMl).toBe(0);
    expect(s.waterEvents.length).toBe(2);
  });
  it('jar deposit caps at target and records ledger', () => {
    const s = seedState();
    const jar = s.jars[0];
    addJarDeposit(s, jar.id, 999999);
    expect(jar.saved).toBe(jar.target);
    expect(s.jarDeposits.some((d) => d.jarId === jar.id && d.amount > 0)).toBe(true);
  });
  it('logPages syncs book, reading log and page events; finish sets date', () => {
    const s = seedState();
    const book = s.books[0];
    const before = s.readingLog.find((r) => r.date === s.date)?.pages ?? 0;
    logPages(s, book.id, 10);
    expect(book.pagesRead).toBe(152);
    expect(s.readingLog.find((r) => r.date === s.date)?.pages).toBe(before + 10);
    logPages(s, book.id, 9999);
    expect(book.status).toBe('finished');
    expect(book.finishedDate).toBe(s.date);
  });
});

describe('streaks from dated logs', () => {
  it('seed streaks are computed and toggling today is not farmable', () => {
    const s = seedState();
    const med = s.habits.find((h) => h.name === 'Medication')!;
    expect(habitStreak(s, med.id)).toBe(21);
    toggleHabit(s, med.id); // off
    expect(habitStreak(s, med.id)).toBe(20);
    toggleHabit(s, med.id); // back on
    toggleHabit(s, med.id); // off again
    toggleHabit(s, med.id); // on again
    expect(habitStreak(s, med.id)).toBe(21);
  });
});

describe('money aggregation', () => {
  it('spent and category totals derive from dated expenses', () => {
    const s = seedState();
    expect(spentOn(s, s.date)).toBe(750);
    const cats = categorySpend(s);
    const food = cats.find((c) => c.category === 'Food')!;
    expect(food.amount).toBeGreaterThanOrEqual(12400);
    s.expenses.push(stamp({ id: uid(), date: s.date, amount: 100, category: 'Food' }));
    expect(spentOn(s, s.date)).toBe(850);
    expect(categorySpend(s).find((c) => c.category === 'Food')!.amount).toBe(food.amount + 100);
  });
});

const v1Fixture = () => ({
  version: 1, name: 'Maya', theme: 'light', skyMode: 'auto',
  blocks: [{ id: 'b1', title: 'Deep work', start: 570, end: 690, color: '#6c6ce5', mode: 'focus', subtasks: [{ id: 's1', text: 'Outline', done: true }] }],
  tasks: [{ id: 't1', text: 'Send deck', done: false }, { id: 't2', text: 'Done thing', done: true }],
  waterMl: 750, waterGoalMl: 2000, steps: 4280, stepsGoal: 8000,
  stepsWeek: [7200, 9100, 5400, 8300, 6800, 10200, 4280],
  bedtime: 1335, wake: 405, sleepWeek: [7.2, 6.8, 7.5, 7.0, 6.4, 8.1, 7.4],
  habits: [{ id: 'h1', name: 'Medication', icon: '💊', done: true, streak: 21 }],
  goals: [], trips: [],
  jars: [{ id: 'j1', name: 'Rainy-day fund', target: 6000, saved: 5690, monthly: 400, due: '2027-01-15', color: '#f2b84b' }],
  dailyBudget: 60, spentToday: 18,
  expenses: [{ id: 'e1', date: '2026-12-23', amount: 6, category: 'Food' }, { id: 'e2', date: '2026-12-23', amount: 12, category: 'Transport' }],
  categorySpend: [{ category: 'Food', amount: 425, color: '#43b581' }, { category: 'Transport', amount: 140, color: '#4aa3df' }],
  bills: [{ id: 'bill1', name: 'Rent', amount: 950, dueDay: 1, icon: '🏠' }],
  chores: ['Windows', 'Vacuum'],
  members: [{ id: 'm1', name: 'Maya', color: '#e56ca0' }],
  choreHistory: [], plants: [],
  birthdays: [{ id: 'bd1', name: 'Ana', date: '2027-01-03', gift: 'Ceramics' }],
  books: [{ id: 'bk1', title: 'The Lantern Keeper', author: 'Iris Vale', pages: 320, pagesRead: 142, status: 'reading', color: '#6c6ce5', rating: 0 }],
  booksGoal: 24,
  readingLog: [{ date: '2026-12-23', pages: 12 }],
  journal: [{ date: '2026-12-23', mood: 4, text: 'Good day', gratitude: 'Sun' }],
  focusSessions: [], dayNote: 'Pitch first', notesLog: [{ id: 'n1', time: '09:12', text: 'Lunch confirmed' }],
});

describe('v1 → v2 migration', () => {
  it('preserves user data as dated records', () => {
    const s = migrateV1(v1Fixture(), '2026-12-23');
    expect(s.version).toBe(2);
    expect(s.onboarded).toBe(true);
    expect(s.currency).toBe('USD');
    expect(s.blocks[0].date).toBe('2026-12-23');
    expect(todayHealth(s).waterMl).toBe(750);
    expect(todayHealth(s).steps).toBe(4280);
    expect(s.healthDays).toHaveLength(7);
    expect(habitStreak(s, 'h1')).toBe(21);
    expect(s.birthdays[0]).toMatchObject({ month: 1, day: 3 });
    expect(s.bills[0].lastPaidMonth).toBeNull();
    expect(s.chores.map((c) => c.name)).toEqual(['Windows', 'Vacuum']);
    expect(s.dayNotes[0].text).toBe('Pitch first');
    // Category aggregate materialised without double-counting today's expenses
    const cats = categorySpend(s, '2026-12');
    expect(cats.find((c) => c.category === 'Food')!.amount).toBe(425);
    expect(cats.find((c) => c.category === 'Transport')!.amount).toBe(140);
    expect(spentOn(s, '2026-12-23')).toBe(18);
    expect(validateState(s).ok).toBe(true);
  });
  it('parseState accepts v1, v2 and export envelopes; rejects junk', () => {
    expect(parseState(v1Fixture(), '2026-12-23').version).toBe(2);
    const demo = seedState();
    expect(parseState(exportEnvelope(demo), demo.date).name).toBe('Maya');
    expect(() => parseState({ version: 99 })).toThrow(/Unsupported/);
    expect(() => parseState('nope')).toThrow();
    expect(() => parseState({ version: 2, date: 'x' })).toThrow(/Invalid/);
  });
});
