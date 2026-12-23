import { useMemo, useState } from 'react';
import { useDincharya } from '../lib/store';
import { Bar, Card, CheckRow, Empty, Eyebrow, Modal } from '../components/ui';
import { live, stamp, touch } from '../lib/domain';
import type { Goal, Trip } from '../lib/types';
import { addDays, daysUntil, fmtDate, fmtDateShort, iso, money, nowIso, todayIso, uid } from '../lib/time';

const GOAL_COLORS = ['#4aa3df', '#43b581', '#e56ca0', '#f2b84b', '#9b6ce5', '#f28c5a', '#e5484d'];
const SCENES: { value: Trip['scene']; label: string }[] = [
  { value: 'beach', label: '🏖️ Beach' },
  { value: 'mountain', label: '🏔️ Mountain' },
  { value: 'city', label: '🌸 City' },
];

const liveMilestones = (g: Goal) => g.milestones.filter((m) => !m.deletedAt);
const livePacking = (t: Trip) => t.packing.filter((p) => !p.deletedAt);
const goalProgress = (g: Goal) => {
  const ms = liveMilestones(g);
  return ms.length ? ms.filter((m) => m.done).length / ms.length : 0;
};
const confirmDelete = (label: string) =>
  window.confirm(`Delete ${label}? This can't be undone.`);

/** Small round icon button used for edit/delete affordances. */
function IconBtn({ label, onClick, children }: {
  label: string; onClick: (e: React.MouseEvent) => void; children: React.ReactNode;
}) {
  return (
    <button type="button" className="icon-btn" aria-label={label} title={label}
      style={{ width: 32, height: 32, fontSize: 14, flex: '0 0 32px' }}
      onClick={onClick}>{children}</button>
  );
}

function ColorSwatches({ label, value, onChange }: {
  label: string; value: string; onChange: (c: string) => void;
}) {
  return (
    <div className="field">
      <label>{label}</label>
      <div className="swatch-row" role="radiogroup" aria-label={label}>
        {GOAL_COLORS.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={value === c}
            aria-label={`Colour ${c}`} className={`swatch ${value === c ? 'active' : ''}`}
            style={{ background: c }} onClick={() => onChange(c)} />
        ))}
      </div>
    </div>
  );
}

/** Points along the winding trail, base -> summit. */
const TRAIL: [number, number][] = [
  [70, 330], [150, 300], [120, 262], [205, 232], [175, 196], [265, 168], [300, 128], [345, 92], [380, 58],
];
function trailPoint(frac: number): [number, number] {
  const seg = Math.min(TRAIL.length - 2, Math.floor(frac * (TRAIL.length - 1)));
  const t = frac * (TRAIL.length - 1) - seg;
  const [x1, y1] = TRAIL[seg], [x2, y2] = TRAIL[seg + 1];
  return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
}

