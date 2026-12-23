import { useRef, useState } from 'react';
import { useDincharya } from '../lib/store';
import { Modal } from '../components/ui';
import type { ModuleId, SkyMode, Theme } from '../lib/types';
import { fmtTime, parseTime } from '../lib/time';
import { sha256Hex } from '../lib/pin';

export const MODULES: { id: ModuleId; label: string; icon: string }[] = [
  { id: 'water', label: 'Water', icon: '💧' }, { id: 'steps', label: 'Steps', icon: '👣' },
  { id: 'reading', label: 'Reading', icon: '📖' }, { id: 'budget', label: 'Budget', icon: '👛' },
  { id: 'focus', label: 'Focus', icon: '🎯' }, { id: 'habits', label: 'Habits', icon: '🌿' },
];

export function ModulePicker({ value, onChange }: { value: ModuleId[]; onChange: (m: ModuleId[]) => void }) {
  return (
    <div className="module-grid">
      {MODULES.map((m) => {
        const on = value.includes(m.id);
        return (
          <button key={m.id} type="button" className={`cat-chip ${on ? 'active' : ''}`} aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== m.id) : [...value, m.id])}>
            {m.icon} {m.label}
          </button>
        );
      })}
    </div>
  );
}

export function Onboarding() {
  const { resetDemo, startFresh, toast } = useDincharya();
  const [step, setStep] = useState<'choose' | 'fresh'>('choose');
  const [name, setName] = useState('');
  const [wake, setWake] = useState('06:30');
  const [bed, setBed] = useState('22:30');
  const [modules, setModules] = useState<ModuleId[]>(['water', 'steps', 'reading', 'budget', 'focus', 'habits']);
  const [template, setTemplate] = useState<'work' | 'study' | 'slow' | 'blank'>('work');
  const [goal, setGoal] = useState('');
  const [habit, setHabit] = useState('');

  if (step === 'choose') {
    return (
      <div className="onboard">
        <div className="card" style={{ textAlign: 'center' }}>
          <span aria-hidden style={{ fontSize: 52 }}>🌅</span>
          <h1 style={{ fontSize: 34, margin: '10px 0' }}>Dincharya</h1>
          <p className="muted" style={{ marginBottom: 22 }}>
            दिनचर्या — your day, in rhythm. Plan in the morning, tap to log as you
            live it, close it at night. No account; your data stays in this browser.
          </p>
          <div className="row wrap" style={{ justifyContent: 'center' }}>
            <button className="btn" onClick={() => setStep('fresh')}>Start fresh — it's my day</button>
            <button className="btn ghost" onClick={() => { resetDemo(); toast('Exploring with demo data 🌅'); }}>
              Explore with demo data
            </button>
          </div>
          <p className="muted small" style={{ marginTop: 14 }}>
            Demo data is Maya's sample day — wipe it any time from Settings.
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="onboard">
      <form className="card" onSubmit={(e) => {
        e.preventDefault();
        startFresh({
          name: name.trim() || 'Friend', wake: parseTime(wake), bedtime: parseTime(bed),
          modules, template, goal, habit,
        });
        toast('Your day is set 🌅 Tap the bottle or tick a task for your first win.');
      }}>
        <h2 className="page-title" style={{ marginBottom: 6 }}>Set your <em>rhythm</em></h2>
        <p className="muted small" style={{ marginBottom: 18 }}>Under a minute. Everything is editable later in Settings.</p>
        <div className="field"><label htmlFor="ob-name">Your name</label>
          <input id="ob-name" className="text-input" value={name} autoFocus placeholder="e.g. Aarav"
            onChange={(e) => setName(e.target.value)} /></div>
        <div className="row">
          <div className="field" style={{ flex: 1 }}><label htmlFor="ob-wake">☀️ Wake</label>
            <input id="ob-wake" type="time" className="text-input" value={wake} onChange={(e) => setWake(e.target.value)} /></div>
          <div className="field" style={{ flex: 1 }}><label htmlFor="ob-bed">🌙 Bed</label>
            <input id="ob-bed" type="time" className="text-input" value={bed} onChange={(e) => setBed(e.target.value)} /></div>
        </div>
        <div className="field"><label>Track these</label>
          <ModulePicker value={modules} onChange={setModules} /></div>
        <div className="field"><label htmlFor="ob-template">Today's shape</label>
          <select id="ob-template" className="text-input" value={template}
            onChange={(e) => setTemplate(e.target.value as typeof template)}>
            <option value="work">Work day</option><option value="study">Study day</option>
            <option value="slow">Slow day</option><option value="blank">Blank sky</option>
          </select></div>
        <div className="field"><label htmlFor="ob-goal">One goal (optional)</label>
          <input id="ob-goal" className="text-input" value={goal} placeholder="e.g. Run a 10k"
            onChange={(e) => setGoal(e.target.value)} /></div>
        <div className="field"><label htmlFor="ob-habit">One habit (optional)</label>
          <input id="ob-habit" className="text-input" value={habit} placeholder="e.g. Meditate 10m"
            onChange={(e) => setHabit(e.target.value)} /></div>
        <div className="row wrap">
          <button className="btn" type="submit">Start my day 🌅</button>
          <button className="btn ghost" type="button" onClick={() => startFresh({ template: 'blank' })}>Skip</button>
        </div>
      </form>
    </div>
  );
}

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const { state, update, resetDemo, startFresh, exportJson, importJson, toast, storageError } = useDincharya();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState<'demo' | 'fresh' | 'clear' | null>(null);
  const num = (label: string, value: number, set: (d: typeof state, v: number) => void, step = 1) => (
    <div className="field"><label>{label}</label>
      <input type="number" className="text-input" value={value} step={step} min={0}
        onChange={(e) => { const v = parseFloat(e.target.value); if (!Number.isNaN(v)) update((d) => set(d, v)); }} /></div>
  );
  const download = () => {
    const blob = new Blob([exportJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dincharya-export-${state.date}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('Export downloaded ⬇️');
  };
  const onImport = async (file: File) => {
    try {
      importJson(await file.text());
      toast('Import complete 🌅');
      onClose();
    } catch (err) {
      toast(`Import failed: ${err instanceof Error ? err.message : 'invalid file'}`);
    }
  };
  const usageKb = Math.round((JSON.stringify(state).length / 1024) * 10) / 10;

  return (
    <Modal title="Settings ⚙️" onClose={onClose}>
      {storageError && <div className="banner" role="alert">{storageError}</div>}
      <div className="field"><label htmlFor="set-name">Name</label>
        <input id="set-name" className="text-input" value={state.name}
          onChange={(e) => update((d) => { d.name = e.target.value; })} /></div>
      <div className="settings-grid">
        <div className="field"><label htmlFor="set-currency">Currency</label>
          <select id="set-currency" className="text-input" value={state.currency}
            onChange={(e) => update((d) => { d.currency = e.target.value; })}>
            {['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'].map((c) => <option key={c} value={c}>{c}</option>)}
          </select></div>
        <div className="field"><label htmlFor="set-theme">Theme</label>
          <select id="set-theme" className="text-input" value={state.theme}
            onChange={(e) => update((d) => { d.theme = e.target.value as Theme; })}>
            <option value="light">Light</option><option value="dark">Dark</option>
          </select></div>
        <div className="field"><label htmlFor="set-sky">Sky</label>
          <select id="set-sky" className="text-input" value={state.skyMode}
            onChange={(e) => update((d) => { d.skyMode = e.target.value as SkyMode; })}>
            <option value="auto">Follow the clock</option><option value="sunrise">Sunrise</option>
            <option value="day">Day</option><option value="sunset">Sunset</option><option value="night">Night</option>
          </select></div>
        {num('Water goal (ml)', state.waterGoalMl, (d, v) => { d.waterGoalMl = Math.max(250, v); }, 250)}
        {num('Steps goal', state.stepsGoal, (d, v) => { d.stepsGoal = Math.max(0, v); }, 500)}
        {num('Sleep goal (hours)', state.sleepGoalMinutes / 60, (d, v) => { d.sleepGoalMinutes = Math.round(v * 60); }, 0.5)}
        {num('Daily budget', state.dailyBudget, (d, v) => { d.dailyBudget = Math.max(0, v); })}
        {num('Books goal (year)', state.booksGoal, (d, v) => { d.booksGoal = Math.max(0, Math.round(v)); })}
      </div>
      <div className="field"><label>Modules on Today</label>
        <ModulePicker value={state.modules} onChange={(m) => update((d) => { d.modules = m; })} /></div>

      <h3 style={{ margin: '18px 0 8px' }}>Your data</h3>
      <p className="muted small" style={{ marginBottom: 10 }}>
        Stored only in this browser ({usageKb} KB). Export regularly — clearing site data erases it.
        Sleep is currently set to {fmtTime(state.healthDays.find((h) => h.date === state.date)?.bedtime ?? 1335)}–
        {fmtTime(state.healthDays.find((h) => h.date === state.date)?.wake ?? 405)} (drag it in Health).
      </p>
      <div className="row wrap">
        <button className="btn small" onClick={download}>⬇️ Export JSON</button>
        <button className="btn small ghost" onClick={() => fileRef.current?.click()}>⬆️ Import JSON</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="Import Dincharya JSON"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void onImport(f); e.target.value = ''; }} />
      </div>

      <RemindersAndLock />

      <h3 style={{ margin: '18px 0 8px' }}>Danger zone</h3>
      {confirm ? (
        <div className="banner" role="alertdialog" aria-label="Confirm reset">
          <span style={{ flex: 1 }}>
            {confirm === 'demo'
              ? 'Replace everything with Maya\u2019s demo data? Your current data will be lost unless exported.'
              : confirm === 'clear'
                ? 'Clear ALL Dincharya data from this browser, including settings and PIN? This cannot be undone.'
                : 'Erase everything and start fresh? Your current data will be lost unless exported.'}
          </span>
          <button className="btn small" onClick={() => {
            if (confirm === 'clear') {
              try {
                localStorage.removeItem('dayline-state-v1');
                Object.keys(localStorage).filter((k) => k.startsWith('dincharya-')).forEach((k) => localStorage.removeItem(k));
                sessionStorage.removeItem('dincharya-unlocked');
              } catch { /* ignore */ }
              window.location.hash = '/today';
              window.location.reload();
              return;
            }
            if (confirm === 'demo') resetDemo(); else startFresh({ name: state.name, template: 'blank' });
            setConfirm(null); onClose(); toast(confirm === 'demo' ? 'Demo data loaded 🌅' : 'Fresh start 🌅');
          }}>Yes, do it</button>
          <button className="btn small ghost" onClick={() => setConfirm(null)}>Cancel</button>
        </div>
      ) : (
        <div className="row wrap">
          <button className="btn small ghost" onClick={() => setConfirm('demo')}>↺ Reset to demo data</button>
          <button className="btn small ghost" onClick={() => setConfirm('fresh')}>Erase &amp; start fresh</button>
          <button className="btn small ghost" onClick={() => setConfirm('clear')}>Clear all data</button>
        </div>
      )}
    </Modal>
  );
}

