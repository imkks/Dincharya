import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { DincharyaProvider, useDincharya } from './lib/store';
import type { TabId } from './lib/types';
import { ErrorBoundary, Modal } from './components/ui';
import { Onboarding, SettingsModal } from './features/Settings';
import { sha256Hex } from './lib/pin';

const Today = lazy(() => import('./features/Today'));
const Plans = lazy(() => import('./features/Plans'));
const Health = lazy(() => import('./features/Health'));
const Money = lazy(() => import('./features/Money'));
const Family = lazy(() => import('./features/Family'));
const Library = lazy(() => import('./features/Library'));
const Journal = lazy(() => import('./features/Journal'));

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'today', label: 'Today', icon: '🌅' },
  { id: 'plans', label: 'Plans', icon: '🏔️' },
  { id: 'health', label: 'Health', icon: '💚' },
  { id: 'money', label: 'Money', icon: '👛' },
  { id: 'family', label: 'Family', icon: '👨‍👩‍👧' },
  { id: 'library', label: 'Library', icon: '📚' },
  { id: 'journal', label: 'Journal', icon: '✍️' },
];

type Route = TabId | 'privacy';
const tabFromHash = (): Route => {
  const h = window.location.hash.replace('#/', '').replace('#', '');
  if (h === 'privacy') return 'privacy';
  return (TABS.some((t) => t.id === h) ? h : 'today') as TabId;
};

function PinGate({ onUnlock }: { onUnlock: () => void }) {
  const { state } = useDincharya();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  return (
    <div className="main"><div className="onboard"><form className="card" style={{ textAlign: 'center' }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (await sha256Hex(pin) === state.pinHash) onUnlock();
        else { setError('Wrong PIN — try again.'); setPin(''); }
      }}>
      <span aria-hidden style={{ fontSize: 44 }}>🔒</span>
      <h1 style={{ fontSize: 28, margin: '10px 0' }}>Dincharya is locked</h1>
      <div className="field"><label htmlFor="pin-input">PIN</label>
        <input id="pin-input" className="text-input" type="password" inputMode="numeric" autoFocus
          autoComplete="current-password" value={pin} onChange={(e) => setPin(e.target.value)} /></div>
      {error && <p role="alert" className="small" style={{ color: '#e5484d' }}>{error}</p>}
      <button className="btn" type="submit">Unlock</button>
      <p className="muted small" style={{ marginTop: 12 }}>
        Forgot it? The PIN only guards this browser UI — your data is still in
        local storage and can be exported by clearing the lock in site data.
      </p>
    </form></div></div>
  );
}

function PrivacyPage({ goTab }: { goTab: (t: TabId) => void }) {
  return (
    <div className="card" style={{ maxWidth: 760, margin: '24px auto', lineHeight: 1.65 }}>
      <h1 style={{ marginBottom: 12 }}>Privacy — Dincharya</h1>
      <p><strong>Your data stays on your device.</strong> Dincharya is local-first:
        everything you log (day plan, health, money, family, reading, journal)
        is stored only in this browser's local storage. There is no account,
        no server copy, and nothing is sold or shared.</p>
      <h3 style={{ margin: '18px 0 6px' }}>What is stored</h3>
      <p>Your planner entries, settings, and (if you set one) a hashed PIN —
        never the PIN itself. Clearing this site's data in your browser erases
        everything, so export a JSON backup from Settings regularly.</p>
      <h3 style={{ margin: '18px 0 6px' }}>Notifications &amp; reminders</h3>
      <p>Reminders are opt-in (Settings) and generated locally on your device.
        Notification text never includes journal, health amounts, or money details.</p>
      <h3 style={{ margin: '18px 0 6px' }}>Analytics &amp; errors</h3>
      <p>Off by default. If a future deployment enables privacy-respecting
        analytics or error reporting, it will be opt-in, content-free, and
        disclosed here before it ships.</p>
      <h3 style={{ margin: '18px 0 6px' }}>Your controls</h3>
      <p>Export everything as JSON, import it elsewhere, erase all data, or set
        a PIN lock — all from Settings, no account needed.</p>
      <p className="muted small" style={{ marginTop: 16 }}>Last updated: December 2026.</p>
      <button className="btn" style={{ marginTop: 14 }} onClick={() => goTab('today')}>← Back to Today</button>
    </div>
  );
}

