import { useEffect, useMemo, useRef, useState } from 'react';
import { useDayline } from '../lib/store';
import { Bar, Card, CheckRow, Eyebrow, Modal, Ring } from '../components/ui';
import type { Block, SkyMode } from '../lib/types';
import {
  clamp, daysUntil, fmtDateShort, fmtDuration, fmtTime, greetingForHour, money,
  parseTime, skyPhaseForHour, todayIso, uid, type SkyPhase,
} from '../lib/time';

const SKIES: Record<SkyPhase, { top: string; mid: string; low: string; hill1: string; hill2: string; hill3: string; sun: string; sunY: number }> = {
  sunrise: { top: '#8fb8e8', mid: '#f6c9a0', low: '#fde3c2', hill1: '#a8c69a', hill2: '#7fae7c', hill3: '#5d9264', sun: '#ffb84d', sunY: 0.62 },
  day: { top: '#7ec3ee', mid: '#bfe6f7', low: '#eaf7fd', hill1: '#a9d69b', hill2: '#7cbf7e', hill3: '#57a05e', sun: '#ffd93d', sunY: 0.2 },
  sunset: { top: '#7a6bb5', mid: '#e88ca0', low: '#fbc98b', hill1: '#7d9b7a', hill2: '#5d8266', hill3: '#40634c', sun: '#ff8c5a', sunY: 0.66 },
  night: { top: '#141a3d', mid: '#232a56', low: '#33396e', hill1: '#2c3a5e', hill2: '#222e4e', hill3: '#18223e', sun: '#f4f1de', sunY: 0.22 },
};

function HeroScene({ phase }: { phase: SkyPhase }) {
  const s = SKIES[phase];
  const night = phase === 'night';
  return (
    <svg className="scene" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={s.top} /><stop offset="55%" stopColor={s.mid} /><stop offset="100%" stopColor={s.low} />
        </linearGradient>
      </defs>
      <rect width="1200" height="420" fill="url(#sky)" />
      {night && Array.from({ length: 70 }, (_, i) => (
        <circle key={i} cx={(i * 173) % 1200} cy={(i * 97) % 210} r={i % 5 === 0 ? 2.2 : 1.3} fill="#fff" opacity={0.5 + (i % 4) * 0.13} />
      ))}
      <circle cx="930" cy={420 * s.sunY} r={night ? 34 : 44} fill={s.sun} opacity="0.95" />
      {night && <circle cx="915" cy={420 * s.sunY - 8} r="30" fill={s.top} opacity="0.55" />}
      <g fill="#ffffff" opacity={night ? 0.14 : 0.85}>
        <ellipse cx="240" cy="80" rx="90" ry="24" /><ellipse cx="300" cy="66" rx="60" ry="20" />
        <ellipse cx="700" cy="56" rx="74" ry="19" /><ellipse cx="1060" cy="120" rx="84" ry="21" />
      </g>
      {!night && (
        <g stroke="#3a4460" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity="0.7">
          <path d="M470 92 q8 -8 16 0 q8 -8 16 0" /><path d="M540 118 q7 -7 14 0 q7 -7 14 0" />
          <path d="M400 128 q6 -6 12 0 q6 -6 12 0" />
        </g>
      )}
      {/* hot-air balloon */}
      <g transform="translate(610,120)">
        <ellipse cx="0" cy="0" rx="30" ry="36" fill="#e56ca0" />
        <path d="M-30 0 a30 36 0 0 1 60 0 l-14 0 a16 36 0 0 0 -32 0 z" fill="#f2b84b" opacity="0.85" />
        <path d="M-14 32 L-8 48 M14 32 L8 48" stroke="#6b4a2f" strokeWidth="2" />
        <rect x="-10" y="48" width="20" height="14" rx="3" fill="#8a5a33" />
      </g>
      <path d="M0 300 Q 260 220 520 282 T 1200 268 V420 H0 Z" fill={s.hill1} />
      {/* windmill */}
      <g transform="translate(1052,238)">
        <path d="M-13 74 L-5 0 H5 L13 74 Z" fill="#f4ead8" />
        <g stroke="#e8dcc4" strokeWidth="7" strokeLinecap="round">
          <path d="M0 -4 L-34 -38" /><path d="M0 -4 L34 -38" /><path d="M0 -4 L-34 30" /><path d="M0 -4 L34 30" />
        </g>
        <circle cx="0" cy="-4" r="6" fill="#c9574f" />
        <rect x="-6" y="44" width="12" height="30" rx="5" fill="#8a5a33" />
      </g>
      <path d="M0 348 Q 320 282 640 336 T 1200 326 V420 H0 Z" fill={s.hill2} />
      <g>
        {[[120, 330], [210, 348], [860, 322], [960, 344], [420, 356]].map(([x, y], i) => (
          <g key={i} transform={`translate(${x},${y})`}>
            <rect x="-3" y="0" width="6" height="22" fill="#6b4a2f" />
            <circle cx="0" cy="-16" r="20" fill={s.hill3} />
            <circle cx="-14" cy="-4" r="13" fill={s.hill3} /><circle cx="14" cy="-4" r="13" fill={s.hill3} />
          </g>
        ))}
      </g>
      <path d="M0 392 Q 360 344 720 384 T 1200 380 V420 H0 Z" fill={s.hill3} />
    </svg>
  );
}

