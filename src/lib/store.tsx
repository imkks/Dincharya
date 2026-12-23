import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AppState } from './types';
import { initialState, seedState, freshState, type FreshOptions } from './seed';
import { parseState, exportEnvelope } from './migrations';
import { defaultTimer, live, stamp, timerDue, rollover } from './domain';
import { daysUntilBirthday } from './domain';
import { uid } from './time';
import { nowIso, todayIso } from './time';

/**
 * Storage key intentionally unchanged from v1 ('dayline-state-v1') so existing
 * users' blobs are found and migrated in place instead of orphaned.
 */
export const STORAGE_KEY = 'dayline-state-v1';

interface Store {
  state: AppState;
  update: (fn: (draft: AppState) => void) => void;
  replace: (next: AppState) => void;
  resetDemo: () => void;
  startFresh: (opts?: Partial<FreshOptions>) => void;
  toast: (msg: string) => void;
  celebrate: () => void;
  toasts: { id: number; msg: string }[];
  now: Date;
  storageError: string | null;
  corruptRaw: string | null;
  clearCorrupt: () => void;
  exportJson: () => string;
  importJson: (text: string) => void;
}

const Ctx = createContext<Store | null>(null);

function load(): { state: AppState; corruptRaw: string | null } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { state: initialState(), corruptRaw: null };
    return { state: parseState(JSON.parse(raw)), corruptRaw: null };
  } catch (err) {
    // Corrupt/unsupported blob: keep the raw copy for recovery export,
    // start from a clean state instead of crashing render.
    let raw: string | null = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch { /* unavailable */ }
    console.error('Dincharya: stored data could not be loaded', err);
    return { state: initialState(), corruptRaw: raw };
  }
}