function Shell() {
  const { state, update, resetDemo, toast, storageError, corruptRaw, clearCorrupt } = useDincharya();
  const [route, setRoute] = useState<Route>(tabFromHash);
  const [settings, setSettings] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [unlocked, setUnlocked] = useState(() => sessionStorage.getItem('dincharya-unlocked') === '1');
  const [updateReady, setUpdateReady] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const dark = state.theme === 'dark';
  const tab: TabId = route === 'privacy' ? 'today' : route;

  const go = useCallback((r: Route) => {
    setRoute(r);
    window.location.hash = `/${r}`;
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const onUpdate = () => setUpdateReady(true);
    window.addEventListener('dincharya-sw-update', onUpdate);
    return () => window.removeEventListener('dincharya-sw-update', onUpdate);
  }, []);

  if (!state.onboarded) {
    return (<div className="main"><Onboarding /></div>);
  }
  if (state.pinHash && !unlocked) {
    return <PinGate onUnlock={() => { sessionStorage.setItem('dincharya-unlocked', '1'); setUnlocked(true); }} />;
  }

  const downloadRaw = () => {
    const blob = new Blob([corruptRaw ?? ''], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'dincharya-recovery.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const onTabKey = (e: React.KeyboardEvent, idx: number) => {
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = (idx + 1) % TABS.length;
    if (e.key === 'ArrowLeft') next = (idx - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = TABS.length - 1;
    if (next !== null) {
      e.preventDefault();
      go(TABS[next].id);
      tabRefs.current[next]?.focus();
    }
  };

  return (
    <div className="shell">
      <nav className="rail" aria-label="Dincharya sections">
        <span className="logo" aria-hidden>🌅</span>
        {TABS.map((t) => (
          <button key={t.id} className={route === t.id ? 'active' : ''} title={t.label}
            aria-label={t.label} aria-current={route === t.id ? 'page' : undefined}
            onClick={() => go(t.id)}>{t.icon}</button>
        ))}
      </nav>

      <div className="main">
        <header className="topbar">
          <span className="brand">Din<em>charya</em></span>
          <nav className="tabs" role="tablist" aria-label="Dincharya tabs">
            {TABS.map((t, i) => (
              <button key={t.id} role="tab" id={`tab-${t.id}`}
                ref={(el) => { tabRefs.current[i] = el; }}
                aria-selected={route === t.id} aria-controls={`panel-${t.id}`}
                tabIndex={route === t.id ? 0 : -1}
                className={route === t.id ? 'active' : ''}
                onKeyDown={(e) => onTabKey(e, i)}
                onClick={() => go(t.id)}>{t.label}</button>
            ))}
          </nav>
          <button className="icon-btn" title="Settings" aria-label="Open settings"
            onClick={() => setSettings(true)}>⚙️</button>
          <button className="icon-btn" title="Reset demo data" aria-label="Reset demo data"
            onClick={() => setConfirmReset(true)}>↺</button>
          <button className="icon-btn" title={dark ? 'Light mode' : 'Dark mode'}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => update((d) => { d.theme = dark ? 'light' : 'dark'; })}>
            {dark ? '☀️' : '🌙'}
          </button>
        </header>

        {updateReady && (
          <div className="banner" role="status">
            <span style={{ flex: 1 }}>A new version of Dincharya is ready.</span>
            <button className="btn small" onClick={() => window.location.reload()}>Reload to update</button>
            <button className="btn small ghost" onClick={() => setUpdateReady(false)}>Later</button>
          </div>
        )}
        {corruptRaw && (
          <div className="banner" role="alert">
            <span style={{ flex: 1 }}>
              Your saved data couldn't be read, so Dincharya started clean. The old copy is
              preserved — export it before it gets overwritten.
            </span>
            <button className="btn small" onClick={downloadRaw}>Export raw copy</button>
            <button className="btn small ghost" onClick={clearCorrupt}>Dismiss</button>
          </div>
        )}
        {storageError && <div className="banner" role="alert">{storageError}</div>}

        <main role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          <Suspense fallback={<p className="muted" style={{ padding: 24 }}>Loading…</p>}>
            {route === 'privacy' && <PrivacyPage goTab={go} />}
            {route === 'today' && <Today />}
            {route === 'plans' && <Plans />}
            {route === 'health' && <Health />}
            {route === 'money' && <Money />}
            {route === 'family' && <Family />}
            {route === 'library' && <Library />}
            {route === 'journal' && <Journal />}
          </Suspense>
        </main>

        <footer className="muted small" style={{ marginTop: 34, textAlign: 'center' }}>
          Dincharya · your day, in rhythm — all data stays in your browser.{' '}
          <a href="#/privacy">Privacy</a> · Export from Settings ⚙️.
        </footer>
      </div>

      <nav className="bottom-nav" aria-label="Dincharya sections">
        {TABS.map((t) => (
          <button key={t.id} className={route === t.id ? 'active' : ''} aria-label={t.label}
            aria-current={route === t.id ? 'page' : undefined}
            onClick={() => go(t.id)}>{t.icon}</button>
        ))}
      </nav>

      {settings && <SettingsModal onClose={() => setSettings(false)} />}
      {confirmReset && (
        <Modal title="Reset to demo data?" onClose={() => setConfirmReset(false)}>
          <p className="muted" style={{ marginBottom: 16 }}>
            This replaces everything with Maya's demo day. Your current data will be lost
            unless you export it first (Settings ⚙️ → Export JSON).
          </p>
          <div className="row">
            <button className="btn" onClick={() => { resetDemo(); setConfirmReset(false); toast('Demo data reset 🌅'); }}>
              Yes, reset
            </button>
            <button className="btn ghost" onClick={() => setConfirmReset(false)}>Cancel</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DincharyaProvider>
        <Shell />
      </DincharyaProvider>
    </ErrorBoundary>
  );
}
