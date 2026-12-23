import { useRef, useState } from 'react';
import { useDincharya } from '../lib/store';
import { Bar, Card, CheckRow, Empty, Eyebrow, Modal } from '../components/ui';
import { addWater, habitDoneOn, habitStreak, last7Health, live, setSleep, setSteps, sleepDurationMinutes, stamp, todayHealth, toggleHabit, touch } from '../lib/domain';
import { clamp, fmtDuration, fmtTime, nowIso, uid } from '../lib/time';

function WaterBottle() {
  const { state, update, toast, celebrate } = useDincharya();
  const [ticked, setTicked] = useState(0);
  const health = todayHealth(state);
  const frac = clamp(health.waterMl / state.waterGoalMl, 0, 1);
  const glasses = Math.round(health.waterMl / 250);
  const goalGlasses = Math.round(state.waterGoalMl / 250);
  const add = (ml: number) => {
    update((d) => { addWater(d, ml); });
    if (ml > 0) { setTicked(Date.now()); if (health.waterMl < state.waterGoalMl && health.waterMl + ml >= state.waterGoalMl) { toast('Water goal smashed 💧🎉'); celebrate(); }; }
  };
  const waterY = 268 - frac * 196;
  return (
    <Card icon="💧" iconColor="#2e7fd9" title="Drink up" sub="Tap the bottle to log a glass (250 ml)">
      <div className="bottle-wrap">
        <button className="bottle-btn" onClick={() => add(250)} aria-label={`Log a glass of water. Currently ${glasses} of ${goalGlasses} glasses.`}>
          <svg width="150" height="300" viewBox="0 0 150 300" aria-hidden>
            <defs>
              <clipPath id="bottle-clip">
                <path d="M58 34 h34 v26 c22 12 30 30 30 56 v150 a22 22 0 0 1 -22 22 h-50 a22 22 0 0 1 -22 -22 v-150 c0 -26 8 -44 30 -56 z" />
              </clipPath>
            </defs>
            <rect x="54" y="12" width="42" height="24" rx="7" fill="#2e7fd9" />
            <g clipPath="url(#bottle-clip)">
              <rect x="20" y="30" width="110" height="262" fill="rgba(120,180,240,0.16)" />
              <g className="wave-anim">
                <path d={`M-60 ${waterY} q14 -9 28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 V300 H-60 Z`} fill="#3f9be0" opacity="0.9" />
              </g>
              <rect x="20" y={waterY + 6} width="110" height="262" fill="#2e7fd9" opacity="0.35" />
              {[0.25, 0.5, 0.75].map((f) => (
                <line key={f} x1="98" x2="116" y1={268 - f * 196} y2={268 - f * 196} stroke="rgba(255,255,255,0.75)" strokeWidth="2.5" strokeLinecap="round" />
              ))}
            </g>
            <path d="M58 34 h34 v26 c22 12 30 30 30 56 v150 a22 22 0 0 1 -22 22 h-50 a22 22 0 0 1 -22 -22 v-150 c0 -26 8 -44 30 -56 z"
              fill="none" stroke="#7db3ec" strokeWidth="4" />
            <text x="75" y="196" textAnchor="middle" fontSize="21" fontWeight="800" fill={frac > 0.32 ? '#fff' : '#2e7fd9'}>
              {glasses}/{goalGlasses}
            </text>
            <text x="75" y="216" textAnchor="middle" fontSize="11" fill={frac > 0.32 ? '#e3f1fd' : '#7a748c'}>glasses</text>
          </svg>
          {ticked > 0 && <span key={ticked} className="ticked">Ticked! ✓</span>}
        </button>
        <div className="droplets" aria-hidden>
          {Array.from({ length: goalGlasses }, (_, i) => (
            <span key={i} className={i < glasses ? 'on' : ''}>💧</span>
          ))}
        </div>
        <div className="row wrap" style={{ justifyContent: 'center' }}>
          <button className="btn small" onClick={() => add(250)}>+250 ml</button>
          <button className="btn small ghost" onClick={() => add(500)}>+500 ml</button>
          <button className="btn small ghost" onClick={() => add(-250)} disabled={health.waterMl === 0}>Undo</button>
        </div>
        <p className="muted small">{health.waterMl} ml of {state.waterGoalMl} ml{health.waterMl > state.waterGoalMl ? ' — over goal, nicely hydrated' : ''} · syncs with your Today card</p>
      </div>
    </Card>
  );
}