function RemindersAndLock() {
  const { state, update, toast } = useDincharya();
  const reminders = state.reminders ?? { water: false, plants: false, bills: false, bedtime: false };
  const [pin, setPin] = useState('');
  const [telemetry, setTelemetry] = useState(() => {
    try { return localStorage.getItem('dincharya-telemetry-optin') === '1'; } catch { return false; }
  });
  const toggleReminder = async (key: keyof typeof reminders) => {
    const next = !reminders[key];
    if (next && 'Notification' in window && Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { toast('Notifications are blocked in this browser'); return; }
    }
    update((d) => {
      d.reminders = { water: false, plants: false, bills: false, bedtime: false, ...d.reminders, [key]: next };
    });
  };
  const rows: { key: keyof typeof reminders; label: string }[] = [
    { key: 'water', label: '💧 Water — nudge when behind pace' },
    { key: 'plants', label: '🌱 Plants — when thirsty' },
    { key: 'bills', label: '👛 Bills & birthdays — due soon' },
    { key: 'bedtime', label: '🌙 Bedtime — wind down 30m before' },
  ];
  return (
    <>
      <h3 style={{ margin: '18px 0 8px' }}>Reminders (on this device)</h3>
      <p className="muted small" style={{ marginBottom: 8 }}>
        Generated locally, no server. They fire while Dincharya is open or installed.
        Text never includes amounts or journal content.
      </p>
      {rows.map((r) => (
        <label key={r.key} className="check-row">
          <input type="checkbox" checked={reminders[r.key]} onChange={() => void toggleReminder(r.key)} />
          <span className="check-box" aria-hidden>{reminders[r.key] ? '✓' : ''}</span>
          <span className="check-text">{r.label}</span>
        </label>
      ))}

      <h3 style={{ margin: '18px 0 8px' }}>PIN lock</h3>
      {state.pinHash ? (
        <div className="row wrap">
          <span className="muted small">PIN lock is on for this browser.</span>
          <button className="btn small ghost" onClick={() => {
            update((d) => { d.pinHash = null; });
            toast('PIN lock removed');
          }}>Remove PIN</button>
        </div>
      ) : (
        <form className="row wrap" onSubmit={async (e) => {
          e.preventDefault();
          if (pin.length < 4) { toast('PIN needs at least 4 digits'); return; }
          const hash = await sha256Hex(pin);
          update((d) => { d.pinHash = hash; });
          try { sessionStorage.setItem('dincharya-unlocked', '1'); } catch { /* ignore */ }
          setPin(''); toast('PIN lock on 🔒');
        }}>
          <label className="sr-only" htmlFor="set-pin">New PIN</label>
          <input id="set-pin" className="text-input" type="password" inputMode="numeric"
            autoComplete="new-password" placeholder="New PIN (4+ digits)" value={pin}
            onChange={(e) => setPin(e.target.value)} style={{ maxWidth: 200 }} />
          <button className="btn small" type="submit">Set PIN</button>
        </form>
      )}

      <h3 style={{ margin: '18px 0 8px' }}>Privacy</h3>
      <label className="check-row">
        <input type="checkbox" checked={telemetry} onChange={(e) => {
          setTelemetry(e.target.checked);
          try {
            if (e.target.checked) localStorage.setItem('dincharya-telemetry-optin', '1');
            else localStorage.removeItem('dincharya-telemetry-optin');
          } catch { /* ignore */ }
        }} />
        <span className="check-box" aria-hidden>{telemetry ? '✓' : ''}</span>
        <span className="check-text">Share anonymous usage stats (off by default; nothing loads unless this deployment configures it)</span>
      </label>
      <p className="muted small"><a href="#/privacy">Read the privacy page</a> — data stays on this device.</p>
    </>
  );
}
