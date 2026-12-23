import { useEffect, useRef, useState } from 'react';
import { useDincharya } from '../lib/store';
import { Bar, Card, CheckRow, Empty, Eyebrow, Modal, Ring } from '../components/ui';
import { addWater, defaultTimer, habitDoneOn, live, logPages, snapBlockEnd, snapBlockStart, spentOn, timerRemainingSec, todayHealth, touch } from '../lib/domain';
import { stamp } from '../lib/domain';
import type { Block, SkyMode } from '../lib/types';
import {
  clamp, daysUntil, fmtDateShort, fmtDuration, fmtTime, greetingForHour, money,
  parseTime, skyPhaseForHour, uid, type SkyPhase,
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

function Timeline({ nowMins, onEdit, onAdd }: { nowMins: number; onEdit: (b: Block) => void; onAdd: () => void }) {
  const { state, update } = useDincharya();
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; startX: number; origStart: number; moved: boolean } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const blocks = live(state.blocks).filter((b) => b.date === state.date).sort((a, b) => a.start - b.start);
  const planned = blocks.reduce((a, b) => a + (b.end - b.start), 0);
  const current = blocks.find((b) => nowMins >= b.start && nowMins < b.end);
  const doneMins = blocks.reduce((a, b) => a + clamp(Math.min(b.end, nowMins) - b.start, 0, b.end - b.start), 0);
  const freeMins = (AXIS_END - AXIS_START) - planned;

  const moveBlock = (id: string, newStart: number) => {
    const block = blocks.find((b) => b.id === id);
    if (!block) return;
    const dur = block.end - block.start;
    const snapped = snapBlockStart(blocks, id, newStart, AXIS_START, AXIS_END);
    if (snapped === null) return;
    update((d) => {
      const b = d.blocks.find((x) => x.id === id)!;
      b.start = snapped; b.end = snapped + dur; touch(b);
    });
  };

  const resizeBlock = (id: string, newEnd: number) => {
    const snapped = snapBlockEnd(blocks, id, newEnd, AXIS_END);
    if (snapped === null) return;
    update((d) => { const b = d.blocks.find((x) => x.id === id)!; b.end = snapped; touch(b); });
  };
  const resizeDrag = useRef<{ id: string; startX: number; origEnd: number } | null>(null);

  return (
    <Card icon="🗓️" iconColor="#6c6ce5" title="Your day"
      sub={`${blocks.length} blocks · ${fmtDuration(planned)} planned${current ? ` · now: ${current.title}` : ''}`}
      action={<span className="row"><span className="chip">Drag to move · edge to resize · tap to open</span>
        <button className="btn small" onClick={onAdd}>+ Block</button></span>}>
      {blocks.length === 0 && <Empty icon="🌤️" text="Your day is a blank sky — blocks you plan will land here." />}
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
              aria-label={`${b.title}, ${fmtTime(b.start)} to ${fmtTime(b.end)}. Arrow keys move, Shift plus arrows resize, Enter edits.`}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft' && e.shiftKey) { e.preventDefault(); resizeBlock(b.id, b.end - 15); }
                else if (e.key === 'ArrowRight' && e.shiftKey) { e.preventDefault(); resizeBlock(b.id, b.end + 15); }
                else if (e.key === 'ArrowLeft') { e.preventDefault(); moveBlock(b.id, b.start - 15); }
                else if (e.key === 'ArrowRight') { e.preventDefault(); moveBlock(b.id, b.start + 15); }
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
              <span className="tl-resize" aria-hidden
                onPointerDown={(e) => {
                  e.stopPropagation();
                  (e.target as HTMLElement).setPointerCapture(e.pointerId);
                  resizeDrag.current = { id: b.id, startX: e.clientX, origEnd: b.end };
                }}
                onPointerMove={(e) => {
                  const d = resizeDrag.current;
                  if (!d || d.id !== b.id || !ref.current) return;
                  const minsPerPx = (AXIS_END - AXIS_START) / ref.current.offsetWidth;
                  resizeBlock(b.id, d.origEnd + (e.clientX - d.startX) * minsPerPx);
                }}
                onPointerUp={(e) => { e.stopPropagation(); resizeDrag.current = null; }} />
            </div>
          ))}
        </div>
      </div>
      <div className="load-bars" role="img" aria-label={`Hourly load: ${blocks.length} blocks, ${fmtDuration(planned)} planned`}>
        {Array.from({ length: 24 }, (_, h) => {
          const load = blocks.reduce((a, b) => a + clamp(Math.min(b.end, (h + 1) * 60) - Math.max(b.start, h * 60), 0, 60), 0);
          return <div key={h} className={`lb ${load ? 'filled' : ''} ${h === Math.floor(nowMins / 60) ? 'current' : ''}`}
            style={{ height: `${Math.max(8, (load / 60) * 100)}%` }} title={`${pad2(h)}:00 · ${load}m`} />;
        })}
      </div>
      <div className="row wrap" style={{ marginTop: 14 }}>
        <span className="chip">🌤️ Free time · {fmtDuration(Math.max(0, freeMins))}</span>
        <span className="chip">✅ Done so far · {fmtDuration(doneMins)}</span>
        <span className="chip">🧱 Longest block · {fmtDuration(blocks.length ? Math.max(...blocks.map((b) => b.end - b.start)) : 0)}</span>
      </div>
    </Card>
  );
}
const pad2 = (n: number) => String(n).padStart(2, '0');