function Mountain() {
  const { state } = useDincharya();
  const goals = live(state.goals);
  const overall = goals.reduce((a, g) => a + goalProgress(g), 0) / Math.max(1, goals.length);
  const [hx, hy] = trailPoint(overall);
  return (
    <svg viewBox="0 0 460 370" style={{ width: '100%', display: 'block' }} role="img"
      aria-label={`Mountain of goals, ${Math.round(overall * 100)} percent of the way up`}>
      <defs>
        <linearGradient id="mtn-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a8d4f0" /><stop offset="100%" stopColor="#e8f4fd" />
        </linearGradient>
      </defs>
      <rect width="460" height="370" rx="18" fill="url(#mtn-sky)" className="mtn-bg" />
      <circle cx="396" cy="52" r="26" fill="#ffd93d" />
      <g fill="#fff" opacity="0.9"><ellipse cx="90" cy="52" rx="52" ry="15" /><ellipse cx="300" cy="36" rx="42" ry="12" /></g>
      <path d="M30 370 L380 40 L460 370 Z" fill="#8fa8c8" />
      <path d="M380 40 L460 370 L330 370 L352 180 Z" fill="#7a95ba" />
      <path d="M380 40 L416 118 L396 104 L378 126 L358 102 L340 116 Z" fill="#ffffff" />
      <path d="M0 370 Q120 318 240 352 T460 344 V370 Z" fill="#7cbf7e" />
      <path d={`M${TRAIL.map((p) => p.join(' ')).join(' L')}`} fill="none" stroke="#fff" strokeWidth="3.5"
        strokeDasharray="1 9" strokeLinecap="round" />
      {goals.map((g, i) => {
        const frac = 0.18 + (i / Math.max(1, goals.length)) * 0.74;
        const [x, y] = trailPoint(frac);
        const done = goalProgress(g) === 1;
        return (
          <g key={g.id} transform={`translate(${x},${y})`}>
            <line x1="0" y1="0" x2="0" y2="-30" stroke="#5a4632" strokeWidth="2.5" />
            <path d="M0 -30 L22 -23 L0 -16 Z" fill={done ? '#43b581' : g.color} />
            <circle cx="0" cy="0" r="5" fill="#fff" stroke={g.color} strokeWidth="2.5" />
            <text x="10" y="-34" fontSize="11.5" fontWeight="700" fill="#2e2a3a">
              {Math.round(goalProgress(g) * 100)}%
            </text>
          </g>
        );
      })}
      <g transform={`translate(${hx},${hy})`}>
        <circle cx="0" cy="-16" r="7" fill="#f2c49b" />
        <path d="M-6 -9 Q0 -13 6 -9 L8 6 L-8 6 Z" fill="#e5484d" />
        <text x="12" y="-8" fontSize="12" fontWeight="700" fill="#2e2a3a">{Math.round(overall * 100)}% of the way up</text>
      </g>
    </svg>
  );
}

function TripScene({ scene }: { scene: Trip['scene'] }) {
  if (scene === 'beach') return (
    <svg viewBox="0 0 300 168" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="300" height="168" fill="#aee3f5" /><circle cx="248" cy="36" r="22" fill="#ffd93d" />
      <path d="M0 108 Q75 92 150 106 T300 100 V168 H0 Z" fill="#3fa7c4" />
      <path d="M0 132 Q90 118 180 130 T300 128 V168 H0 Z" fill="#f7e3ac" />
      <g transform="translate(52,128)"><path d="M0 0 Q4 -34 -4 -58" stroke="#8a5a33" strokeWidth="6" fill="none" />
        <g stroke="#43b581" strokeWidth="6" strokeLinecap="round" fill="none">
          <path d="M-4 -58 Q-34 -72 -48 -56" /><path d="M-4 -58 Q-16 -82 -34 -84" />
          <path d="M-4 -58 Q14 -80 30 -76" /><path d="M-4 -58 Q24 -66 34 -50" /></g></g>
      <g transform="translate(222,120)"><path d="M0 0 L26 -34 L52 0 Z" fill="#e56ca0" /><line x1="26" y1="-34" x2="26" y2="6" stroke="#8a5a33" strokeWidth="3" /></g>
    </svg>
  );
  if (scene === 'mountain') return (
    <svg viewBox="0 0 300 168" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="300" height="168" fill="#f6d9c8" /><circle cx="52" cy="38" r="20" fill="#ffb84d" />
      <path d="M-10 168 L90 44 L170 168 Z" fill="#8fa8c8" /><path d="M90 44 L116 84 L100 74 L88 90 L74 72 L62 82 Z" fill="#fff" />
      <path d="M110 168 L205 66 L300 168 Z" fill="#7a95ba" /><path d="M205 66 L228 98 L212 90 L202 104 L190 88 L180 96 Z" fill="#fff" />
      <path d="M0 142 Q150 126 300 140 V168 H0 Z" fill="#7ec8d8" />
      <ellipse cx="150" cy="152" rx="46" ry="5" fill="#fff" opacity="0.5" />
    </svg>
  );
  return (
    <svg viewBox="0 0 300 168" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="300" height="168" fill="#f9e2ec" /><circle cx="250" cy="34" r="20" fill="#ffd93d" />
      <g fill="#e56ca0" opacity="0.85">
        <circle cx="60" cy="52" r="30" /><circle cx="96" cy="38" r="22" /><circle cx="34" cy="36" r="18" />
      </g>
      <rect x="56" y="70" width="8" height="60" fill="#6b4a2f" />
      <path d="M120 168 L170 84 L220 168 Z" fill="#c9574f" />
      <path d="M138 128 H202 M152 106 H188" stroke="#8f3a34" strokeWidth="6" />
      <path d="M0 150 Q150 136 300 148 V168 H0 Z" fill="#a8d69b" />
    </svg>
  );
}

