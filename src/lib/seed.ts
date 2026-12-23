import type { AppState, ModuleId } from './types';
import { stamp, sleepDurationMinutes } from './domain';
import { addDays, iso, nowIso, seeded, todayIso, uid } from './time';

const ALL_MODULES: ModuleId[] = ['water', 'steps', 'reading', 'budget', 'focus', 'habits'];
const theme = (): AppState['theme'] =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

function base(name: string): AppState {
  return {
    version: 2, date: todayIso(), onboarded: false, isDemo: false, name,
    theme: theme(), skyMode: 'auto', currency: 'INR', modules: [...ALL_MODULES],
    waterGoalMl: 2000, stepsGoal: 8000, sleepGoalMinutes: 480, dailyBudget: 1500, booksGoal: 24,
    blocks: [], tasks: [], healthDays: [], waterEvents: [], habits: [], habitLogs: [],
    goals: [], trips: [], jars: [], jarDeposits: [], expenses: [], bills: [], chores: [],
    members: [], choreHistory: [], plants: [], birthdays: [], books: [], readingLog: [],
    pageEvents: [], journal: [], focusSessions: [], dayNotes: [], notesLog: [], archives: [],
    updatedAt: nowIso(),
  };
}

export interface FreshOptions {
  name: string; bedtime: number; wake: number; modules: ModuleId[];
  template: 'work' | 'study' | 'slow' | 'blank'; goal: string; habit: string;
}

/** A real user's empty starting state (onboarding / start fresh). */
export function freshState(opts?: Partial<FreshOptions>): AppState {
  const s = base(opts?.name?.trim() || 'Friend');
  const today = s.date;
  const bedtime = opts?.bedtime ?? 22 * 60 + 30;
  const wake = opts?.wake ?? 6 * 60 + 30;
  s.onboarded = true;
  if (opts?.modules?.length) s.modules = opts.modules;
  s.healthDays.push(stamp({
    id: uid(), date: today, waterMl: 0, steps: 0, bedtime, wake,
    sleepMinutes: sleepDurationMinutes(bedtime, wake),
  }));
  const templates: Record<string, [string, number, number, string][]> = {
    work: [['Morning pages', 7 * 60, 7 * 60 + 30, '#f2b84b'], ['Deep work', 9 * 60 + 30, 11 * 60 + 30, '#6c6ce5'], ['Lunch', 13 * 60, 14 * 60, '#f28c5a'], ['Walk', 17 * 60 + 30, 18 * 60 + 15, '#43b581']],
    study: [['Revision', 7 * 60, 8 * 60, '#4aa3df'], ['Deep study', 9 * 60, 11 * 60, '#6c6ce5'], ['Practice questions', 15 * 60, 16 * 60 + 30, '#9b6ce5'], ['Reading', 21 * 60, 21 * 60 + 30, '#e56ca0']],
    slow: [['Slow morning', 8 * 60, 9 * 60, '#f2b84b'], ['Walk outside', 10 * 60, 10 * 60 + 45, '#43b581'], ['Reading', 16 * 60, 17 * 60, '#9b6ce5']],
    blank: [],
  };
  s.blocks = (templates[opts?.template ?? 'blank'] ?? []).map(([title, start, end, color]) =>
    stamp({ id: uid(), date: today, title, start, end, color, mode: 'normal' as const, subtasks: [] }));
  if (opts?.goal?.trim()) {
    s.goals.push(stamp({
      id: uid(), title: opts.goal.trim(), category: 'Personal',
      deadline: iso(addDays(new Date(), 90)), color: '#43b581',
      milestones: [stamp({ id: uid(), title: 'First step', done: false })],
    }));
  }
  if (opts?.habit?.trim()) s.habits.push(stamp({ id: uid(), name: opts.habit.trim(), icon: '🌿' }));
  s.chores = ['Windows', 'Fridge clear', 'Sheets', 'Dusting', 'Car wash', 'Vacuum', 'Laundry', 'Bathroom']
    .map((name) => stamp({ id: uid(), name }));
  s.members = [stamp({ id: uid(), name: s.name, color: '#e56ca0' })];
  return s;
}

/** First-run state before onboarding: empty, not yet onboarded. */
export function initialState(): AppState {
  const s = freshState({ name: 'Friend', template: 'blank' });
  s.onboarded = false;
  return s;
}

