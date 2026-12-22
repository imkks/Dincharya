import { useMemo, useState } from 'react';
import { useDayline } from '../lib/store';
import { Bar, Card, CheckRow, Eyebrow, Modal } from '../components/ui';
import type { Goal, Trip } from '../lib/types';
import { addDays, daysUntil, fmtDate, fmtDateShort, iso, money, todayIso, uid } from '../lib/time';

const goalProgress = (g: Goal) =>
  g.milestones.length ? g.milestones.filter((m) => m.done).length / g.milestones.length : 0;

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
  const { state } = useDayline();
  const overall = state.goals.reduce((a, g) => a + goalProgress(g), 0) / Math.max(1, state.goals.length);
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
      {state.goals.map((g, i) => {
        const frac = 0.18 + (i / Math.max(1, state.goals.length)) * 0.74;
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

function TripCard({ trip }: { trip: Trip }) {
  const { update, toast } = useDayline();
  const [flipped, setFlipped] = useState(false);
  const [item, setItem] = useState('');
  const packed = trip.packing.filter((p) => p.packed).length;
  const days = daysUntil(trip.startDate);
  return (
    <div className={`flip ${flipped ? 'flipped' : ''}`} onClick={() => setFlipped((f) => !f)}
      role="button" tabIndex={0} aria-label={`${trip.destination} postcard. Activate to flip for packing list.`}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFlipped((f) => !f); } }}>
      <div className="flip-inner">
        <div className="flip-face">
          <div className="trip-scene">
            <TripScene scene={trip.scene} />
            <span className="trip-countdown">{days >= 0 ? `${days} days` : 'done'}</span>
          </div>
          <div className="trip-body">
            <h3 style={{ fontSize: 22 }}>{trip.destination}</h3>
            <p className="muted small">{trip.place} · {fmtDateShort(trip.startDate)} – {fmtDateShort(trip.endDate)} · with {trip.who}</p>
            <p className="small" style={{ marginTop: 8 }}>🎒 {packed}/{trip.packing.length} packed · budget {money(trip.budget)}</p>
            <p className="small muted" style={{ marginTop: 6 }}>Tap to flip for the packing list ↻</p>
          </div>
          <span className="stamp">{trip.destination} ✈</span>
        </div>
        <div className="flip-face flip-back" onClick={(e) => e.stopPropagation()}>
          <h3>Packing · {trip.destination}</h3>
          <p className="muted small" style={{ margin: '4px 0 10px' }}>
            {trip.packing.length ? Math.round((packed / trip.packing.length) * 100) : 0}% ready
          </p>
          <Bar value={trip.packing.length ? packed / trip.packing.length : 0} color="#e56ca0" />
          <div style={{ marginTop: 10 }}>
            {trip.packing.map((p) => (
              <CheckRow key={p.id} done={p.packed} onToggle={() => update((d) => {
                const t = d.trips.find((x) => x.id === trip.id)!;
                const it = t.packing.find((x) => x.id === p.id)!;
                it.packed = !it.packed;
                if (t.packing.every((x) => x.packed)) toast(`All packed for ${trip.destination}! 🎒`);
              })}>{p.item}</CheckRow>
            ))}
          </div>
          <form className="row" style={{ marginTop: 8 }} onSubmit={(e) => {
            e.preventDefault();
            if (!item.trim()) return;
            update((d) => { d.trips.find((x) => x.id === trip.id)!.packing.push({ id: uid(), item: item.trim(), packed: false }); });
            setItem('');
          }}>
            <input className="text-input" placeholder="Add item…" value={item} onChange={(e) => setItem(e.target.value)} />
            <button className="btn small" type="submit">Add</button>
          </form>
          <button className="btn small ghost" style={{ marginTop: 12 }} onClick={() => setFlipped(false)}>Flip back ↩</button>
        </div>
      </div>
    </div>
  );
}