function BlockEditor({ block, onClose }: { block: Block; onClose: () => void }) {
  const { state, update, toast } = useDincharya();
  const live = state.blocks.find((b) => b.id === block.id) ?? block;
  const colors = ['#6c6ce5', '#43b581', '#e56ca0', '#f2b84b', '#4aa3df', '#f28c5a', '#9b6ce5', '#e5484d'];
  const set = (fn: (b: Block) => void) => update((d) => { const b = d.blocks.find((x) => x.id === block.id); if (b) { fn(b); touch(b); } });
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
      <div className="field"><label>Subtasks</label>
        {live.subtasks.filter((s) => !s.deletedAt).map((s) => (
          <div key={s.id} className="row">
            <span style={{ flex: 1 }}>
              <CheckRow done={s.done} onToggle={() => set((b) => {
                const t = b.subtasks.find((x) => x.id === s.id); if (t) { t.done = !t.done; touch(t); }
              })}>{s.text}</CheckRow>
            </span>
            <button className="icon-btn" aria-label={`Delete subtask ${s.text}`}
              onClick={() => set((b) => { const t = b.subtasks.find((x) => x.id === s.id); if (t) { t.deletedAt = new Date().toISOString(); touch(t); } })}>✕</button>
          </div>
        ))}
        <SubtaskAdder onAdd={(text) => set((b) => { b.subtasks.push(stamp({ id: uid(), text, done: false })); })} />
      </div>
      <div className="row" style={{ marginTop: 16 }}>
        <button className="btn ghost" onClick={() => {
          update((d) => { const b = d.blocks.find((x) => x.id === block.id); if (b) { b.deletedAt = new Date().toISOString(); touch(b); } });
          toast('Block removed'); onClose();
        }}>Delete</button>
        <span className="spacer" />
        <button className="btn" onClick={onClose}>Done</button>
      </div>
    </Modal>
  );
}

function SubtaskAdder({ onAdd }: { onAdd: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <form className="row" style={{ marginTop: 6 }} onSubmit={(e) => {
      e.preventDefault(); if (!text.trim()) return; onAdd(text.trim()); setText('');
    }}>
      <label className="sr-only" htmlFor="subtask-input">New subtask</label>
      <input id="subtask-input" className="text-input" placeholder="Add a subtask…" value={text}
        onChange={(e) => setText(e.target.value)} />
      <button className="btn small ghost" type="submit">Add</button>
    </form>
  );
}