/* Sleep arc: bedtime range 20:00–02:00 on the left half, wake 04:00–10:00 on the right. */
const ARC = { cx: 190, cy: 180, r: 140 };
function arcPoint(frac: number): [number, number] {
  const a = Math.PI * (1 - frac);
  return [ARC.cx + ARC.r * Math.cos(a), ARC.cy - ARC.r * Math.sin(a)];
}
const bedToFrac = (mins: number) => {
  const rel = mins >= 12 * 60 ? mins - 20 * 60 : mins + 4 * 60; // 20:00 -> 0, 02:00 -> 360
  return clamp(rel / 360, 0, 0.5);
};
const wakeToFrac = (mins: number) => 0.5 + clamp((mins - 4 * 60) / 360, 0, 0.5);
const fracToBed = (f: number) => (20 * 60 + f * 720) % 1440;
const fracToWake = (f: number) => 4 * 60 + (f - 0.5) * 720;

function SleepArc() {
  const { state, update } = useDincharya();
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef<'bed' | 'wake' | null>(null);

  const health = todayHealth(state);
  const duration = sleepDurationMinutes(health.bedtime, health.wake);
  const quality = duration >= 7.5 * 60 ? 'Well rested' : duration >= 6.5 * 60 ? 'Decent' : 'Too short';
  const onTarget = Math.abs(duration - state.sleepGoalMinutes) <= 30;

  const setFromPointer = (e: React.PointerEvent) => {
    if (!dragging.current || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 380;
    const y = ((e.clientY - rect.top) / rect.height) * 220;
    let angle = Math.atan2(ARC.cy - y, x - ARC.cx); // 0..pi across the arc
    angle = clamp(angle, 0, Math.PI);
    const frac = 1 - angle / Math.PI;
    const snap = (m: number) => Math.round(m / 15) * 15;
    if (dragging.current === 'bed') {
      const f = clamp(frac, 0, 0.5);
      update((d) => { const h = todayHealth(d); setSleep(d, snap(fracToBed(f)) % 1440, h.wake); });
    } else {
      const f = clamp(frac, 0.5, 1);
      update((d) => { const h = todayHealth(d); setSleep(d, h.bedtime, snap(fracToWake(f))); });
    }
  };

  const [bx, by] = arcPoint(bedToFrac(health.bedtime));
  const [wx, wy] = arcPoint(wakeToFrac(health.wake));
  const arcPath = (f1: number, f2: number) => {
    const [x1, y1] = arcPoint(f1), [x2, y2] = arcPoint(f2);
    return `M${x1} ${y1} A${ARC.r} ${ARC.r} 0 0 1 ${x2} ${y2}`;
  };
  const step = (which: 'bed' | 'wake', delta: number) => update((d) => {
    const h = todayHealth(d);
    if (which === 'bed') setSleep(d, h.bedtime + delta, h.wake);
    else setSleep(d, h.bedtime, clamp(h.wake + delta, 3 * 60, 12 * 60));
  });

  return (
    <Card icon="🌙" iconColor="#5b6abf" title="Set your sleep" sub="Drag the moon and sun, or use the steppers">
      <svg ref={svgRef} viewBox="0 0 380 220" style={{ width: '100%', display: 'block', touchAction: 'none' }}
        onPointerMove={setFromPointer}
        onPointerUp={() => { dragging.current = null; }}
        role="img" aria-label={`Sleep from ${fmtTime(health.bedtime)} to ${fmtTime(health.wake)}, ${fmtDuration(duration)}`}>
        <path d={arcPath(0, 1)} fill="none" stroke="var(--track)" strokeWidth="20" strokeLinecap="round" />
        <path d={arcPath(bedToFrac(health.bedtime), wakeToFrac(health.wake))} fill="none" stroke="#5b6abf"
          strokeWidth="20" strokeLinecap="round" opacity="0.9" />
        <g className="sleep-handle" transform={`translate(${bx},${by})`}
          onPointerDown={(e) => { dragging.current = 'bed'; (e.target as Element).setPointerCapture?.(e.pointerId); }}>
          <circle r="21" fill="#2e3560" stroke="#fff" strokeWidth="3" />
          <text textAnchor="middle" dy="6" fontSize="17">🌙</text>
        </g>
        <g className="sleep-handle" transform={`translate(${wx},${wy})`}
          onPointerDown={(e) => { dragging.current = 'wake'; (e.target as Element).setPointerCapture?.(e.pointerId); }}>
          <circle r="21" fill="#f2b84b" stroke="#fff" strokeWidth="3" />
          <text textAnchor="middle" dy="6" fontSize="17">☀️</text>
        </g>
        <text x={ARC.cx} y={ARC.cy - 46} textAnchor="middle" fontSize="34" fontWeight="800" fill="var(--text)">
          {fmtDuration(duration)}
        </text>
        <text x={ARC.cx} y={ARC.cy - 20} textAnchor="middle" fontSize="14" fill="var(--muted)">{quality}</text>
      </svg>
      <div className="row wrap" style={{ justifyContent: 'center' }}>
        <span className="chip">🌙 Bed
          <button aria-label="Bedtime 15 minutes earlier" onClick={() => step('bed', -15)}>−</button>
          <strong>{fmtTime(health.bedtime)}</strong>
          <button aria-label="Bedtime 15 minutes later" onClick={() => step('bed', 15)}>+</button>
        </span>
        <span className="chip">☀️ Wake
          <button aria-label="Wake 15 minutes earlier" onClick={() => step('wake', -15)}>−</button>
          <strong>{fmtTime(health.wake)}</strong>
          <button aria-label="Wake 15 minutes later" onClick={() => step('wake', 15)}>+</button>
        </span>
        <span className="chip" style={onTarget ? { background: '#d8f5e3', color: '#1d6b45' } : {}}>
          {onTarget ? '✓ On target' : `Goal ${fmtDuration(state.sleepGoalMinutes)}`}
        </span>
      </div>
    </Card>
  );
}

function SleepWeek() {
  const { state } = useDincharya();
  const week = last7Health(state);
  const hours = week.map((h) => h.sleepMinutes / 60);
  const avg = hours.reduce((a, b) => a + b, 0) / hours.length;
  const good = hours.filter((h) => h >= 7).length;
  const pts = hours.map((h, i) => [36 + i * 52, 128 - (Math.max(5, h) - 5) * 26] as [number, number]);
  const days = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'];
  const todayIdx = (new Date().getDay() + 3) % 7;
  return (
    <Card icon="⭐" iconColor="#2e3560" title="Last 7 nights" sub={`avg ${fmtDuration(avg * 60)} · ${good} good nights`}>
      <svg viewBox="0 0 380 168" style={{ width: '100%', display: 'block' }} role="img" aria-label="Sleep duration, last 7 nights">
        <rect width="380" height="168" rx="16" fill="#1a2048" />
        {Array.from({ length: 42 }, (_, i) => (
          <circle key={i} cx={(i * 89) % 380} cy={(i * 53) % 120} r={i % 6 === 0 ? 1.8 : 1.1} fill="#fff" opacity="0.7" />
        ))}
        <line x1="20" x2="360" y1={128 - 2 * 26} y2={128 - 2 * 26} stroke="#f2c14e" strokeDasharray="4 5" opacity="0.7" />
        <text x="356" y={128 - 2 * 26 - 6} textAnchor="end" fontSize="10" fill="#f2c14e">7h</text>
        <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="#a8c8f7" strokeWidth="2.5" strokeLinejoin="round" />
        {pts.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="5" fill={hours[i] >= 7 ? '#f2c14e' : '#7db3ec'} stroke="#1a2048" strokeWidth="2" />
            <text x={x} y={y - 11} textAnchor="middle" fontSize="10.5" fill="#dbe7fd">{hours[i].toFixed(1)}h</text>
            <text x={x} y="156" textAnchor="middle" fontSize="11" fill="#9aa5d4">
              {days[(todayIdx - 6 + i + 7) % 7]}
            </text>
          </g>
        ))}
      </svg>
    </Card>
  );
}