export default function Plans() {
  const { state, update, toast } = useDayline();
  const [view, setView] = useState<'goals' | 'week' | 'month'>('goals');
  const [addingGoal, setAddingGoal] = useState(false);
  const [addingTrip, setAddingTrip] = useState(false);
  const [goalForm, setGoalForm] = useState({ title: '', category: 'Health', deadline: '', milestone: '' });
  const [tripForm, setTripForm] = useState({ destination: '', place: '', startDate: '', who: '' });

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
  const eventsOn = (dateIso: string) => [
    ...state.trips.filter((t) => t.startDate === dateIso).map((t) => ({ label: `✈ ${t.destination}`, color: '#e56ca0' })),
    ...state.goals.filter((g) => g.deadline === dateIso).map((g) => ({ label: `🏁 ${g.title}`, color: g.color })),
    ...state.birthdays.filter((b) => b.date === dateIso).map((b) => ({ label: `🎂 ${b.name}`, color: '#f2b84b' })),
  ];

  return (
    <div>
      <Eyebrow>Plans</Eyebrow>
      <h2 className="page-title">Climb your <em>goals</em></h2>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(300px, 5fr) 7fr' }}>
        <Card icon="🏔️" iconColor="#4aa3df" title="The mountain" sub="Every milestone moves you up the trail">
          <Mountain />
        </Card>
        <Card icon="🚩" iconColor="#43b581" title={`Goals ${new Date().getFullYear() + 1}`} sub="Tick a milestone, watch the flags move"
          action={<button className="btn small" onClick={() => setAddingGoal(true)}>+ Goal</button>}>
          <div className="row wrap" style={{ marginBottom: 14 }}>
            {(['goals', 'week', 'month'] as const).map((v) => (
              <button key={v} className={`cat-chip ${view === v ? 'active' : ''}`} onClick={() => setView(v)}>
                {v === 'goals' ? 'Goals' : v === 'week' ? 'This week' : 'Monthly calendar'}
              </button>
            ))}
          </div>
          {view === 'goals' && state.goals.map((g) => (
            <div key={g.id} style={{ marginBottom: 18 }}>
              <div className="row">
                <span className="dot" style={{ background: g.color, width: 11, height: 11 }} />
                <strong style={{ flex: 1 }}>{g.title}</strong>
                <span className="muted small">{g.category} · by {fmtDateShort(g.deadline)} · {Math.round(goalProgress(g) * 100)}%</span>
              </div>
              <div style={{ margin: '6px 0 4px 21px' }}><Bar value={goalProgress(g)} color={g.color} /></div>
              <div style={{ marginLeft: 14 }}>
                {g.milestones.map((m) => (
                  <CheckRow key={m.id} done={m.done} onToggle={() => {
                    update((d) => {
                      const goal = d.goals.find((x) => x.id === g.id)!;
                      const ms = goal.milestones.find((x) => x.id === m.id)!;
                      ms.done = !ms.done;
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
                    {di === todayIso() && state.blocks.slice(0, 3).map((b) => (
                      <div key={b.id} className="week-dot-item"><span className="dot" style={{ background: b.color }} />{b.title}</div>
                    ))}
                    {eventsOn(di).map((e, i) => (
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
        <button className="btn small" onClick={() => setAddingTrip(true)}>+ Trip</button>
      </div>
      <div className="trip-row">
        {state.trips.map((t) => <TripCard key={t.id} trip={t} />)}
      </div>

      {addingGoal && (
        <Modal title="New goal 🚩" onClose={() => setAddingGoal(false)}>
          <form onSubmit={(e) => {
            e.preventDefault();
            if (!goalForm.title.trim()) return;
            update((d) => {
              d.goals.push({
                id: uid(), title: goalForm.title.trim(), category: goalForm.category,
                deadline: goalForm.deadline || iso(addDays(new Date(), 90)), color: '#4aa3df',
                milestones: goalForm.milestone.trim()
                  ? [{ id: uid(), title: goalForm.milestone.trim(), done: false }]
                  : [{ id: uid(), title: 'First step', done: false }],
              });
            });
            setAddingGoal(false); toast('Goal planted on the mountain 🏔️');
          }}>
            <div className="field"><label>Goal</label>
              <input className="text-input" required value={goalForm.title} placeholder="e.g. Learn to surf"
                onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })} /></div>
            <div className="field"><label>Category</label>
              <input className="text-input" value={goalForm.category}
                onChange={(e) => setGoalForm({ ...goalForm, category: e.target.value })} /></div>
            <div className="field"><label>Deadline</label>
              <input type="date" className="text-input" value={goalForm.deadline}
                onChange={(e) => setGoalForm({ ...goalForm, deadline: e.target.value })} /></div>
            <div className="field"><label>First milestone</label>
              <input className="text-input" value={goalForm.milestone} placeholder="e.g. Book a lesson"
                onChange={(e) => setGoalForm({ ...goalForm, milestone: e.target.value })} /></div>
            <button className="btn" type="submit">Add goal</button>
          </form>
        </Modal>
      )}
      {addingTrip && (
        <Modal title="New trip ✈️" onClose={() => setAddingTrip(false)}>
          <form onSubmit={(e) => {
            e.preventDefault();
            if (!tripForm.destination.trim() || !tripForm.startDate) return;
            update((d) => {
              d.trips.push({
                id: uid(), destination: tripForm.destination.trim(), place: tripForm.place.trim() || 'Adventure',
                startDate: tripForm.startDate, endDate: iso(addDays(new Date(tripForm.startDate + 'T00:00:00'), 3)),
                who: tripForm.who.trim() || 'Solo', budget: 500, scene: 'beach',
                packing: [{ id: uid(), item: 'Passport / ID', packed: false }, { id: uid(), item: 'Charger', packed: false }],
              });
            });
            setAddingTrip(false); toast('Postcard added ✈️');
          }}>
            <div className="field"><label>Destination</label>
              <input className="text-input" required value={tripForm.destination}
                onChange={(e) => setTripForm({ ...tripForm, destination: e.target.value })} /></div>
            <div className="field"><label>Place / occasion</label>
              <input className="text-input" value={tripForm.place}
                onChange={(e) => setTripForm({ ...tripForm, place: e.target.value })} /></div>
            <div className="field"><label>Start date</label>
              <input type="date" required className="text-input" value={tripForm.startDate}
                onChange={(e) => setTripForm({ ...tripForm, startDate: e.target.value })} /></div>
            <div className="field"><label>Who's going</label>
              <input className="text-input" value={tripForm.who}
                onChange={(e) => setTripForm({ ...tripForm, who: e.target.value })} /></div>
            <button className="btn" type="submit">Add trip</button>
          </form>
        </Modal>
      )}
      <p className="muted small" style={{ marginTop: 8 }}>
        Next summit: {state.goals[0]?.title} by {state.goals[0] ? fmtDate(state.goals[0].deadline) : ''}.
      </p>
    </div>
  );
}
