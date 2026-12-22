export type ID = string;
export type TabId = 'today' | 'plans' | 'health' | 'money' | 'family' | 'library' | 'journal';
export type SkyMode = 'auto' | 'sunrise' | 'day' | 'sunset' | 'night';
export type Theme = 'light' | 'dark';

export interface Subtask { id: ID; text: string; done: boolean }
export interface Block {
  id: ID; title: string; start: number; end: number; // minutes since midnight
  color: string; mode: 'focus' | 'normal'; subtasks: Subtask[];
}
export interface Task { id: ID; text: string; done: boolean }
export interface Milestone { id: ID; title: string; done: boolean }
export interface Goal { id: ID; title: string; category: string; deadline: string; color: string; milestones: Milestone[] }
export interface PackingItem { id: ID; item: string; packed: boolean }
export interface Trip {
  id: ID; destination: string; place: string; startDate: string; endDate: string;
  who: string; budget: number; scene: 'beach' | 'mountain' | 'city'; packing: PackingItem[];
}
export interface Habit { id: ID; name: string; icon: string; done: boolean; streak: number }
export interface Jar { id: ID; name: string; target: number; saved: number; monthly: number; due: string; color: string }
export interface Expense { id: ID; date: string; amount: number; category: string }
export interface Bill { id: ID; name: string; amount: number; dueDay: number; icon: string }
export interface Member { id: ID; name: string; color: string }
export interface ChoreResult { id: ID; chore: string; member: string; date: string }
export interface Plant { id: ID; name: string; species: string; intervalDays: number; lastWatered: string; kind: 'leafy' | 'cactus' | 'fern' | 'succulent' }
export interface Birthday { id: ID; name: string; date: string; gift: string }
export interface Book {
  id: ID; title: string; author: string; pages: number; pagesRead: number;
  status: 'to-read' | 'reading' | 'finished'; color: string; rating: number;
}
export interface ReadingDay { date: string; pages: number }
export interface JournalEntry { date: string; mood: 1 | 2 | 3 | 4 | 5; text: string; gratitude: string }
export interface FocusSession { id: ID; date: string; minutes: number; flower: number }
export interface NoteEntry { id: ID; time: string; text: string }

export interface AppState {
  version: number;
  name: string;
  theme: Theme;
  skyMode: SkyMode;
  blocks: Block[];
  tasks: Task[];
  waterMl: number;
  waterGoalMl: number;
  steps: number;
  stepsGoal: number;
  stepsWeek: number[]; // last 7 days, today last
  bedtime: number; // minutes since midnight (may be < 12*60 meaning after midnight handled by value)
  wake: number;
  sleepWeek: number[]; // hours, last 7 nights
  habits: Habit[];
  goals: Goal[];
  trips: Trip[];
  jars: Jar[];
  dailyBudget: number;
  spentToday: number;
  expenses: Expense[];
  categorySpend: { category: string; amount: number; color: string }[];
  bills: Bill[];
  chores: string[];
  members: Member[];
  choreHistory: ChoreResult[];
  plants: Plant[];
  birthdays: Birthday[];
  books: Book[];
  readingLog: ReadingDay[];
  booksGoal: number;
  journal: JournalEntry[];
  focusSessions: FocusSession[];
  dayNote: string;
  notesLog: NoteEntry[];
}