function Steps() {
  const { state, update, toast } = useDincharya();
  const health = todayHealth(state);
  const week = last7Health(state);
  const [manual, setManual] = useState('');
  const max = Math.max(...week.map((h) => h.steps), state.stepsGoal, 1);
  const days = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'];
  const todayIdx = (new Date().getDay() + 3) % 7;
  return (
    <Card icon="👣" iconColor="#43b581" title="Steps" sub={`${Math.max(0, state.stepsGoal - health.steps).toLocaleString()} to your ${state.stepsGoal.toLocaleString()} goal`}>
      <div className="row">
        <span className="big-num">{health.steps.toLocaleString()}</span>
        <span className="spacer" />
        <button className="btn small" onClick={() => {
          update((d) => { setSteps(d, todayHealth(d).steps + 1000); });
          toast(health.steps + 1000 >= state.stepsGoal ? 'Step goal reached 👣🎉' : '+1,000 steps logged 👣');
        }}>Log a walk +1,000</button>
      </div>
      <div style={{ margin: '12px 0' }}><Bar value={health.steps / state.stepsGoal} color="#43b581" /></div>
      <form className="row" style={{ marginBottom: 10 }} onSubmit={(e) => {
        e.preventDefault();
        const v = parseInt(manual, 10);
        if (Number.isNaN(v) || v < 0) return;
        update((d) => { setSteps(d, v); });
        setManual('');
        toast(`Steps set to ${v.toLocaleString()} 👣`);
      }}>
        <input className="text-input" type="number" min="0" placeholder="Set today's steps…"
          value={manual} onChange={(e) => setManual(e.target.value)} aria-label="Set today's steps" />
        <button className="btn small ghost" type="submit">Set</button>
      </form>
      <svg viewBox="0 0 380 120" style={{ width: '100%', display: 'block' }} role="img" aria-label="Steps this week">
        <path d="M0 96 Q120 58 240 84 T380 70 V120 H0 Z" fill="#a9d69b" opacity="0.65" />
        <g transform="translate(338,38)">
          <path d="M-7 44 L-4 0 H4 L7 44 Z" fill="#fff" />
          <path d="M-5.6 30 H5.6 L4.8 18 H-4.8 Z" fill="#e5484d" />
          <rect x="-6" y="-9" width="12" height="10" rx="2" fill="#f2b84b" />
        </g>
        {week.map((day, i) => {
          const v = day.steps;
          const h = (v / max) * 78;
          const isToday = i === week.length - 1;
          return (
            <g key={i}>
              <rect x={26 + i * 48} y={100 - h} width="30" height={h} rx="8"
                fill={isToday ? '#43b581' : 'rgba(67,181,129,0.4)'} />
              <text x={41 + i * 48} y="116" textAnchor="middle" fontSize="10.5" fill="var(--muted)">
                {days[(todayIdx - 6 + i + 7) % 7]}
              </text>
            </g>
          );
        })}
      </svg>
    </Card>
  );
}