function DayDial({ blocks, nowMins }: { blocks: Block[]; nowMins: number }) {
  const size = 228, r = 96, c = 2 * Math.PI * r;
  const current = blocks.find((b) => nowMins >= b.start && nowMins < b.end);
  const next = [...blocks].sort((a, b) => a.start - b.start).find((b) => b.start > nowMins);
  const angle = (nowMins / 1440) * 2 * Math.PI - Math.PI / 2;
  return (
    <div className="dial-wrap" aria-label="Day dial">
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="rgba(255,255,255,0.28)" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(120,120,150,0.25)" strokeWidth="17" />
        {blocks.map((b) => {
          const frac = (b.end - b.start) / 1440;
          const offset = (b.start / 1440) * c;
          return (
            <circle key={b.id} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={b.color} strokeWidth="17"
              strokeDasharray={`${Math.max(2, frac * c - 3)} ${c}`} strokeDashoffset={-offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`} strokeLinecap="round" opacity="0.92" />
          );
        })}
        <circle cx={size / 2 + r * Math.cos(angle)} cy={size / 2 + r * Math.sin(angle)} r="7" fill="#e5484d" stroke="#fff" strokeWidth="2.5" />
      </svg>
      <div className="dial-centre">
        <span className="now-label">{current ? 'NOW' : next ? 'NEXT UP' : 'DAY DONE'}</span>
        <span className="now-title">{current?.title ?? next?.title ?? 'Time to unwind'}</span>
        <span className="now-left">
          {current ? `${fmtDuration(current.end - nowMins)} left`
            : next ? `starts ${fmtTime(next.start)}` : '🌙'}
        </span>
        {current && <Bar value={(nowMins - current.start) / (current.end - current.start)} color={current.color} />}
      </div>
    </div>
  );
}

const AXIS_START = 6 * 60, AXIS_END = 22 * 60;
const pct = (mins: number) => ((mins - AXIS_START) / (AXIS_END - AXIS_START)) * 100;

function Timeline({ nowMins, onEdit }: { nowMins: number; onEdit: (b: Block) => void }) {
  const { state, update } = useDayline();
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; startX: number; origStart: number; moved: boolean } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const blocks = [...state.blocks].sort((a, b) => a.start - b.start);
  const planned = blocks.reduce((a, b) => a + (b.end - b.start), 0);
  const current = blocks.find((b) => nowMins >= b.start && nowMins < b.end);
  const doneMins = blocks.reduce((a, b) => a + clamp(Math.min(b.end, nowMins) - b.start, 0, b.end - b.start), 0);
  const freeMins = (AXIS_END - AXIS_START) - planned;

  const overlaps = (id: string, start: number, end: number) =>
    state.blocks.some((b) => b.id !== id && start < b.end && end > b.start);

  const moveBlock = (id: string, newStart: number) => {
    const block = state.blocks.find((b) => b.id === id);
    if (!block) return;
    const dur = block.end - block.start;
    const snapped = clamp(Math.round(newStart / 15) * 15, AXIS_START, AXIS_END - dur);
    if (overlaps(id, snapped, snapped + dur)) return;
    update((d) => {
      const b = d.blocks.find((x) => x.id === id)!;
      b.start = snapped; b.end = snapped + dur;
    });
  };

  return (
    <Card icon="🗓️" iconColor="#6c6ce5" title="Your day"
      sub={`${blocks.length} blocks · ${fmtDuration(planned)} planned${current ? ` · now: ${current.title}` : ''}`}
      action={<span className="chip">Drag to move · tap to open</span>}>
      <div className="timeline-scroll">
        <div className="timeline" ref={ref}>
          {Array.from({ length: 9 }, (_, i) => AXIS_START + i * 120).map((m) => (
            <span key={m}>
              <span className="hour" style={{ left: `${pct(m)}%` }}>{fmtTime(m)}</span>
              <span className="hour-line" style={{ left: `${pct(m)}%` }} />
            </span>
          ))}
          {nowMins >= AXIS_START && nowMins <= AXIS_END && (
            <div className="tl-now" style={{ left: `${pct(nowMins)}%` }}>
              <span className="bubble">{fmtTime(nowMins)}</span>
            </div>
          )}
          {blocks.map((b) => (
            <div key={b.id} className={`tl-block ${dragId === b.id ? 'dragging' : ''}`}
              style={{ left: `${pct(b.start)}%`, width: `calc(${pct(b.end) - pct(b.start)}% - 4px)`, background: b.color }}
              tabIndex={0} role="button"
              aria-label={`${b.title}, ${fmtTime(b.start)} to ${fmtTime(b.end)}. Arrow keys move, Enter edits.`}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') { e.preventDefault(); moveBlock(b.id, b.start - 15); }
                if (e.key === 'ArrowRight') { e.preventDefault(); moveBlock(b.id, b.start + 15); }
                if (e.key === 'Enter') onEdit(b);
              }}
              onPointerDown={(e) => {
                (e.target as HTMLElement).setPointerCapture(e.pointerId);
                drag.current = { id: b.id, startX: e.clientX, origStart: b.start, moved: false };
                setDragId(b.id);
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (!d || d.id !== b.id || !ref.current) return;
                const dx = e.clientX - d.startX;
                if (Math.abs(dx) > 4) d.moved = true;
                if (!d.moved) return;
                const minsPerPx = (AXIS_END - AXIS_START) / ref.current.offsetWidth;
                moveBlock(b.id, d.origStart + dx * minsPerPx);
              }}
              onPointerUp={() => {
                const d = drag.current;
                drag.current = null; setDragId(null);
                if (d && !d.moved) onEdit(b);
              }}>
              <div className="t">{nowMins >= b.start && nowMins < b.end ? '● ' : ''}{b.title}</div>
              <div className="s">{fmtTime(b.start)}–{fmtTime(b.end)}{b.subtasks.length ? ` · ${b.subtasks.filter((s) => s.done).length}/${b.subtasks.length}` : ''}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="load-bars" aria-hidden>
        {Array.from({ length: 24 }, (_, h) => {
          const load = blocks.reduce((a, b) => a + clamp(Math.min(b.end, (h + 1) * 60) - Math.max(b.start, h * 60), 0, 60), 0);
          return <div key={h} className={`lb ${load ? 'filled' : ''} ${h === Math.floor(nowMins / 60) ? 'current' : ''}`}
            style={{ height: `${Math.max(8, (load / 60) * 100)}%` }} title={`${pad2(h)}:00 · ${load}m`} />;
        })}
      </div>
      <div className="row wrap" style={{ marginTop: 14 }}>
        <span className="chip">🌤️ Free time · {fmtDuration(Math.max(0, freeMins))}</span>
        <span className="chip">✅ Done so far · {fmtDuration(doneMins)}</span>
        <span className="chip">🧱 Longest block · {fmtDuration(Math.max(...blocks.map((b) => b.end - b.start)))}</span>
      </div>
    </Card>
  );
}
const pad2 = (n: number) => String(n).padStart(2, '0');

function BlockEditor({ block, onClose }: { block: Block; onClose: () => void }) {
  const { state, update, toast } = useDayline();
  const live = state.blocks.find((b) => b.id === block.id) ?? block;
  const colors = ['#6c6ce5', '#43b581', '#e56ca0', '#f2b84b', '#4aa3df', '#f28c5a', '#9b6ce5', '#e5484d'];
  const set = (fn: (b: Block) => void) => update((d) => { const b = d.blocks.find((x) => x.id === block.id); if (b) fn(b); });
  return (
    <Modal title="Edit block" onClose={onClose}>
      <div className="field"><label>Title</label>
        <input className="text-input" value={live.title} onChange={(e) => set((b) => { b.title = e.target.value; })} /></div>
      <div className="row">
        <div className="field" style={{ flex: 1 }}><label>Start</label>
          <input type="time" step={900} className="text-input" value={fmtTime(live.start)}
            onChange={(e) => set((b) => { b.start = parseTime(e.target.value); })} /></div>
        <div className="field" style={{ flex: 1 }}><label>End</label>
          <input type="time" step={900} className="text-input" value={fmtTime(live.end)}
            onChange={(e) => set((b) => { b.end = Math.max(b.start + 15, parseTime(e.target.value)); })} /></div>
      </div>
      <div className="field"><label>Colour</label>
        <div className="swatch-row">{colors.map((c) => (
          <button key={c} className={`swatch ${live.color === c ? 'active' : ''}`} style={{ background: c }}
            aria-label={`Colour ${c}`} onClick={() => set((b) => { b.color = c; })} />
        ))}</div></div>
      <div className="field"><label>Mode</label>
        <div className="row">
          {(['normal', 'focus'] as const).map((m) => (
            <button key={m} className={`cat-chip ${live.mode === m ? 'active' : ''}`}
              onClick={() => set((b) => { b.mode = m; })}>{m === 'focus' ? '🎯 Focus' : 'Normal'}</button>
          ))}
        </div></div>
      {live.subtasks.length > 0 && (
        <div className="field"><label>Subtasks</label>
          {live.subtasks.map((s) => (
            <CheckRow key={s.id} done={s.done} onToggle={() => set((b) => {
              const t = b.subtasks.find((x) => x.id === s.id); if (t) t.done = !t.done;
            })}>{s.text}</CheckRow>
          ))}</div>
      )}
      <div className="row" style={{ marginTop: 16 }}>
        <button className="btn ghost" onClick={() => {
          update((d) => { d.blocks = d.blocks.filter((b) => b.id !== block.id); });
          toast('Block removed'); onClose();
        }}>Delete</button>
        <span className="spacer" />
        <button className="btn" onClick={onClose}>Done</button>
      </div>
    </Modal>
  );
}

function FocusTimer() {
  const { state, update, toast } = useDayline();
  const [preset, setPreset] = useState(25);
  const [left, setLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const todaySessions = state.focusSessions.filter((s) => s.date === todayIso()).length;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => clearInterval(t);
  }, [running]);

  useEffect(() => {
    if (left === 0 && running) {
      setRunning(false);
      update((d) => { d.focusSessions.push({ id: uid(), date: todayIso(), minutes: preset, flower: Math.floor(Math.random() * 5) }); });
      toast('Session complete — a flower grew in your garden 🌸');
      setLeft(preset * 60);
    }
  }, [left, running, preset, update, toast]);

  return (
    <Card icon="🎯" iconColor="#6c6ce5" title="Focus timer" sub={`${todaySessions} session${todaySessions === 1 ? '' : 's'} today · each grows a flower`}>
      <div className="timer-face">{pad2(Math.floor(left / 60))}:{pad2(left % 60)}</div>
      <div className="row" style={{ justifyContent: 'center', margin: '10px 0 14px' }}>
        {[5, 15, 25, 50].map((m) => (
          <button key={m} className={`cat-chip ${preset === m ? 'active' : ''}`}
            onClick={() => { setPreset(m); setLeft(m * 60); setRunning(false); }}>{m}m</button>
        ))}
      </div>
      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="btn" onClick={() => setRunning((r) => !r)}>{running ? '⏸ Pause' : '▶ Start'}</button>
        <button className="btn ghost" onClick={() => { setRunning(false); setLeft(preset * 60); }}>Reset</button>
      </div>
    </Card>
  );
}

export default function Today() {
  const { state, update, toast, now } = useDayline();
  const [editing, setEditing] = useState<Block | null>(null);
  const [closing, setClosing] = useState(false);
  const [newTask, setNewTask] = useState('');
  const [noteDraft, setNoteDraft] = useState('');

  const hour = now.getHours();
  const phase: SkyPhase = state.theme === 'dark' && state.skyMode === 'auto'
    ? 'night'
    : state.skyMode === 'auto' ? skyPhaseForHour(hour) : state.skyMode;
  const nowMins = hour * 60 + now.getMinutes();
  const blocks = [...state.blocks].sort((a, b) => a.start - b.start);
  const remaining = blocks.filter((b) => b.end > nowMins).length;
  const habitsDone = state.habits.filter((h) => h.done).length;
  const glasses = Math.round(state.waterMl / 250);
  const goalGlasses = Math.round(state.waterGoalMl / 250);
  const book = state.books.find((b) => b.status === 'reading') ?? state.books[0];
  const nextTrip = [...state.trips].sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  const tasksDone = state.tasks.filter((t) => t.done).length;
  const upcoming = blocks.filter((b) => b.end > nowMins).slice(0, 3);
  const dateLabel = now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase();

  const logPages = () => {
    update((d) => {
      const b = d.books.find((x) => x.id === book.id)!;
      b.pagesRead = Math.min(b.pages, b.pagesRead + 10);
      const today = d.readingLog.find((r) => r.date === todayIso());
      if (today) today.pages += 10; else d.readingLog.push({ date: todayIso(), pages: 10 });
    });
    toast('+10 pages logged 📖');
  };

  const skyButtons: { mode: SkyMode; icon: string; label: string }[] = [
    { mode: 'auto', icon: '🕐', label: 'Follow the clock' },
    { mode: 'sunrise', icon: '🌅', label: 'Sunrise' },
    { mode: 'day', icon: '☀️', label: 'Day' },
    { mode: 'sunset', icon: '🌇', label: 'Sunset' },
    { mode: 'night', icon: '🌙', label: 'Night' },
  ];

  return (
    <div>
      <Eyebrow>Today</Eyebrow>
      <div className={`hero ${phase === 'night' ? 'night' : ''}`}>
        <HeroScene phase={phase} />
        <div className="hero-content">
          <span className="live-badge"><span className="live-dot" /> LIVE · {dateLabel} · {fmtTime(nowMins)} · 14° clear</span>
          <h1>{greetingForHour(hour)}, <em>{state.name}.</em></h1>
          <p className="sub">{remaining} block{remaining === 1 ? '' : 's'} still ahead. The dial shows where each one sits.</p>
          <div className="sky-switch" role="group" aria-label="Sky time of day">
            {skyButtons.map((b) => (
              <button key={b.mode} title={b.label} aria-label={b.label}
                className={state.skyMode === b.mode ? 'active' : ''}
                onClick={() => update((d) => { d.skyMode = b.mode; })}>{b.icon}</button>
            ))}
          </div>
          <div className="hero-stats">
            <div className="hero-stat"><div className="v">{remaining}</div><div className="k">Left</div></div>
            <div className="hero-stat"><div className="v">{state.focusSessions.filter((s) => s.date === todayIso()).length}</div><div className="k">Focus</div></div>
            <div className="hero-stat"><div className="v">{habitsDone}/{state.habits.length}</div><div className="k">Habits</div></div>
            <button className="btn" style={{ alignSelf: 'center' }} onClick={() => setClosing(true)}>Close the day 🌙</button>
          </div>
        </div>
        <DayDial blocks={state.blocks} nowMins={nowMins} />
      </div>

      <div className="grid grid-5" style={{ marginTop: 18 }}>
        <div className="stat-card tint-blue">
          <span className="icon-chip" style={{ background: '#2e7fd9' }}>💧</span>
          <button className="icon-btn stat-action" aria-label="Add a glass of water"
            onClick={() => { update((d) => { d.waterMl = Math.min(d.waterGoalMl, d.waterMl + 250); }); toast('Ticked! One glass down 💧'); }}>+</button>
          <div className="big-num">{glasses} / {goalGlasses}</div>
          <div className="caption">glasses of water</div>
          <Bar value={state.waterMl / state.waterGoalMl} color="#2e7fd9" />
        </div>
        <div className="stat-card tint-green">
          <span className="icon-chip" style={{ background: '#43b581' }}>👣</span>
          <div className="big-num">{state.steps.toLocaleString()}</div>
          <div className="caption">{Math.max(0, state.stepsGoal - state.steps).toLocaleString()} to your {state.stepsGoal.toLocaleString()} goal</div>
          <Bar value={state.steps / state.stepsGoal} color="#43b581" />
        </div>
        <div className="stat-card tint-purple">
          <span className="icon-chip" style={{ background: '#9b6ce5' }}>📖</span>
          <button className="btn small stat-action" onClick={logPages}>+10 pages</button>
          <div className="big-num">{Math.round((book.pagesRead / book.pages) * 100)}%</div>
          <div className="caption">{book.title} · p.{book.pagesRead}/{book.pages}</div>
          <Bar value={book.pagesRead / book.pages} color="#9b6ce5" />
        </div>
        <div className="stat-card tint-amber">
          <span className="icon-chip" style={{ background: '#e5a13c' }}>👛</span>
          <div className="big-num">{money(state.dailyBudget - state.spentToday)}</div>
          <div className="caption">of {money(state.dailyBudget)} left today</div>
          <Bar value={1 - state.spentToday / state.dailyBudget} color="#e5a13c" />
        </div>
        <div className="stat-card tint-rose">
          <span className="icon-chip" style={{ background: '#e56ca0' }}>✈️</span>
          <div className="big-num">{daysUntil(nextTrip.startDate)}d</div>
          <div className="caption">to {nextTrip.destination} · {fmtDateShort(nextTrip.startDate)}</div>
          <Bar value={0.72} color="#e56ca0" />
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        <Timeline nowMins={nowMins} onEdit={setEditing} />
      </div>

      <div className="grid grid-3" style={{ marginTop: 18 }}>
        <Card icon="✔️" iconColor="#43b581" title="Today's list"
          action={<Ring value={state.tasks.length ? tasksDone / state.tasks.length : 0} size={54} stroke={6} />}>
          {state.tasks.map((t) => (
            <CheckRow key={t.id} done={t.done}
              onToggle={() => update((d) => { const x = d.tasks.find((y) => y.id === t.id)!; x.done = !x.done; })}>
              {t.text}
            </CheckRow>
          ))}
          <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => {
            e.preventDefault();
            if (!newTask.trim()) return;
            update((d) => { d.tasks.push({ id: uid(), text: newTask.trim(), done: false }); });
            setNewTask('');
          }}>
            <input className="text-input" placeholder="Add a task…" value={newTask} onChange={(e) => setNewTask(e.target.value)} />
            <button className="btn small" type="submit">Add</button>
          </form>
        </Card>

        <FocusTimer />

        <div className="grid" style={{ gap: 18, alignContent: 'start' }}>
          <Card icon="📝" iconColor="#f2b84b" title="Day notes">
            <textarea className="text-input" rows={3} value={state.dayNote}
              onChange={(e) => update((d) => { d.dayNote = e.target.value; })} />
            <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => {
              e.preventDefault();
              if (!noteDraft.trim()) return;
              update((d) => { d.notesLog.unshift({ id: uid(), time: fmtTime(nowMins), text: noteDraft.trim() }); });
              setNoteDraft('');
            }}>
              <input className="text-input" placeholder="Quick note…" value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} />
              <button className="btn small ghost" type="submit">Log</button>
            </form>
            {state.notesLog.slice(0, 3).map((n) => (
              <p key={n.id} className="small muted" style={{ marginTop: 8 }}>
                <span style={{ fontFamily: 'var(--font-mono)' }}>{n.time}</span> · {n.text}
              </p>
            ))}
          </Card>
          <Card icon="⏭️" iconColor="#e56ca0" title="Coming up">
            {upcoming.length === 0 && <p className="muted small">Nothing left today. Put your feet up 🌙</p>}
            {upcoming.map((b) => (
              <div key={b.id} className="row" style={{ padding: '6px 0' }}>
                <span className="dot" style={{ background: b.color, width: 10, height: 10 }} />
                <span style={{ flex: 1 }}>{b.title}</span>
                <span className="muted small" style={{ fontFamily: 'var(--font-mono)' }}>{fmtTime(b.start)}</span>
              </div>
            ))}
            <p className="small muted" style={{ marginTop: 10 }}>
              Tomorrow: Morning pages · Gym · Deep work — a gentle start.
            </p>
          </Card>
        </div>
      </div>

      {editing && <BlockEditor block={editing} onClose={() => setEditing(null)} />}
      {closing && (
        <Modal title="Close the day 🌙" onClose={() => setClosing(false)}>
          <p className="muted" style={{ marginBottom: 14 }}>Here's how today went, {state.name}.</p>
          <div className="stat-tiles" style={{ marginTop: 0 }}>
            <div className="stat-tile"><div className="v">{tasksDone}/{state.tasks.length}</div><div className="k">tasks done</div></div>
            <div className="stat-tile"><div className="v">{glasses}/{goalGlasses}</div><div className="k">glasses</div></div>
            <div className="stat-tile"><div className="v">{state.steps.toLocaleString()}</div><div className="k">steps</div></div>
            <div className="stat-tile"><div className="v">{money(state.spentToday)}</div><div className="k">spent</div></div>
            <div className="stat-tile"><div className="v">{state.readingLog.find((r) => r.date === todayIso())?.pages ?? 0}</div><div className="k">pages read</div></div>
            <div className="stat-tile"><div className="v">{habitsDone}/{state.habits.length}</div><div className="k">habits</div></div>
          </div>
          <p style={{ margin: '16px 0' }}>Write one line in your journal before bed — future you will thank you.</p>
          <button className="btn" onClick={() => { setClosing(false); toast('Day closed. Sleep well 🌙'); }}>Good night</button>
        </Modal>
      )}
    </div>
  );
}
