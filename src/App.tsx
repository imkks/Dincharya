import { useState } from 'react';
import { DaylineProvider, useDayline } from './lib/store';
import type { TabId } from './lib/types';
import Today from './features/Today';
import Plans from './features/Plans';
import Health from './features/Health';
import Money from './features/Money';
import Family from './features/Family';
import Library from './features/Library';
import Journal from './features/Journal';

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'today', label: 'Today', icon: '🌅' },
  { id: 'plans', label: 'Plans', icon: '🏔️' },
  { id: 'health', label: 'Health', icon: '💚' },
  { id: 'money', label: 'Money', icon: '👛' },
  { id: 'family', label: 'Family', icon: '👨‍👩‍👧' },
  { id: 'library', label: 'Library', icon: '📚' },
  { id: 'journal', label: 'Journal', icon: '✍️' },
];

function Shell() {
  const { state, update, resetDemo, toast } = useDayline();
  const [tab, setTab] = useState<TabId>('today');
  const dark = state.theme === 'dark';

  return (
    <div className="shell">
      <nav className="rail" aria-label="Dayline sections">
        <span className="logo" aria-hidden>🌅</span>
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} title={t.label}
            aria-label={t.label} aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => setTab(t.id)}>{t.icon}</button>
        ))}
      </nav>

      <div className="main">
        <header className="topbar">
          <span className="brand">Day<em>line</em></span>
          <nav className="tabs" aria-label="Dayline tabs">
            {TABS.map((t) => (
              <button key={t.id} className={tab === t.id ? 'active' : ''}
                aria-current={tab === t.id ? 'page' : undefined}
                onClick={() => setTab(t.id)}>{t.label}</button>
            ))}
          </nav>
          <button className="icon-btn" title="Reset demo data" aria-label="Reset demo data"
            onClick={() => { resetDemo(); toast('Demo data reset 🌅'); }}>↺</button>
          <button className="icon-btn" title={dark ? 'Light mode' : 'Dark mode'}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => update((d) => { d.theme = dark ? 'light' : 'dark'; })}>
            {dark ? '☀️' : '🌙'}
          </button>
        </header>

        <main>
          {tab === 'today' && <Today />}
          {tab === 'plans' && <Plans />}
          {tab === 'health' && <Health />}
          {tab === 'money' && <Money />}
          {tab === 'family' && <Family />}
          {tab === 'library' && <Library />}
          {tab === 'journal' && <Journal />}
        </main>

        <footer className="muted small" style={{ marginTop: 34, textAlign: 'center' }}>
          Dayline · your day, goals, health, money, family, reading and reflection — all data stays in your browser.
        </footer>
      </div>

      <nav className="bottom-nav" aria-label="Dayline sections">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} aria-label={t.label}
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => setTab(t.id)}>{t.icon}</button>
        ))}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <DaylineProvider>
      <Shell />
    </DaylineProvider>
  );
}