const HABIT_ICONS = ['🌿', '🧘', '🏃', '📖', '💧', '🥗', '✍️', '🎸', '🧠', '😴', '🦷', '🚶'];

interface HabitForm { id: string | null; name: string; icon: string }

function Habits() {
  const { state, update, toast, celebrate } = useDincharya();
  const [form, setForm] = useState<HabitForm | null>(null);
  const habits = live(state.habits);
  const done = habits.filter((h) => habitDoneOn(state, h.id, state.date)).length;

  const save = () => {
    if (!form) return;
    const name = form.name.trim();
    const icon = form.icon.trim() || '🌿';
    if (!name) { toast('Give your habit a name first'); return; }
    if (habits.some((h) => h.id !== form.id && h.name.trim().toLowerCase() === name.toLowerCase())) {
      toast(`"${name}" is already a habit`); return;
    }
    update((d) => {
      if (form.id) {
        const x = d.habits.find((y) => y.id === form.id);
        if (x) { x.name = name; x.icon = icon; touch(x); }
      } else {
        d.habits.push(stamp({ id: uid(), name, icon }));
      }
    });
    toast(form.id ? `Habit updated: ${icon} ${name}` : `New habit: ${icon} ${name} 🌿`);
    setForm(null);
  };

  const deleteHabit = (id: string, name: string) => {
    if (!window.confirm(`Delete the habit "${name}"? Its streak will no longer be tracked.`)) return;
    update((d) => {
      const x = d.habits.find((y) => y.id === id);
      if (x) { x.deletedAt = nowIso(); touch(x); }
    });
    setForm(null);
    toast(`Habit "${name}" removed`);
  };

  return (
    <Card icon="🌿" iconColor="#43b581" title="Daily habits" sub={`${done} of ${habits.length} done today`}
      action={(
        <button className="btn small ghost" onClick={() => setForm({ id: null, name: '', icon: '🌿' })}>
          + Add habit
        </button>
      )}>
      {habits.length === 0 && <Empty icon="🌿" text="No habits yet — add your first small win." />}
      {habits.map((h, i) => { const doneToday = habitDoneOn(state, h.id, state.date); return (
        <div key={h.id} className="row">
          <span className="muted small" style={{ fontFamily: 'var(--font-mono)', width: 20 }}>{i + 1}.</span>
          <div style={{ flex: 1 }}>
            <CheckRow done={doneToday} onToggle={() => {
              update((d) => { toggleHabit(d, h.id); });
              if (!doneToday && done + 1 === habits.length) { toast('All habits done today 🌿🎉'); celebrate(); }
            }}>
              {h.icon} {h.name}
            </CheckRow>
          </div>
          <span className="habit-streak">🔥 {habitStreak(state, h.id)}d</span>
          <button className="btn small ghost" aria-label={`Edit habit ${h.name}`}
            onClick={() => setForm({ id: h.id, name: h.name, icon: h.icon })}>✏️</button>
          <button className="btn small ghost" aria-label={`Delete habit ${h.name}`}
            onClick={() => deleteHabit(h.id, h.name)}>🗑️</button>
        </div>
      ); })}
      <div style={{ marginTop: 12 }}><Bar value={habits.length ? done / habits.length : 0} /></div>
      {form && (
        <Modal title={form.id ? 'Edit habit' : 'Add a habit'} onClose={() => setForm(null)}>
          <form onSubmit={(e) => { e.preventDefault(); save(); }}>
            <div className="field">
              <label htmlFor="habit-name">Habit name</label>
              <input id="habit-name" className="text-input" placeholder="e.g. Meditate 10 minutes"
                value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="habit-icon">Icon</label>
              <div className="row wrap" style={{ marginBottom: 8 }}>
                {HABIT_ICONS.map((icon) => (
                  <button key={icon} type="button" className="btn small ghost"
                    aria-label={`Use icon ${icon}`} aria-pressed={form.icon === icon}
                    style={form.icon === icon ? { background: '#d8f5e3' } : undefined}
                    onClick={() => setForm({ ...form, icon })}>{icon}</button>
                ))}
              </div>
              <input id="habit-icon" className="text-input" placeholder="Or type your own emoji…"
                maxLength={8} value={form.icon}
                onChange={(e) => setForm({ ...form, icon: e.target.value })} />
            </div>
            <div className="row wrap">
              <button className="btn" type="submit">{form.id ? 'Save habit' : 'Add habit'}</button>
              <button className="btn ghost" type="button" onClick={() => setForm(null)}>Cancel</button>
              {form.id && (
                <>
                  <span className="spacer" />
                  <button className="btn ghost" type="button" aria-label={`Delete habit ${form.name}`}
                    onClick={() => deleteHabit(form.id!, form.name.trim() || 'this habit')}>🗑️ Delete</button>
                </>
              )}
            </div>
          </form>
        </Modal>
      )}
    </Card>
  );
}

export default function Health() {
  return (
    <div>
      <Eyebrow>Health</Eyebrow>
      <h2 className="page-title">Small taps, <em>healthy days</em></h2>
      <div className="grid grid-2">
        <WaterBottle />
        <div className="grid" style={{ gap: 18, alignContent: 'start' }}>
          <SleepArc />
          <SleepWeek />
        </div>
        <Steps />
        <Habits />
      </div>
    </div>
  );
}
