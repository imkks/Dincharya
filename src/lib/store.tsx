import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AppState } from './types';
import { seedState } from './seed';

const KEY = 'dayline-state-v1';

interface Store {
  state: AppState;
  /** Mutate a deep-cloned draft; the result is persisted to localStorage. */
  update: (fn: (draft: AppState) => void) => void;
  resetDemo: () => void;
  toast: (msg: string) => void;
  toasts: { id: number; msg: string }[];
  now: Date;
}

const Ctx = createContext<Store | null>(null);

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && parsed.version === 1) return parsed;
    }
  } catch {
    /* corrupted storage falls back to seed */
  }
  return seedState();
}

export function DaylineProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(load);
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([]);
  const [now, setNow] = useState(() => new Date());
  const toastId = useRef(0);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage full / unavailable — app keeps working in memory */
    }
    document.documentElement.dataset.theme = state.theme;
  }, [state]);

  // Global clock: sky, dial, "now" block and greeting derive from this.
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const update = useCallback((fn: (draft: AppState) => void) => {
    setState((prev) => {
      const draft = structuredClone(prev) as AppState;
      fn(draft);
      return draft;
    });
  }, []);

  const resetDemo = useCallback(() => {
    setState(seedState());
  }, []);

  const toast = useCallback((msg: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3400);
  }, []);

  return (
    <Ctx.Provider value={{ state, update, resetDemo, toast, toasts, now }}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast">✨ {t.msg}</div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useDayline(): Store {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useDayline must be used inside DaylineProvider');
  return ctx;
}