function AddBlockModal({ onClose, onCreated }: { onClose: () => void; onCreated: (b: Block) => void }) {
  const { state, update, toast } = useDincharya();
  const [title, setTitle] = useState('');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [color, setColor] = useState('#6c6ce5');
  const [mode, setMode] = useState<'normal' | 'focus'>('normal');
  const colors = ['#6c6ce5', '#43b581', '#e56ca0', '#f2b84b', '#4aa3df', '#f28c5a', '#9b6ce5', '#e5484d'];
  return (
    <Modal title="Add a block" onClose={onClose}>
      <form onSubmit={(e) => {
        e.preventDefault();
        const s = parseTime(start); const en = Math.max(s + 15, parseTime(end));
        const clash = live(state.blocks).some((b) => b.date === state.date && s < b.end && en > b.start);
        if (clash) { toast('That overlaps an existing block — pick another time'); return; }
        const block = stamp({ id: uid(), date: state.date, title: title.trim() || 'New block', start: s, end: en, color, mode, subtasks: [] });
        update((d) => { d.blocks.push(block); });
        toast('Block added 🗓️'); onCreated(block);
      }}>
        <div className="field"><label htmlFor="ab-title">Title</label>
          <input id="ab-title" className="text-input" autoFocus value={title} placeholder="e.g. Deep work"
            onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="row">
          <div className="field" style={{ flex: 1 }}><label htmlFor="ab-start">Start</label>
            <input id="ab-start" type="time" step={900} className="text-input" value={start} onChange={(e) => setStart(e.target.value)} /></div>
          <div className="field" style={{ flex: 1 }}><label htmlFor="ab-end">End</label>
            <input id="ab-end" type="time" step={900} className="text-input" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
        </div>
        <div className="field"><label>Colour</label>
          <div className="swatch-row">{colors.map((c) => (
            <button type="button" key={c} className={`swatch ${color === c ? 'active' : ''}`} style={{ background: c }}
              aria-label={`Colour ${c}`} onClick={() => setColor(c)} />
          ))}</div></div>
        <div className="field"><label>Mode</label>
          <div className="row">{(['normal', 'focus'] as const).map((m) => (
            <button type="button" key={m} className={`cat-chip ${mode === m ? 'active' : ''}`}
              onClick={() => setMode(m)}>{m === 'focus' ? '🎯 Focus' : 'Normal'}</button>
          ))}</div></div>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn" type="submit">Add block</button>
          <button className="btn ghost" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

function FocusTimer() {
  const { state, update } = useDincharya();
  const timer = state.focusTimer ?? defaultTimer();
  const [, setTick] = useState(0);
  const running = timer.endsAt !== null;
  const left = timerRemainingSec(timer, Date.now());
  const todaySessions = state.focusSessions.filter((s) => s.date === state.date && !s.deletedAt).length;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setTick((x) => x + 1), 500);
    return () => clearInterval(t);
  }, [running]);

  const setTimer = (fn: (t: typeof timer) => typeof timer) =>
    update((d) => { d.focusTimer = fn(d.focusTimer ?? defaultTimer()); });

  return (
    <Card icon="🎯" iconColor="#6c6ce5" title="Focus timer" sub={`${todaySessions} session${todaySessions === 1 ? '' : 's'} today · each grows a flower`}>
      <div className="timer-face" role="timer" aria-label={`${Math.floor(left / 60)} minutes ${left % 60} seconds remaining`}>
        {pad2(Math.floor(left / 60))}:{pad2(left % 60)}
      </div>
      <div className="row" style={{ justifyContent: 'center', margin: '10px 0 14px' }}>
        {[5, 15, 25, 50].map((m) => (
          <button key={m} className={`cat-chip ${timer.presetMinutes === m ? 'active' : ''}`}
            aria-pressed={timer.presetMinutes === m}
            onClick={() => setTimer(() => ({ presetMinutes: m, endsAt: null, remainingSec: m * 60 }))}>{m}m</button>
        ))}
      </div>
      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="btn" onClick={() => {
          if (running) setTimer((t) => ({ ...t, endsAt: null, remainingSec: timerRemainingSec(t, Date.now()) }));
          else {
            try {
              if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission();
            } catch { /* best-effort */ }
            setTimer((t) => ({ ...t, endsAt: Date.now() + timerRemainingSec(t, Date.now()) * 1000 }));
          }
        }}>{running ? '⏸ Pause' : '▶ Start'}</button>
        <button className="btn ghost" onClick={() => setTimer((t) => ({ presetMinutes: t.presetMinutes, endsAt: null, remainingSec: t.presetMinutes * 60 }))}>Reset</button>
      </div>
      <p className="muted small" style={{ textAlign: 'center', marginTop: 10 }}>
        Keeps running across tabs and reloads.
      </p>
    </Card>
  );
}