function TripCard({ trip, onEdit, onDelete }: {
  trip: Trip; onEdit: (t: Trip) => void; onDelete: (t: Trip) => void;
}) {
  const { state, update, toast } = useDincharya();
  const [flipped, setFlipped] = useState(false);
  const [item, setItem] = useState('');
  const packing = livePacking(trip);
  const packed = packing.filter((p) => p.packed).length;
  const days = daysUntil(trip.startDate);
  return (
    <div className={`flip ${flipped ? 'flipped' : ''}`} onClick={() => setFlipped((f) => !f)}
      role="button" tabIndex={0} aria-label={`${trip.destination} postcard. Activate to flip for packing list.`}
      onKeyDown={(e) => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFlipped((f) => !f); } }}>
      <div className="flip-inner">
        <div className="flip-face">
          <div className="trip-scene">
            <TripScene scene={trip.scene} />
            <span className="trip-countdown">{days >= 0 ? `${days} days` : 'done'}</span>
          </div>
          <div className="trip-body">
            <div className="row">
              <h3 style={{ fontSize: 22, flex: 1 }}>{trip.destination}</h3>
              <IconBtn label={`Edit trip to ${trip.destination}`}
                onClick={(e) => { e.stopPropagation(); onEdit(trip); }}>✏️</IconBtn>
              <IconBtn label={`Delete trip to ${trip.destination}`}
                onClick={(e) => { e.stopPropagation(); onDelete(trip); }}>🗑️</IconBtn>
            </div>
            <p className="muted small">{trip.place} · {fmtDateShort(trip.startDate)} – {fmtDateShort(trip.endDate)} · with {trip.who}</p>
            <p className="small" style={{ marginTop: 8 }}>🎒 {packed}/{packing.length} packed · budget {money(trip.budget, state.currency)}</p>
            <p className="small muted" style={{ marginTop: 6 }}>Tap to flip for the packing list ↻</p>
          </div>
          <span className="stamp">{trip.destination} ✈</span>
        </div>
        <div className="flip-face flip-back" onClick={(e) => e.stopPropagation()}>
          <h3>Packing · {trip.destination}</h3>
          <p className="muted small" style={{ margin: '4px 0 10px' }}>
            {packing.length ? Math.round((packed / packing.length) * 100) : 0}% ready
          </p>
          <Bar value={packing.length ? packed / packing.length : 0} color="#e56ca0" />
          <div style={{ marginTop: 10 }}>
            {packing.map((p) => (
              <CheckRow key={p.id} done={p.packed} onToggle={() => update((d) => {
                const t = d.trips.find((x) => x.id === trip.id)!;
                const it = t.packing.find((x) => x.id === p.id)!;
                it.packed = !it.packed; touch(it); touch(t);
                const liveItems = t.packing.filter((x) => !x.deletedAt);
                if (liveItems.length && liveItems.every((x) => x.packed)) toast(`All packed for ${trip.destination}! 🎒`);
              })}>{p.item}</CheckRow>
            ))}
          </div>
          <form className="row" style={{ marginTop: 8 }} onSubmit={(e) => {
            e.preventDefault();
            if (!item.trim()) return;
            update((d) => {
              const t = d.trips.find((x) => x.id === trip.id)!;
              t.packing.push(stamp({ id: uid(), item: item.trim(), packed: false }));
              touch(t);
            });
            setItem('');
          }}>
            <input className="text-input" placeholder="Add item…" value={item}
              aria-label={`New packing item for ${trip.destination}`}
              onChange={(e) => setItem(e.target.value)} />
            <button className="btn small" type="submit">Add</button>
          </form>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn small ghost" onClick={() => setFlipped(false)}>Flip back ↩</button>
            <button className="btn small ghost" onClick={() => onEdit(trip)}>Edit trip ✏️</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- goal editor (create + edit, with milestone list) ---------- */
interface MilestoneDraft { id: string | null; title: string; done: boolean }
interface GoalForm {
  title: string; category: string; deadline: string; color: string;
  milestones: MilestoneDraft[];
}
const blankGoalForm = (): GoalForm => ({
  title: '', category: 'Health', deadline: '', color: GOAL_COLORS[0],
  milestones: [{ id: uid(), title: '', done: false }],
});