export function DincharyaProvider({ children }: { children: React.ReactNode }) {
  const [boot] = useState(load);
  const [state, setState] = useState<AppState>(boot.state);
  const [corruptRaw, setCorruptRaw] = useState<string | null>(boot.corruptRaw);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([]);
  const [now, setNow] = useState(() => new Date());
  const toastId = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;
  const lastWritten = useRef<string>('');
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();

  const persist = useCallback((s: AppState) => {
    try {
      const text = JSON.stringify(s);
      localStorage.setItem(STORAGE_KEY, text);
      lastWritten.current = text;
      setStorageError(null);
    } catch (err) {
      setStorageError(
        err instanceof DOMException && err.name === 'QuotaExceededError'
          ? 'Storage is full — export your data from Settings, then clear old entries.'
          : 'Could not save to this browser. Export your data from Settings to keep it safe.',
      );
    }
  }, []);

  // Debounced persistence (typing in notes shouldn't stringify per keystroke),
  // flushed on tab hide / unload.
  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => persist(state), 250);
    return () => clearTimeout(saveTimer.current);
  }, [state, persist]);

  useEffect(() => {
    const flush = () => persist(stateRef.current);
    const onVis = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [persist]);

  // Multi-tab sync: adopt writes from other tabs.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue || e.newValue === lastWritten.current) return;
      try { setState(parseState(JSON.parse(e.newValue))); } catch { /* ignore bad writes */ }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Global clock + date rollover check.
  useEffect(() => {
    const t = setInterval(() => {
      setNow(new Date());
      setState((prev) => (prev.date < todayIso() ? rollover(structuredClone(prev) as AppState) : prev));
    }, 30000);
    return () => clearInterval(t);
  }, []);

  const update = useCallback((fn: (draft: AppState) => void) => {
    setState((prev) => {
      const draft = structuredClone(prev) as AppState;
      fn(draft);
      draft.updatedAt = nowIso();
      return draft;
    });
  }, []);

  const replace = useCallback((next: AppState) => {
    setCorruptRaw(null);
    setState(rollover(structuredClone(next) as AppState));
  }, []);
  const resetDemo = useCallback(() => replace(seedState()), [replace]);
  const startFresh = useCallback((opts?: Partial<FreshOptions>) => replace(freshState(opts)), [replace]);

  const toast = useCallback((msg: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3400);
  }, []);

  const [burst, setBurst] = useState(0);
  const celebrate = useCallback(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    setBurst((b) => b + 1);
    setTimeout(() => setBurst(0), 1600);
  }, []);

  // Focus timer completion: endsAt lives in state, so tab switches, reloads
  // and background throttling can't lose or drift the session.
  useEffect(() => {
    const t = setInterval(() => {
      const timer = stateRef.current.focusTimer ?? defaultTimer();
      if (!timerDue(timer, Date.now())) return;
      setState((prev) => {
        const cur = prev.focusTimer ?? defaultTimer();
        if (!timerDue(cur, Date.now())) return prev;
        const draft = structuredClone(prev) as AppState;
        draft.focusSessions.push(stamp({
          id: uid(), date: draft.date, minutes: cur.presetMinutes,
          flower: Math.floor(Math.random() * 5),
        }));
        draft.focusTimer = { presetMinutes: cur.presetMinutes, endsAt: null, remainingSec: cur.presetMinutes * 60 };
        draft.updatedAt = nowIso();
        return draft;
      });
      toast('Session complete — a flower grew in your garden 🌸');
      celebrate();
      try {
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('Focus complete 🌸', { body: 'A flower grew in your Dincharya garden.' });
        }
      } catch { /* notifications are best-effort */ }
    }, 1000);
    return () => clearInterval(t);
  }, [toast, celebrate]);

  // Opt-in local reminders (no backend): checked each minute while the app
  // is open / installed as PWA; each reminder fires at most once per day
  // (water: once per 2h window). Content never includes amounts/journal text.
  useEffect(() => {
    const check = () => {
      const s = stateRef.current;
      const r = s.reminders;
      if (!r || !('Notification' in window) || Notification.permission !== 'granted') return;
      const fire = (key: string, title: string, body: string) => {
        try {
          if (localStorage.getItem(`dincharya-reminded-${key}`)) return;
          localStorage.setItem(`dincharya-reminded-${key}`, '1');
          new Notification(title, { body });
        } catch { /* best-effort */ }
      };
      const nowD = new Date();
      const hour = nowD.getHours();
      if (r.water && hour >= 9 && hour <= 20) {
        const health = s.healthDays.find((h) => h.date === s.date);
        const expected = s.waterGoalMl * Math.min(1, Math.max(0, (hour - 7) / 14));
        if ((health?.waterMl ?? 0) < expected * 0.6) {
          fire(`water-${s.date}-${Math.floor(hour / 2)}`, 'Time for water 💧', 'Tap the bottle in Dincharya to log a glass.');
        }
      }
      if (r.plants && hour >= 9) {
        const thirsty = live(s.plants).filter((pl) =>
          (Date.parse(s.date) - Date.parse(pl.lastWatered)) / 86400000 >= pl.intervalDays);
        if (thirsty.length) fire(`plants-${s.date}`, 'Plants are thirsty 🌱', `${thirsty.map((pl) => pl.name).join(', ')} would love a drink.`);
      }
      if (r.bills && hour >= 9) {
        const due = live(s.bills).filter((b) => b.lastPaidMonth !== s.date.slice(0, 7) &&
          b.dueDay - nowD.getDate() >= 0 && b.dueDay - nowD.getDate() <= 2);
        const bdays = live(s.birthdays).filter((b) => daysUntilBirthday(b, nowD) <= 1);
        if (due.length) fire(`bills-${s.date}`, 'Bill coming up 👛', `${due.map((b) => b.name).join(', ')} due soon.`);
        if (bdays.length) fire(`bdays-${s.date}`, 'Birthday soon 🎂', `${bdays.map((b) => b.name).join(', ')} — plan something kind.`);
      }
      if (r.bedtime) {
        const health = s.healthDays.find((h) => h.date === s.date);
        const bed = health?.bedtime ?? 22 * 60 + 30;
        const mins = hour * 60 + nowD.getMinutes();
        if (mins >= bed - 30 && mins < bed) {
          fire(`bedtime-${s.date}`, 'Wind down 🌙', 'Close the day in Dincharya, then lights out soon.');
        }
      }
    };
    check();
    const t = setInterval(check, 60000);
    return () => clearInterval(t);
  }, []);

  const exportJson = useCallback(
    () => JSON.stringify(exportEnvelope(stateRef.current), null, 2), []);
  const importJson = useCallback((text: string) => {
    replace(parseState(JSON.parse(text))); // throws on invalid — caller surfaces it
  }, [replace]);

  return (
    <Ctx.Provider value={{
      state, update, replace, resetDemo, startFresh, toast, celebrate, toasts, now,
      storageError, corruptRaw, clearCorrupt: () => setCorruptRaw(null),
      exportJson, importJson,
    }}>
      {children}
      {burst > 0 && (
        <div className="confetti" key={burst} aria-hidden>
          {Array.from({ length: 42 }, (_, i) => (
            <span key={i} style={{
              left: `${(i * 37) % 100}%`,
              background: ['#e56ca0', '#f2b84b', '#43b581', '#6c6ce5', '#4aa3df'][i % 5],
              animationDelay: `${(i % 10) * 0.06}s`,
              transform: `rotate(${(i * 53) % 360}deg)`,
            }} />
          ))}
        </div>
      )}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className="toast">✨ {t.msg}</div>)}
      </div>
    </Ctx.Provider>
  );
}

export function useDincharya(): Store {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useDincharya must be used inside DincharyaProvider');
  return ctx;
}
