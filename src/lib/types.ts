export type ID = string;
export type TabId = 'today' | 'plans' | 'health' | 'money' | 'family' | 'library' | 'journal';
export type SkyMode = 'auto' | 'sunrise' | 'day' | 'sunset' | 'night';
export type Theme = 'light' | 'dark';
export type ModuleId = 'water' | 'steps' | 'reading' | 'budget' | 'focus' | 'habits';

/** Sync-ready fields carried by every record (future Supabase sync). */
export interface SyncFields { updatedAt: string; deletedAt: string | null }

export interface Subtask extends SyncFields { id: ID; text: string; done: boolean }
export interface Block extends SyncFields {
  id: ID; date: string; title: string; start: number; end: number;
  color: string; mode: 'focus' | 'normal'; subtasks: Subtask[];
}
export interface Task extends SyncFields { id: ID; date: string; text: string; done: boolean }
export interface Milestone extends SyncFields { id: ID; title: string; done: boolean }
export interface Goal extends SyncFields { id: ID; title: string; category: string; deadline: string; color: string; milestones: Milestone[] }
export interface PackingItem extends SyncFields { id: ID; item: string; packed: boolean }
export interface Trip extends SyncFields {
  id: ID; destination: string; place: string; startDate: string; endDate: string;
  who: string; budget: number; scene: 'beach' | 'mountain' | 'city'; packing: PackingItem[];
}
export interface Habit extends SyncFields { id: ID; name: string; icon: string }
export interface HabitLog extends SyncFields { id: ID; habitId: ID; date: string; done: boolean }
export interface HealthDay extends SyncFields {
  id: ID; date: string; waterMl: number; steps: number;
  bedtime: number; wake: number; sleepMinutes: number;
}
export interface WaterEvent extends SyncFields { id: ID; date: string; ml: number }
export interface Jar extends SyncFields { id: ID; name: string; target: number; saved: number; monthly: number; due: string; color: string }
export interface JarDeposit extends SyncFields { id: ID; jarId: ID; date: string; amount: number }
export interface Expense extends SyncFields { id: ID; date: string; amount: number; category: string }
export interface Bill extends SyncFields { id: ID; name: string; amount: number; dueDay: number; icon: string; lastPaidMonth: string | null }
export interface Member extends SyncFields { id: ID; name: string; color: string }
export interface Chore extends SyncFields { id: ID; name: string }
export interface ChoreResult extends SyncFields { id: ID; chore: string; member: string; date: string }
export interface Plant extends SyncFields { id: ID; name: string; species: string; intervalDays: number; lastWatered: string; kind: 'leafy' | 'cactus' | 'fern' | 'succulent' }
export interface Birthday extends SyncFields { id: ID; name: string; month: number; day: number; birthYear: number | null; gift: string }
export interface Book extends SyncFields {
  id: ID; title: string; author: string; pages: number; pagesRead: number;
  status: 'to-read' | 'reading' | 'finished'; color: string; rating: number;
  finishedDate: string | null; archived: boolean;
}
export interface ReadingDay extends SyncFields { id: ID; date: string; pages: number }
export interface PageEvent extends SyncFields { id: ID; bookId: ID; date: string; pages: number }
export interface JournalEntry extends SyncFields { id: ID; date: string; mood: 1 | 2 | 3 | 4 | 5; text: string; gratitude: string }
export interface FocusSession extends SyncFields { id: ID; date: string; minutes: number; flower: number }
export interface NoteEntry extends SyncFields { id: ID; date: string; time: string; text: string }
export interface DayNote extends SyncFields { id: ID; date: string; text: string }
export interface DayArchive {
  date: string; tasksDone: number; tasksTotal: number;
  waterMl: number; steps: number; spent: number; habitsDone: number; habitsTotal: number;
}

export interface AppState {
  version: 2;
  date: string;
  onboarded: boolean;
  isDemo: boolean;
  name: string;
  theme: Theme;
  skyMode: SkyMode;
  currency: string;
  modules: ModuleId[];
  waterGoalMl: number;
  stepsGoal: number;
  sleepGoalMinutes: number;
  dailyBudget: number;
  booksGoal: number;
  blocks: Block[];
  tasks: Task[];
  healthDays: HealthDay[];
  waterEvents: WaterEvent[];
  habits: Habit[];
  habitLogs: HabitLog[];
  goals: Goal[];
  trips: Trip[];
  jars: Jar[];
  jarDeposits: JarDeposit[];
  expenses: Expense[];
  bills: Bill[];
  chores: Chore[];
  members: Member[];
  choreHistory: ChoreResult[];
  plants: Plant[];
  birthdays: Birthday[];
  books: Book[];
  readingLog: ReadingDay[];
  pageEvents: PageEvent[];
  journal: JournalEntry[];
  focusSessions: FocusSession[];
  dayNotes: DayNote[];
  notesLog: NoteEntry[];
  archives: DayArchive[];
  /** Phase 2: focus timer persisted so it survives tab switch/reload. */
  focusTimer?: { presetMinutes: number; endsAt: number | null; remainingSec: number };
  /** Phase 4: opt-in local reminders (Notification API, no backend). */
  reminders?: { water: boolean; plants: boolean; bills: boolean; bedtime: boolean };
  /** Phase 4: optional PIN lock (SHA-256 hex of PIN, never the PIN itself). */
  pinHash?: string | null;
  updatedAt: string;
}

export const SCHEMA_VERSION = 2 as const;
