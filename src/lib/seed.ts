import type { AppState } from './types';
import { addDays, iso, seeded, uid } from './time';

/**
 * Realistic demo data for "Maya", generated relative to today so the app
 * always looks alive on first open (Goa is always 23 days away, etc).
 */
export function seedState(): AppState {
  const now = new Date();
  const today = iso(now);
  const inDays = (n: number) => iso(addDays(now, n));

  // Reading heatmap: last 84 days, deterministic pattern
  const readingLog = Array.from({ length: 84 }, (_, i) => {
    const d = addDays(now, i - 83);
    const r = seeded(i * 3 + 7);
    const pages = r < 0.18 ? 0 : Math.round(6 + r * 42);
    return { date: iso(d), pages: i === 83 ? 12 : pages };
  });

  // Year in pixels: one mood per elapsed day of this year
  const journal = [];
  const yearStart = new Date(now.getFullYear(), 0, 1);
  const elapsed = Math.floor((now.getTime() - yearStart.getTime()) / 86400000);
  const sampleTexts = [
    'Slow morning, good coffee, pages before phone.',
    'Long walk by the river. Head finally quiet.',
    'Shipped the thing. Small win, big exhale.',
    'Called home. Mom laughed at my cooking again.',
    'Rainy day reading. The Lantern Keeper is lovely.',
    'Gym felt strong today. New personal best.',
    'Tired but grateful. Early night.',
  ];
  for (let i = 0; i <= elapsed; i++) {
    const d = addDays(yearStart, i);
    const r = seeded(i * 5 + 13);
    const mood = (r < 0.08 ? 1 : r < 0.24 ? 2 : r < 0.52 ? 3 : r < 0.82 ? 4 : 5) as 1 | 2 | 3 | 4 | 5;
    const hasText = i % 9 === 0 || i === elapsed;
    journal.push({
      date: iso(d),
      mood,
      text: hasText ? sampleTexts[i % sampleTexts.length] : '',
      gratitude: hasText ? 'Warm light, good people, a clear desk.' : '',
    });
  }

  // Focus garden: sessions across the last 5 days
  const focusSessions = [4, 3, 2, 1, 0].flatMap((back, di) =>
    Array.from({ length: [2, 3, 1, 4, 2][di] }, (_, i) => ({
      id: uid() + di + i,
      date: inDays(-back),
      minutes: 25,
      flower: (di + i) % 5,
    })),
  );

  return {
    version: 1,
    name: 'Maya',
    theme: window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
    skyMode: 'auto',
    blocks: [
      { id: uid(), title: 'Morning pages', start: 7 * 60, end: 7 * 60 + 45, color: '#f2b84b', mode: 'normal', subtasks: [] },
      { id: uid(), title: 'Gym · upper body', start: 8 * 60, end: 9 * 60, color: '#43b581', mode: 'normal', subtasks: [{ id: uid(), text: 'Warm-up', done: true }, { id: uid(), text: 'Main lifts', done: false }] },
      { id: uid(), title: 'Deep work: pitch deck', start: 9 * 60 + 30, end: 11 * 60 + 30, color: '#6c6ce5', mode: 'focus', subtasks: [{ id: uid(), text: 'Outline', done: true }, { id: uid(), text: 'Slides 1–6', done: true }, { id: uid(), text: 'Numbers pass', done: false }, { id: uid(), text: 'Rehearse', done: false }] },
      { id: uid(), title: 'Design review', start: 11 * 60 + 45, end: 12 * 60 + 30, color: '#e56ca0', mode: 'normal', subtasks: [] },
      { id: uid(), title: 'Lunch with Ana', start: 13 * 60, end: 14 * 60, color: '#f28c5a', mode: 'normal', subtasks: [] },
      { id: uid(), title: 'Inbox zero', start: 14 * 60 + 15, end: 15 * 60, color: '#4aa3df', mode: 'normal', subtasks: [] },
      { id: uid(), title: 'Walk + podcast', start: 17 * 60 + 30, end: 18 * 60 + 15, color: '#43b581', mode: 'normal', subtasks: [] },
      { id: uid(), title: 'Reading · Lantern Keeper', start: 21 * 60, end: 21 * 60 + 45, color: '#9b6ce5', mode: 'normal', subtasks: [] },
    ],
    tasks: [
      { id: uid(), text: 'Book Goa flights', done: true },
      { id: uid(), text: 'Water Monty', done: true },
      { id: uid(), text: 'Send pitch deck draft', done: false },
      { id: uid(), text: 'Buy Ana a birthday gift', done: false },
      { id: uid(), text: '10 pages before bed', done: false },
      { id: uid(), text: 'Stretch, 10 minutes', done: false },
      { id: uid(), text: 'Call the landlord', done: false },
    ],
    waterMl: 750,
    waterGoalMl: 2000,
    steps: 4280,
    stepsGoal: 8000,
    stepsWeek: [7200, 9100, 5400, 8300, 6800, 10200, 4280],
    bedtime: 22 * 60 + 15,
    wake: 6 * 60 + 45,
    sleepWeek: [7.2, 6.8, 7.5, 7.0, 6.4, 8.1, 7.4],
    habits: [
      { id: uid(), name: 'Medication', icon: '💊', done: true, streak: 21 },
      { id: uid(), name: 'Stretch', icon: '🧘', done: true, streak: 9 },
      { id: uid(), name: 'Meditate 10m', icon: '🕯️', done: false, streak: 6 },
      { id: uid(), name: 'Vitamins', icon: '🌿', done: true, streak: 14 },
      { id: uid(), name: 'No phone after 22:00', icon: '🌙', done: false, streak: 4 },
      { id: uid(), name: 'Floss', icon: '🦷', done: false, streak: 11 },
    ],
    goals: [
      {
        id: uid(), title: 'Run a half marathon', category: 'Health', deadline: inDays(96), color: '#43b581',
        milestones: [
          { id: uid(), title: 'Sign up', done: true },
          { id: uid(), title: 'Run 10k', done: true },
          { id: uid(), title: 'Long run at 18k', done: false },
          { id: uid(), title: 'Race day', done: false },
        ],
      },
      {
        id: uid(), title: 'Finish first draft', category: 'Writing', deadline: inDays(140), color: '#9b6ce5',
        milestones: [
          { id: uid(), title: 'Outline', done: true },
          { id: uid(), title: 'Chapters 1–5', done: true },
          { id: uid(), title: 'Chapters 6–10', done: false },
          { id: uid(), title: 'Full read-through', done: false },
        ],
      },
      {
        id: uid(), title: 'Save for Bali', category: 'Money', deadline: inDays(180), color: '#f2b84b',
        milestones: [
          { id: uid(), title: '$500 saved', done: true },
          { id: uid(), title: '$1,500 saved', done: false },
          { id: uid(), title: 'Book flights', done: false },
        ],
      },
      {
        id: uid(), title: 'Conversational Spanish', category: 'Learning', deadline: inDays(220), color: '#e56ca0',
        milestones: [
          { id: uid(), title: '100-day streak', done: false },
          { id: uid(), title: 'First conversation', done: false },
          { id: uid(), title: 'Watch a film, no subtitles', done: false },
        ],
      },
    ],
    trips: [
      {
        id: uid(), destination: 'Goa', place: 'Palolem beach', startDate: inDays(23), endDate: inDays(27),
        who: 'Ana + Kiki', budget: 650, scene: 'beach',
        packing: ['Swimsuit', 'Sunscreen', 'Sandals', 'Book', 'Charger', 'Sunglasses'].map((item, i) => ({ id: uid() + i, item, packed: i < 2 })),
      },
      {
        id: uid(), destination: 'Udaipur', place: "Ana's wedding", startDate: inDays(50), endDate: inDays(53),
        who: 'Family', budget: 420, scene: 'mountain',
        packing: ['Outfit ×2', 'Gift', 'Heels', 'Makeup kit', 'ID'].map((item, i) => ({ id: uid() + i, item, packed: i < 1 })),
      },
      {
        id: uid(), destination: 'Kyoto', place: 'Cherry blossom', startDate: inDays(112), endDate: inDays(119),
        who: 'Solo', budget: 1400, scene: 'city',
        packing: ['Passport', 'Rail pass', 'Camera'].map((item, i) => ({ id: uid() + i, item, packed: false })),
      },
    ],
    jars: [
      { id: uid(), name: 'Rainy-day fund', target: 6000, saved: 5690, monthly: 400, due: inDays(31), color: '#f2b84b' },
      { id: uid(), name: 'Goa trip', target: 650, saved: 480, monthly: 150, due: inDays(23), color: '#e56ca0' },
      { id: uid(), name: 'New bike', target: 900, saved: 310, monthly: 100, due: inDays(120), color: '#43b581' },
    ],
    dailyBudget: 60,
    spentToday: 18,
    expenses: [
      { id: uid(), date: today, amount: 6, category: 'Food' },
      { id: uid(), date: today, amount: 12, category: 'Transport' },
    ],
    categorySpend: [
      { category: 'Home', amount: 640, color: '#6c6ce5' },
      { category: 'Food', amount: 425, color: '#43b581' },
      { category: 'Fun', amount: 210, color: '#e56ca0' },
      { category: 'Shopping', amount: 180, color: '#f2b84b' },
      { category: 'Transport', amount: 140, color: '#4aa3df' },
      { category: 'Health', amount: 89, color: '#f28c5a' },
    ],
    bills: [
      { id: uid(), name: 'Rent', amount: 950, dueDay: 1, icon: '🏠' },
      { id: uid(), name: 'Electricity', amount: 64, dueDay: 9, icon: '💡' },
      { id: uid(), name: 'Internet', amount: 45, dueDay: 14, icon: '🌐' },
      { id: uid(), name: 'Gym', amount: 38, dueDay: 18, icon: '🏋️' },
      { id: uid(), name: 'Music', amount: 11, dueDay: 21, icon: '🎵' },
    ],
    chores: ['Windows', 'Fridge clear', 'Sheets', 'Dusting', 'Car wash', 'Vacuum', 'Laundry', 'Bathroom'],
    members: [
      { id: uid(), name: 'Maya', color: '#e56ca0' },
      { id: uid(), name: 'Ana', color: '#4aa3df' },
      { id: uid(), name: 'Kiki', color: '#43b581' },
      { id: uid(), name: 'Rosa', color: '#f2b84b' },
    ],
    choreHistory: [
      { id: uid(), chore: 'Vacuum', member: 'Kiki', date: inDays(-2) },
      { id: uid(), chore: 'Laundry', member: 'Maya', date: inDays(-4) },
      { id: uid(), chore: 'Dusting', member: 'Ana', date: inDays(-6) },
    ],
    plants: [
      { id: uid(), name: 'Monty', species: 'Monstera', intervalDays: 4, lastWatered: inDays(-3), kind: 'leafy' },
      { id: uid(), name: 'Spike', species: 'Cactus', intervalDays: 14, lastWatered: inDays(-9), kind: 'cactus' },
      { id: uid(), name: 'Fernie', species: 'Boston fern', intervalDays: 3, lastWatered: inDays(-3), kind: 'fern' },
      { id: uid(), name: 'Pip', species: 'Succulent', intervalDays: 10, lastWatered: inDays(-2), kind: 'succulent' },
    ],
    birthdays: [
      { id: uid(), name: 'Ana', date: inDays(11), gift: 'Ceramics class voucher' },
      { id: uid(), name: 'Kiki', date: inDays(27), gift: 'Vinyl record' },
      { id: uid(), name: 'Rosa', date: inDays(74), gift: 'Garden gloves + seeds' },
    ],
    books: [
      { id: uid(), title: 'The Lantern Keeper', author: 'Iris Vale', pages: 320, pagesRead: 142, status: 'reading', color: '#6c6ce5', rating: 0 },
      { id: uid(), title: 'Salt & Cinder', author: 'M. Okafor', pages: 288, pagesRead: 288, status: 'finished', color: '#f28c5a', rating: 5 },
      { id: uid(), title: 'A Field Guide to Clouds', author: 'June Park', pages: 196, pagesRead: 196, status: 'finished', color: '#4aa3df', rating: 4 },
      { id: uid(), title: 'The Night Train', author: 'T. Alvarez', pages: 352, pagesRead: 0, status: 'to-read', color: '#2e3a59', rating: 0 },
      { id: uid(), title: 'Honey & Smoke', author: 'R. Haddad', pages: 264, pagesRead: 0, status: 'to-read', color: '#e5a13c', rating: 0 },
      { id: uid(), title: 'Small Hours', author: 'E. Lindqvist', pages: 224, pagesRead: 224, status: 'finished', color: '#43b581', rating: 5 },
      { id: uid(), title: 'The Cartographer', author: 'P. Nair', pages: 410, pagesRead: 0, status: 'to-read', color: '#9b6ce5', rating: 0 },
      { id: uid(), title: 'Winter Bees', author: 'S. Moreau', pages: 180, pagesRead: 180, status: 'finished', color: '#e56ca0', rating: 4 },
    ],
    readingLog,
    booksGoal: 24,
    journal,
    focusSessions,
    dayNote: 'Pitch deck first, everything else can wait. Evening walk if the rain holds off.',
    notesLog: [
      { id: uid(), time: '09:12', text: 'Ana confirmed lunch at 13:00.' },
      { id: uid(), time: '08:40', text: 'Idea: lantern festival for the journal cover.' },
    ],
  };
}