/** Realistic demo data for "Maya", generated relative to today. */
export function seedState(): AppState {
  const now = new Date();
  const today = iso(now);
  const inDays = (n: number) => iso(addDays(now, n));
  const s = base('Maya');
  s.onboarded = true; s.isDemo = true;

  const readingLog = Array.from({ length: 84 }, (_, i) => {
    const r = seeded(i * 3 + 7);
    return stamp({ id: uid(), date: inDays(i - 83), pages: i === 83 ? 12 : r < 0.18 ? 0 : Math.round(6 + r * 42) });
  });
  s.readingLog = readingLog;

  const yearStart = new Date(now.getFullYear(), 0, 1);
  const elapsed = Math.floor((now.getTime() - yearStart.getTime()) / 86400000);
  const sampleTexts = [
    'Slow morning, good coffee, pages before phone.', 'Long walk by the river. Head finally quiet.',
    'Shipped the thing. Small win, big exhale.', 'Called home. Mom laughed at my cooking again.',
    'Rainy day reading. The Lantern Keeper is lovely.', 'Gym felt strong today. New personal best.',
    'Tired but grateful. Early night.',
  ];
  for (let i = 0; i <= elapsed; i++) {
    const r = seeded(i * 5 + 13);
    const hasText = i % 9 === 0 || i === elapsed;
    s.journal.push(stamp({
      id: uid(), date: iso(addDays(yearStart, i)),
      mood: (r < 0.08 ? 1 : r < 0.24 ? 2 : r < 0.52 ? 3 : r < 0.82 ? 4 : 5) as 1 | 2 | 3 | 4 | 5,
      text: hasText ? sampleTexts[i % sampleTexts.length] : '',
      gratitude: hasText ? 'Warm light, good people, a clear desk.' : '',
    }));
  }

  s.focusSessions = [4, 3, 2, 1, 0].flatMap((back, di) =>
    Array.from({ length: [2, 3, 1, 4, 2][di] }, (_, i) =>
      stamp({ id: uid(), date: inDays(-back), minutes: 25, flower: (di + i) % 5 })));

  const block = (title: string, start: number, end: number, color: string, mode: 'focus' | 'normal' = 'normal',
    subtasks: [string, boolean][] = []) => stamp({
      id: uid(), date: today, title, start, end, color, mode,
      subtasks: subtasks.map(([text, done]) => stamp({ id: uid(), text, done })),
    });
  s.blocks = [
    block('Morning pages', 420, 465, '#f2b84b'),
    block('Gym · upper body', 480, 540, '#43b581', 'normal', [['Warm-up', true], ['Main lifts', false]]),
    block('Deep work: pitch deck', 570, 690, '#6c6ce5', 'focus', [['Outline', true], ['Slides 1–6', true], ['Numbers pass', false], ['Rehearse', false]]),
    block('Design review', 705, 750, '#e56ca0'),
    block('Lunch with Ana', 780, 840, '#f28c5a'),
    block('Inbox zero', 855, 900, '#4aa3df'),
    block('Walk + podcast', 1050, 1095, '#43b581'),
    block('Reading · Lantern Keeper', 1260, 1305, '#9b6ce5'),
  ];
  // Tomorrow has real (different) blocks so previews/week view are honest.
  s.blocks.push(
    stamp({ id: uid(), date: inDays(1), title: 'Morning pages', start: 420, end: 465, color: '#f2b84b', mode: 'normal' as const, subtasks: [] }),
    stamp({ id: uid(), date: inDays(1), title: 'Gym · legs', start: 480, end: 540, color: '#43b581', mode: 'normal' as const, subtasks: [] }),
    stamp({ id: uid(), date: inDays(1), title: 'Deep work: prototype', start: 570, end: 690, color: '#6c6ce5', mode: 'focus' as const, subtasks: [] }),
  );
  s.tasks = [
    ['Book Goa flights', true], ['Water Monty', true], ['Send pitch deck draft', false],
    ['Buy Ana a birthday gift', false], ['10 pages before bed', false],
    ['Stretch, 10 minutes', false], ['Call the landlord', false],
  ].map(([text, done]) => stamp({ id: uid(), date: today, text: text as string, done: done as boolean }));

  // Dated health history: last 7 days (today last), sleep in minutes.
  const stepsWeek = [7200, 9100, 5400, 8300, 6800, 10200, 4280];
  const sleepWeekH = [7.2, 6.8, 7.5, 7.0, 6.4, 8.1, 7.4];
  s.healthDays = stepsWeek.map((steps, i) => {
    const bedtime = 22 * 60 + 15, wake = 6 * 60 + 45;
    return stamp({
      id: uid(), date: inDays(i - 6), waterMl: i === 6 ? 750 : 1500 + i * 100, steps,
      bedtime, wake, sleepMinutes: i === 6 ? sleepDurationMinutes(bedtime, wake) : Math.round(sleepWeekH[i] * 60),
    });
  });
  s.waterEvents = [250, 250, 250].map((ml) => stamp({ id: uid(), date: today, ml }));

  const habitDefs: [string, string, boolean, number][] = [
    ['Medication', '💊', true, 21], ['Stretch', '🧘', true, 9], ['Meditate 10m', '🕯️', false, 6],
    ['Vitamins', '🌿', true, 14], ['No phone after 22:00', '🌙', false, 4], ['Floss', '🦷', false, 11],
  ];
  for (const [name, icon, doneToday, streak] of habitDefs) {
    const habit = stamp({ id: uid(), name, icon });
    s.habits.push(habit);
    // Backfill dated logs so the streak is computed, not stored.
    const days = doneToday ? streak : streak;
    for (let back = doneToday ? days - 1 : days; back >= (doneToday ? 0 : 1); back--) {
      s.habitLogs.push(stamp({ id: uid(), habitId: habit.id, date: inDays(-back), done: true }));
    }
  }

  const goal = (title: string, category: string, days: number, color: string, ms: [string, boolean][]) => stamp({
    id: uid(), title, category, deadline: inDays(days), color,
    milestones: ms.map(([t, done]) => stamp({ id: uid(), title: t, done })),
  });
  s.goals = [
    goal('Run a half marathon', 'Health', 96, '#43b581', [['Sign up', true], ['Run 10k', true], ['Long run at 18k', false], ['Race day', false]]),
    goal('Finish first draft', 'Writing', 140, '#9b6ce5', [['Outline', true], ['Chapters 1–5', true], ['Chapters 6–10', false], ['Full read-through', false]]),
    goal('Save for Bali', 'Money', 180, '#f2b84b', [['₹40,000 saved', true], ['₹1,20,000 saved', false], ['Book flights', false]]),
    goal('Conversational Spanish', 'Learning', 220, '#e56ca0', [['100-day streak', false], ['First conversation', false], ['Watch a film, no subtitles', false]]),
  ];

  const trip = (destination: string, place: string, start: number, end: number, who: string, budget: number,
    scene: 'beach' | 'mountain' | 'city', packing: string[], packedCount: number) => stamp({
      id: uid(), destination, place, startDate: inDays(start), endDate: inDays(end), who, budget, scene,
      packing: packing.map((item, i) => stamp({ id: uid(), item, packed: i < packedCount })),
    });
  s.trips = [
    trip('Goa', 'Palolem beach', 23, 27, 'Ana + Kiki', 52000, 'beach', ['Swimsuit', 'Sunscreen', 'Sandals', 'Book', 'Charger', 'Sunglasses'], 2),
    trip('Udaipur', "Ana's wedding", 50, 53, 'Family', 34000, 'mountain', ['Outfit ×2', 'Gift', 'Heels', 'Makeup kit', 'ID'], 1),
    trip('Kyoto', 'Cherry blossom', 112, 119, 'Solo', 180000, 'city', ['Passport', 'Rail pass', 'Camera'], 0),
  ];

  s.jars = [
    stamp({ id: uid(), name: 'Rainy-day fund', target: 500000, saved: 455000, monthly: 30000, due: inDays(31), color: '#f2b84b' }),
    stamp({ id: uid(), name: 'Goa trip', target: 52000, saved: 38400, monthly: 12000, due: inDays(23), color: '#e56ca0' }),
    stamp({ id: uid(), name: 'New bike', target: 72000, saved: 24800, monthly: 8000, due: inDays(120), color: '#43b581' }),
  ];
  s.jarDeposits = s.jars.map((j) => stamp({ id: uid(), jarId: j.id, date: inDays(-30), amount: j.saved }));

  // This month's expenses (donut derives from these) + today's two.
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const catTotals: [string, number][] = [['Home', 32000], ['Food', 12400], ['Fun', 6800], ['Shopping', 5400], ['Transport', 4200], ['Health', 2900]];
  for (const [category, total] of catTotals) {
    const when = iso(new Date(monthStart.getTime() + 2 * 86400000)) <= today
      ? iso(new Date(monthStart.getTime() + 2 * 86400000)) : today;
    s.expenses.push(stamp({ id: uid(), date: when, amount: total, category }));
  }
  s.expenses.push(
    stamp({ id: uid(), date: today, amount: 450, category: 'Food' }),
    stamp({ id: uid(), date: today, amount: 300, category: 'Transport' }),
  );
  s.bills = [
    ['Rent', 28000, 1, '🏠'], ['Electricity', 2100, 9, '💡'], ['Internet', 999, 14, '🌐'],
    ['Gym', 1500, 18, '🏋️'], ['Music', 149, 21, '🎵'],
  ].map(([name, amount, dueDay, icon]) => stamp({
    id: uid(), name: name as string, amount: amount as number, dueDay: dueDay as number,
    icon: icon as string, lastPaidMonth: null,
  }));

  s.chores = ['Windows', 'Fridge clear', 'Sheets', 'Dusting', 'Car wash', 'Vacuum', 'Laundry', 'Bathroom']
    .map((name) => stamp({ id: uid(), name }));
  s.members = [['Maya', '#e56ca0'], ['Ana', '#4aa3df'], ['Kiki', '#43b581'], ['Rosa', '#f2b84b']]
    .map(([name, color]) => stamp({ id: uid(), name, color }));
  s.choreHistory = [['Vacuum', 'Kiki', -2], ['Laundry', 'Maya', -4], ['Dusting', 'Ana', -6]]
    .map(([chore, member, back]) => stamp({ id: uid(), chore: chore as string, member: member as string, date: inDays(back as number) }));

  s.plants = [
    stamp({ id: uid(), name: 'Monty', species: 'Monstera', intervalDays: 4, lastWatered: inDays(-3), kind: 'leafy' as const }),
    stamp({ id: uid(), name: 'Spike', species: 'Cactus', intervalDays: 14, lastWatered: inDays(-9), kind: 'cactus' as const }),
    stamp({ id: uid(), name: 'Fernie', species: 'Boston fern', intervalDays: 3, lastWatered: inDays(-3), kind: 'fern' as const }),
    stamp({ id: uid(), name: 'Pip', species: 'Succulent', intervalDays: 10, lastWatered: inDays(-2), kind: 'succulent' as const }),
  ];
  const birthday = (name: string, inD: number, gift: string) => {
    const d = addDays(now, inD);
    return stamp({ id: uid(), name, month: d.getMonth() + 1, day: d.getDate(), birthYear: null, gift });
  };
  s.birthdays = [birthday('Ana', 11, 'Ceramics class voucher'), birthday('Kiki', 27, 'Vinyl record'), birthday('Rosa', 74, 'Garden gloves + seeds')];

  const book = (title: string, author: string, pages: number, pagesRead: number,
    status: 'to-read' | 'reading' | 'finished', color: string, rating: number, finishedDaysAgo: number | null) => stamp({
      id: uid(), title, author, pages, pagesRead, status, color, rating,
      finishedDate: finishedDaysAgo === null ? null : inDays(-finishedDaysAgo), archived: false,
    });
  s.books = [
    book('The Lantern Keeper', 'Iris Vale', 320, 142, 'reading', '#6c6ce5', 0, null),
    book('Salt & Cinder', 'M. Okafor', 288, 288, 'finished', '#f28c5a', 5, 21),
    book('A Field Guide to Clouds', 'June Park', 196, 196, 'finished', '#4aa3df', 4, 48),
    book('The Night Train', 'T. Alvarez', 352, 0, 'to-read', '#2e3a59', 0, null),
    book('Honey & Smoke', 'R. Haddad', 264, 0, 'to-read', '#e5a13c', 0, null),
    book('Small Hours', 'E. Lindqvist', 224, 224, 'finished', '#43b581', 5, 80),
    book('The Cartographer', 'P. Nair', 410, 0, 'to-read', '#9b6ce5', 0, null),
    book('Winter Bees', 'S. Moreau', 180, 180, 'finished', '#e56ca0', 4, 110),
  ];
  // Earlier finished books this year (archived off the shelf) so the goal ring
  // counts real finishedDates instead of a hardcoded offset.
  for (let i = 0; i < 18; i++) {
    const finished = addDays(yearStart, Math.floor((elapsed * (i + 1)) / 19));
    s.books.push(stamp({
      id: uid(), title: `Earlier read ${i + 1}`, author: '—', pages: 240, pagesRead: 240,
      status: 'finished' as const, color: '#a5a0c4', rating: 4,
      finishedDate: iso(finished), archived: true,
    }));
  }
  s.pageEvents = [stamp({ id: uid(), bookId: s.books[0].id, date: today, pages: 12 })];

  s.dayNotes = [stamp({ id: uid(), date: today, text: 'Pitch deck first, everything else can wait. Evening walk if the rain holds off.' })];
  s.notesLog = [
    stamp({ id: uid(), date: today, time: '09:12', text: 'Ana confirmed lunch at 13:00.' }),
    stamp({ id: uid(), date: today, time: '08:40', text: 'Idea: lantern festival for the journal cover.' }),
  ];
  return s;
}