function GoalEditor({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  const { update, toast } = useDincharya();
  const [form, setForm] = useState<GoalForm>(() => goal ? {
    title: goal.title, category: goal.category, deadline: goal.deadline, color: goal.color,
    milestones: liveMilestones(goal).map((m) => ({ id: m.id, title: m.title, done: m.done })),
  } : blankGoalForm());
  const setMs = (i: number, patch: Partial<MilestoneDraft>) =>
    setForm((f) => ({ ...f, milestones: f.milestones.map((m, j) => (j === i ? { ...m, ...patch } : m)) }));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const drafts = form.milestones.filter((m) => m.title.trim());
    update((d) => {
      if (!goal) {
        d.goals.push(stamp({
          id: uid(), title: form.title.trim(), category: form.category.trim() || 'General',
          deadline: form.deadline || iso(addDays(new Date(), 90)), color: form.color,
          milestones: (drafts.length ? drafts : [{ id: null, title: 'First step', done: false }])
            .map((m) => stamp({ id: uid(), title: m.title.trim(), done: m.done })),
        }));
        return;
      }
      const g = d.goals.find((x) => x.id === goal.id);
      if (!g) return;
      g.title = form.title.trim();
      g.category = form.category.trim() || 'General';
      g.deadline = form.deadline || g.deadline;
      g.color = form.color;
      const kept = new Set(drafts.map((m) => m.id).filter(Boolean));
      for (const m of g.milestones) {
        if (!m.deletedAt && !kept.has(m.id)) { m.deletedAt = nowIso(); touch(m); }
      }
      for (const m of drafts) {
        const existing = m.id ? g.milestones.find((x) => x.id === m.id) : undefined;
        if (existing) { existing.title = m.title.trim(); existing.done = m.done; touch(existing); }
        else g.milestones.push(stamp({ id: uid(), title: m.title.trim(), done: m.done }));
      }
      touch(g);
    });
    onClose();
    toast(goal ? 'Goal updated 🚩' : 'Goal planted on the mountain 🏔️');
  };

  return (
    <Modal title={goal ? 'Edit goal 🚩' : 'New goal 🚩'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="field"><label htmlFor="goal-title">Goal</label>
          <input id="goal-title" className="text-input" required value={form.title} placeholder="e.g. Learn to surf"
            onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
        <div className="field"><label htmlFor="goal-category">Category</label>
          <input id="goal-category" className="text-input" value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
        <div className="field"><label htmlFor="goal-deadline">Deadline</label>
          <input id="goal-deadline" type="date" className="text-input" value={form.deadline}
            onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></div>
        <ColorSwatches label="Flag colour" value={form.color}
          onChange={(color) => setForm({ ...form, color })} />
        <div className="field">
          <label>Milestones</label>
          {form.milestones.map((m, i) => (
            <div key={m.id ?? `new-${i}`} className="row" style={{ marginBottom: 8 }}>
              <input type="checkbox" checked={m.done}
                aria-label={`Milestone ${i + 1} done`}
                onChange={(e) => setMs(i, { done: e.target.checked })} />
              <input className="text-input" value={m.title} placeholder={`Milestone ${i + 1}`}
                aria-label={`Milestone ${i + 1} title`}
                onChange={(e) => setMs(i, { title: e.target.value })} />
              <IconBtn label={`Remove milestone ${i + 1}`}
                onClick={() => setForm((f) => ({ ...f, milestones: f.milestones.filter((_, j) => j !== i) }))}>✕</IconBtn>
            </div>
          ))}
          <button type="button" className="btn small ghost"
            onClick={() => setForm((f) => ({ ...f, milestones: [...f.milestones, { id: uid(), title: '', done: false }] }))}>
            + Milestone
          </button>
        </div>
        <div className="row">
          <button className="btn" type="submit">{goal ? 'Save goal' : 'Add goal'}</button>
          <button className="btn ghost" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- trip editor (create + edit, with packing list) ---------- */
interface PackingDraft { id: string | null; item: string; packed: boolean }
interface TripForm {
  destination: string; place: string; startDate: string; endDate: string;
  who: string; budget: string; scene: Trip['scene']; packing: PackingDraft[];
}

function TripEditor({ trip, onClose }: { trip: Trip | null; onClose: () => void }) {
  const { state, update, toast } = useDincharya();
  const [form, setForm] = useState<TripForm>(() => trip ? {
    destination: trip.destination, place: trip.place, startDate: trip.startDate,
    endDate: trip.endDate, who: trip.who, budget: String(trip.budget), scene: trip.scene,
    packing: livePacking(trip).map((p) => ({ id: p.id, item: p.item, packed: p.packed })),
  } : {
    destination: '', place: '', startDate: '', endDate: '', who: '',
    budget: String(state.currency === 'INR' ? 30000 : 500), scene: 'beach',
    packing: [
      { id: uid(), item: 'Passport / ID', packed: false },
      { id: uid(), item: 'Charger', packed: false },
    ],
  });
  const setPack = (i: number, patch: Partial<PackingDraft>) =>
    setForm((f) => ({ ...f, packing: f.packing.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.destination.trim() || !form.startDate) return;
    const endDate = form.endDate && form.endDate >= form.startDate
      ? form.endDate
      : iso(addDays(new Date(form.startDate + 'T00:00:00'), 3));
    const budget = Math.max(0, parseFloat(form.budget) || 0);
    const drafts = form.packing.filter((p) => p.item.trim());
    update((d) => {
      if (!trip) {
        d.trips.push(stamp({
          id: uid(), destination: form.destination.trim(), place: form.place.trim() || 'Adventure',
          startDate: form.startDate, endDate, who: form.who.trim() || 'Solo',
          budget, scene: form.scene,
          packing: drafts.map((p) => stamp({ id: uid(), item: p.item.trim(), packed: p.packed })),
        }));
        return;
      }
      const t = d.trips.find((x) => x.id === trip.id);
      if (!t) return;
      t.destination = form.destination.trim();
      t.place = form.place.trim() || 'Adventure';
      t.startDate = form.startDate;
      t.endDate = endDate;
      t.who = form.who.trim() || 'Solo';
      t.budget = budget;
      t.scene = form.scene;
      const kept = new Set(drafts.map((p) => p.id).filter(Boolean));
      for (const p of t.packing) {
        if (!p.deletedAt && !kept.has(p.id)) { p.deletedAt = nowIso(); touch(p); }
      }
      for (const p of drafts) {
        const existing = p.id ? t.packing.find((x) => x.id === p.id) : undefined;
        if (existing) { existing.item = p.item.trim(); existing.packed = p.packed; touch(existing); }
        else t.packing.push(stamp({ id: uid(), item: p.item.trim(), packed: p.packed }));
      }
      touch(t);
    });
    onClose();
    toast(trip ? 'Trip updated ✈️' : 'Postcard added ✈️');
  };

  return (
    <Modal title={trip ? 'Edit trip ✈️' : 'New trip ✈️'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="field"><label htmlFor="trip-destination">Destination</label>
          <input id="trip-destination" className="text-input" required value={form.destination}
            onChange={(e) => setForm({ ...form, destination: e.target.value })} /></div>
        <div className="field"><label htmlFor="trip-place">Place / occasion</label>
          <input id="trip-place" className="text-input" value={form.place}
            onChange={(e) => setForm({ ...form, place: e.target.value })} /></div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div className="field" style={{ flex: 1 }}><label htmlFor="trip-start">Start date</label>
            <input id="trip-start" type="date" required className="text-input" value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
          <div className="field" style={{ flex: 1 }}><label htmlFor="trip-end">End date</label>
            <input id="trip-end" type="date" className="text-input" value={form.endDate} min={form.startDate || undefined}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
        </div>
        <div className="field"><label htmlFor="trip-who">Who's going</label>
          <input id="trip-who" className="text-input" value={form.who} placeholder="e.g. Solo, or with Priya"
            onChange={(e) => setForm({ ...form, who: e.target.value })} /></div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div className="field" style={{ flex: 1 }}><label htmlFor="trip-budget">Budget ({state.currency})</label>
            <input id="trip-budget" className="text-input" type="number" min="0" step="1" value={form.budget}
              onChange={(e) => setForm({ ...form, budget: e.target.value })} /></div>
          <div className="field" style={{ flex: 1 }}><label htmlFor="trip-scene">Postcard scene</label>
            <select id="trip-scene" className="text-input" value={form.scene}
              onChange={(e) => setForm({ ...form, scene: e.target.value as Trip['scene'] })}>
              {SCENES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select></div>
        </div>
        <div className="field">
          <label>Packing list</label>
          {form.packing.map((p, i) => (
            <div key={p.id ?? `new-${i}`} className="row" style={{ marginBottom: 8 }}>
              <input type="checkbox" checked={p.packed}
                aria-label={`Packing item ${i + 1} packed`}
                onChange={(e) => setPack(i, { packed: e.target.checked })} />
              <input className="text-input" value={p.item} placeholder={`Item ${i + 1}`}
                aria-label={`Packing item ${i + 1}`}
                onChange={(e) => setPack(i, { item: e.target.value })} />
              <IconBtn label={`Remove packing item ${i + 1}`}
                onClick={() => setForm((f) => ({ ...f, packing: f.packing.filter((_, j) => j !== i) }))}>✕</IconBtn>
            </div>
          ))}
          <button type="button" className="btn small ghost"
            onClick={() => setForm((f) => ({ ...f, packing: [...f.packing, { id: uid(), item: '', packed: false }] }))}>
            + Packing item
          </button>
        </div>
        <div className="row">
          <button className="btn" type="submit">{trip ? 'Save trip' : 'Add trip'}</button>
          <button className="btn ghost" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Plans() {
  const { state, update, toast } = useDincharya();
  const [view, setView] = useState<'goals' | 'week' | 'month'>('goals');
  // null = closed; { goal: null } = creating; { goal } = editing that goal.
  const [goalEditor, setGoalEditor] = useState<{ goal: Goal | null } | null>(null);
  const [tripEditor, setTripEditor] = useState<{ trip: Trip | null } | null>(null);

  const weekDays = useMemo(() => {
    const monday = addDays(new Date(), -((new Date().getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  }, []);
  const monthCells = useMemo(() => {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const start = addDays(first, -((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, []);
  const goals = live(state.goals);
  const trips = live(state.trips);
  const eventsOn = (dateIso: string) => {
    const [, m, d] = dateIso.split('-').map(Number);
    return [
      ...trips.filter((t) => t.startDate === dateIso).map((t) => ({ label: `✈ ${t.destination}`, color: '#e56ca0' })),
      ...goals.filter((g) => g.deadline === dateIso).map((g) => ({ label: `🏁 ${g.title}`, color: g.color })),
      ...live(state.birthdays).filter((b) => b.month === m && b.day === d).map((b) => ({ label: `🎂 ${b.name}`, color: '#f2b84b' })),
      ...live(state.blocks).filter((b) => b.date === dateIso).map((b) => ({ label: b.title, color: b.color })),
    ];
  };

  const deleteGoal = (g: Goal) => {
    if (!confirmDelete(`the goal “${g.title}”`)) return;
    update((d) => {
      const goal = d.goals.find((x) => x.id === g.id);
      if (goal) { goal.deletedAt = nowIso(); touch(goal); }
    });
    toast(`Goal “${g.title}” deleted`);
  };
  const deleteTrip = (t: Trip) => {
    if (!confirmDelete(`the trip to ${t.destination}`)) return;
    update((d) => {
      const trip = d.trips.find((x) => x.id === t.id);
      if (trip) { trip.deletedAt = nowIso(); touch(trip); }
    });
    toast(`Trip to ${t.destination} deleted`);
  };

  return (
    <div>
      <Eyebrow>Plans</Eyebrow>
      <h2 className="page-title">Climb your <em>goals</em></h2>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(300px, 5fr) 7fr' }}>
        <Card icon="🏔️" iconColor="#4aa3df" title="The mountain" sub="Every milestone moves you up the trail">
          <Mountain />
        </Card>
        <Card icon="🚩" iconColor="#43b581" title={`Goals ${new Date().getFullYear() + 1}`} sub="Tick a milestone, watch the flags move"
          action={<button className="btn small" onClick={() => setGoalEditor({ goal: null })}>+ Goal</button>}>
          <div className="row wrap" style={{ marginBottom: 14 }}>
            {(['goals', 'week', 'month'] as const).map((v) => (
              <button key={v} className={`cat-chip ${view === v ? 'active' : ''}`} onClick={() => setView(v)}>
                {v === 'goals' ? 'Goals' : v === 'week' ? 'This week' : 'Monthly calendar'}
              </button>
            ))}
          </div>
          {view === 'goals' && goals.length === 0 && <Empty icon="🏔️" text="Basecamp. Add your first goal and plant a flag." />}
          {view === 'goals' && goals.map((g) => (
            <div key={g.id} style={{ marginBottom: 18 }}>
              <div className="row">
                <span className="dot" style={{ background: g.color, width: 11, height: 11 }} />
                <strong style={{ flex: 1 }}>{g.title}</strong>
                <span className="muted small">{g.category} · by {fmtDateShort(g.deadline)} · {Math.round(goalProgress(g) * 100)}%</span>
                <IconBtn label={`Edit goal ${g.title}`} onClick={() => setGoalEditor({ goal: g })}>✏️</IconBtn>
                <IconBtn label={`Delete goal ${g.title}`} onClick={() => deleteGoal(g)}>🗑️</IconBtn>
              </div>
              <div style={{ margin: '6px 0 4px 21px' }}><Bar value={goalProgress(g)} color={g.color} /></div>
              <div style={{ marginLeft: 14 }}>
                {liveMilestones(g).map((m) => (
                  <CheckRow key={m.id} done={m.done} onToggle={() => {
                    update((d) => {
                      const goal = d.goals.find((x) => x.id === g.id)!;
                      const ms = goal.milestones.find((x) => x.id === m.id)!;
                      ms.done = !ms.done; touch(ms); touch(goal);
                    });
                    if (!m.done) toast(`Milestone done: ${m.title} 🚩`);
                  }}>{m.title}</CheckRow>
                ))}
              </div>
            </div>
          ))}
          {view === 'week' && (
            <div className="week-grid">
              {weekDays.map((d) => {
                const di = iso(d);
                return (
                  <div key={di} className={`week-day ${di === todayIso() ? 'today' : ''}`}>
                    <div className="dow">{d.toLocaleDateString(undefined, { weekday: 'short' })}</div>
                    <div className="dnum">{d.getDate()}</div>
                    {eventsOn(di).slice(0, 4).map((e, i) => (
                      <div key={i} className="week-dot-item"><span className="dot" style={{ background: e.color }} />{e.label}</div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
          {view === 'month' && (
            <div>
              <p className="muted small" style={{ marginBottom: 10 }}>
                {new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' })} · dots are trips, goal deadlines and birthdays
              </p>
              <div className="month-grid">
                {monthCells.map((d) => {
                  const di = iso(d);
                  const evts = eventsOn(di);
                  return (
                    <div key={di} className={`month-cell ${d.getMonth() !== new Date().getMonth() ? 'other' : ''} ${di === todayIso() ? 'today' : ''}`}
                      title={evts.map((e) => e.label).join(', ')}>
                      {d.getDate()}
                      <span className="dots">{evts.map((e, i) => <span key={i} className="dot" style={{ background: e.color }} />)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="row" style={{ margin: '26px 0 14px' }}>
        <h3 style={{ fontSize: 22, flex: 1 }}>Trips &amp; events ✈️</h3>
        <button className="btn small" onClick={() => setTripEditor({ trip: null })}>+ Trip</button>
      </div>
      <div className="trip-row">
        {trips.length === 0 && <Empty icon="✈️" text="No trips yet. Add a postcard to look forward to." />}
        {trips.map((t) => (
          <TripCard key={t.id} trip={t}
            onEdit={(trip) => setTripEditor({ trip })}
            onDelete={deleteTrip} />
        ))}
      </div>

      {goalEditor && (
        <GoalEditor key={goalEditor.goal?.id ?? 'new'} goal={goalEditor.goal}
          onClose={() => setGoalEditor(null)} />
      )}
      {tripEditor && (
        <TripEditor key={tripEditor.trip?.id ?? 'new'} trip={tripEditor.trip}
          onClose={() => setTripEditor(null)} />
      )}
      <p className="muted small" style={{ marginTop: 8 }}>
        {goals[0] ? `Next summit: ${goals[0].title} by ${fmtDate(goals[0].deadline)}.` : 'Your mountain is waiting for its first flag.'}
      </p>
    </div>
  );
}