export default function Today() {
  const { state, update, toast, celebrate, now } = useDincharya();
  const [editing, setEditing] = useState<Block | null>(null);
  const [closing, setClosing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newTask, setNewTask] = useState('');
  const [noteDraft, setNoteDraft] = useState('');

  const hour = now.getHours();
  const phase: SkyPhase = state.theme === 'dark' && state.skyMode === 'auto'
    ? 'night'
    : state.skyMode === 'auto' ? skyPhaseForHour(hour) : state.skyMode;
  const nowMins = hour * 60 + now.getMinutes();
  const blocks = live(state.blocks).filter((b) => b.date === state.date).sort((a, b) => a.start - b.start);
  const tomorrowBlocks = live(state.blocks).filter((b) => b.date > state.date).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  const remaining = blocks.filter((b) => b.end > nowMins).length;
  const habitsDone = live(state.habits).filter((h) => habitDoneOn(state, h.id, state.date)).length;
  const health = todayHealth(state);
  const glasses = Math.round(health.waterMl / 250);
  const goalGlasses = Math.round(state.waterGoalMl / 250);
  const book = live(state.books).find((b) => b.status === 'reading' && !b.archived);
  const nextTrip = live(state.trips).filter((t) => daysUntil(t.startDate) >= 0).sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  const tasks = live(state.tasks).filter((t) => t.date === state.date);
  const tasksDone = tasks.filter((t) => t.done).length;
  const spent = spentOn(state, state.date);
  const dayNote = state.dayNotes.find((n) => n.date === state.date && !n.deletedAt);
  const notesToday = live(state.notesLog).filter((n) => n.date === state.date);
  const upcoming = blocks.filter((b) => b.end > nowMins).slice(0, 3);
  const dateLabel = now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase();

  const doLogPages = () => {
    if (!book) return;
    update((d) => { logPages(d, book.id, 10); });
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
          <span className="live-badge"><span className="live-dot" /> LIVE · {dateLabel} · {fmtTime(nowMins)}</span>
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
            <div className="hero-stat"><div className="v">{state.focusSessions.filter((s) => s.date === state.date && !s.deletedAt).length}</div><div className="k">Focus</div></div>
            <div className="hero-stat"><div className="v">{habitsDone}/{state.habits.length}</div><div className="k">Habits</div></div>
            <button className="btn" style={{ alignSelf: 'center' }} onClick={() => setClosing(true)}>Close the day 🌙</button>
          </div>
        </div>
        <DayDial blocks={blocks} nowMins={nowMins} />
      </div>

      <div className="grid grid-5" style={{ marginTop: 18 }}>
        {state.modules.includes('water') && (
        <div className="stat-card tint-blue">
          <span className="icon-chip" style={{ background: '#2e7fd9' }}>💧</span>
          <button className="icon-btn stat-action" aria-label="Add a glass of water"
            onClick={() => { update((d) => { addWater(d, 250); }); toast('Ticked! One glass down 💧'); }}>+</button>
          <div className="big-num">{glasses} / {goalGlasses}</div>
          <div className="caption">glasses of water</div>
          <Bar value={health.waterMl / state.waterGoalMl} color="#2e7fd9" />
        </div>
        )}
        {state.modules.includes('steps') && (
        <div className="stat-card tint-green">
          <span className="icon-chip" style={{ background: '#43b581' }}>👣</span>
          <div className="big-num">{health.steps.toLocaleString()}</div>
          <div className="caption">{Math.max(0, state.stepsGoal - health.steps).toLocaleString()} to your {state.stepsGoal.toLocaleString()} goal</div>
          <Bar value={health.steps / state.stepsGoal} color="#43b581" />
        </div>
        )}
        {state.modules.includes('reading') && (
        <div className="stat-card tint-purple">
          <span className="icon-chip" style={{ background: '#9b6ce5' }}>📖</span>
          <button className="btn small stat-action" onClick={doLogPages}>+10 pages</button>
          <div className="big-num">{book ? Math.round((book.pagesRead / book.pages) * 100) : 0}%</div>
          <div className="caption">{book ? `${book.title} · p.${book.pagesRead}/${book.pages}` : 'No book yet — add one in Library'}</div>
          <Bar value={book ? book.pagesRead / book.pages : 0} color="#9b6ce5" />
        </div>
        )}
        {state.modules.includes('budget') && (
        <div className="stat-card tint-amber">
          <span className="icon-chip" style={{ background: '#e5a13c' }}>👛</span>
          <div className="big-num">{money(state.dailyBudget - spent, state.currency)}</div>
          <div className="caption">of {money(state.dailyBudget, state.currency)} left today</div>
          <Bar value={state.dailyBudget ? 1 - spent / state.dailyBudget : 0} color="#e5a13c" />
        </div>
        )}
        <div className="stat-card tint-rose">
          <span className="icon-chip" style={{ background: '#e56ca0' }}>✈️</span>
          <div className="big-num">{nextTrip ? `${daysUntil(nextTrip.startDate)}d` : '—'}</div>
          <div className="caption">{nextTrip ? `to ${nextTrip.destination} · ${fmtDateShort(nextTrip.startDate)}` : 'No trip planned yet'}</div>
          <Bar value={0.72} color="#e56ca0" />
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        <Timeline nowMins={nowMins} onEdit={setEditing} onAdd={() => setAdding(true)} />
      </div>

      <div className="grid grid-3" style={{ marginTop: 18 }}>
        <Card icon="✔️" iconColor="#43b581" title="Today's list"
          action={<Ring value={tasks.length ? tasksDone / tasks.length : 0} size={54} stroke={6} />}>
          {tasks.length === 0 && <Empty icon="🌤️" text="Nothing on today's list yet. Add one small thing." />}
          {tasks.map((t) => (
            <CheckRow key={t.id} done={t.done}
              onToggle={() => update((d) => { const x = d.tasks.find((y) => y.id === t.id)!; x.done = !x.done; touch(x); })}>
              {t.text}
            </CheckRow>
          ))}
          <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => {
            e.preventDefault();
            if (!newTask.trim()) return;
            update((d) => { d.tasks.push(stamp({ id: uid(), date: d.date, text: newTask.trim(), done: false })); });
            setNewTask('');
          }}>
            <input className="text-input" aria-label="New task" placeholder="Add a task…" value={newTask} onChange={(e) => setNewTask(e.target.value)} />
            <button className="btn small" type="submit">Add</button>
          </form>
        </Card>

        <FocusTimer />

        <div className="grid" style={{ gap: 18, alignContent: 'start' }}>
          <Card icon="📝" iconColor="#f2b84b" title="Day notes">
            <textarea className="text-input" aria-label="Day note" rows={3} value={dayNote?.text ?? ''} placeholder="A note for today…"
              onChange={(e) => update((d) => {
                const n = d.dayNotes.find((x) => x.date === d.date);
                if (n) { n.text = e.target.value; touch(n); }
                else d.dayNotes.push(stamp({ id: uid(), date: d.date, text: e.target.value }));
              })} />
            <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => {
              e.preventDefault();
              if (!noteDraft.trim()) return;
              update((d) => { d.notesLog.unshift(stamp({ id: uid(), date: d.date, time: fmtTime(nowMins), text: noteDraft.trim() })); });
              setNoteDraft('');
            }}>
              <input className="text-input" aria-label="Quick note" placeholder="Quick note…" value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} />
              <button className="btn small ghost" type="submit">Log</button>
            </form>
            {notesToday.slice(0, 3).map((n) => (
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
              {tomorrowBlocks.length
                ? `Tomorrow: ${tomorrowBlocks.slice(0, 3).map((b) => b.title).join(' · ')}`
                : 'Tomorrow is a blank sky so far.'}
            </p>
          </Card>
        </div>
      </div>

      {adding && <AddBlockModal onClose={() => setAdding(false)} onCreated={() => setAdding(false)} />}
      {editing && <BlockEditor block={editing} onClose={() => setEditing(null)} />}
      {closing && (
        <Modal title="Close the day 🌙" onClose={() => setClosing(false)}>
          <p className="muted" style={{ marginBottom: 14 }}>Here's how today went, {state.name}.</p>
          <div className="stat-tiles" style={{ marginTop: 0 }}>
            <div className="stat-tile"><div className="v">{tasksDone}/{tasks.length}</div><div className="k">tasks done</div></div>
            <div className="stat-tile"><div className="v">{glasses}/{goalGlasses}</div><div className="k">glasses</div></div>
            <div className="stat-tile"><div className="v">{health.steps.toLocaleString()}</div><div className="k">steps</div></div>
            <div className="stat-tile"><div className="v">{money(spent, state.currency)}</div><div className="k">spent</div></div>
            <div className="stat-tile"><div className="v">{state.readingLog.find((r) => r.date === state.date)?.pages ?? 0}</div><div className="k">pages read</div></div>
            <div className="stat-tile"><div className="v">{habitsDone}/{state.habits.length}</div><div className="k">habits</div></div>
          </div>
          <p style={{ margin: '16px 0' }}>Write one line in your journal before bed — future you will thank you.</p>
          <button className="btn" onClick={() => { setClosing(false); celebrate(); toast('Day closed. Sleep well 🌙'); }}>Good night</button>
        </Modal>
      )}
    </div>
  );
}
