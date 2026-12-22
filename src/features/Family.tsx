import { useRef, useState } from 'react';
import { useDayline } from '../lib/store';
import { Bar, Card, Eyebrow, Modal } from '../components/ui';
import type { Plant } from '../lib/types';
import { clamp, daysUntil, fmtDateShort, todayIso, uid } from '../lib/time';

const WHEEL_COLORS = ['#e56ca0', '#f2b84b', '#43b581', '#4aa3df', '#9b6ce5', '#f28c5a', '#2ec4b6', '#e5484d'];

function ChoreWheel() {
  const { state, update, toast } = useDayline();
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [newChore, setNewChore] = useState('');
  const [newMember, setNewMember] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const n = state.chores.length;
  const seg = 360 / n;
  const cx = 170, cy = 170, r = 158;
  const polar = (deg: number, rad: number): [number, number] => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
  };

  const spin = () => {
    if (spinning) return;
    const idx = Math.floor(Math.random() * n);
    const member = state.members[Math.floor(Math.random() * state.members.length)];
    // Land segment idx centre under the top pointer, after 5 full turns.
    const target = 360 * 5 - (idx * seg + seg / 2);
    const base = Math.ceil(rotation / 360) * 360;
    setRotation(base + target);
    setSpinning(true);
    setResult(null);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setSpinning(false);
      const chore = state.chores[idx];
      setResult(`${chore} → ${member.name}!`);
      update((d) => { d.choreHistory.unshift({ id: uid(), chore, member: member.name, date: todayIso() }); });
      toast(`The wheel has spoken: ${chore} for ${member.name} 🎡`);
    }, 4300);
  };

  const tally = state.members.map((m) => ({
    ...m, count: state.choreHistory.filter((h) => h.member === m.name).length,
  }));

  return (
    <Card icon="🎡" iconColor="#e56ca0" title="Spin for chores"
      sub="Nobody wants the bathroom. Let the wheel decide."
      action={<button className="btn small ghost" onClick={() => setEditing(true)}>Edit</button>}>
      <div className="wheel-wrap">
        <div className="wheel-pointer" aria-hidden>▼</div>
        <svg className="wheel-svg" width="340" height="340" viewBox="0 0 340 340"
          style={{ transform: `rotate(${rotation}deg)`, maxWidth: '88vw', height: 'auto' }}
          role="img" aria-label={`Chore wheel with ${state.chores.join(', ')}`}>
          {state.chores.map((chore, i) => {
            const [x1, y1] = polar(i * seg, r);
            const [x2, y2] = polar((i + 1) * seg, r);
            const [tx, ty] = polar(i * seg + seg / 2, r * 0.66);
            return (
              <g key={chore + i}>
                <path d={`M${cx} ${cy} L${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2} Z`}
                  fill={WHEEL_COLORS[i % WHEEL_COLORS.length]} stroke="#fff" strokeWidth="3" />
                <text x={tx} y={ty} textAnchor="middle" fontSize="13.5" fontWeight="700" fill="#fff"
                  transform={`rotate(${i * seg + seg / 2} ${tx} ${ty})`}>{chore}</text>
              </g>
            );
          })}
          <circle cx={cx} cy={cy} r="34" fill="#fffdf7" stroke="#e4d5bd" strokeWidth="3" />
          <text x={cx} y={cy + 6} textAnchor="middle" fontSize="22">🎡</text>
        </svg>
        <button className="btn" onClick={spin} disabled={spinning} aria-label="Spin the chore wheel">
          {spinning ? 'Round and round it goes…' : 'Spin the wheel'}
        </button>
        {result && (
          <div className="chip" style={{ fontSize: 15, padding: '9px 20px', background: '#d8f5e3', color: '#1d6b45' }}>
            🎉 {result}
          </div>
        )}
        <div className="row wrap" style={{ justifyContent: 'center' }}>
          {tally.map((m) => (
            <span key={m.id} className="chip"><span className="dot" style={{ background: m.color }} />{m.name} · {m.count}</span>
          ))}
        </div>
        {state.choreHistory.slice(0, 4).map((h) => (
          <p key={h.id} className="small muted">{fmtDateShort(h.date)} — {h.chore} → {h.member}</p>
        ))}
      </div>
      {editing && (
        <Modal title="Chores & members" onClose={() => setEditing(false)}>
          <div className="field"><label>Chores</label>
            <div className="row wrap">
              {state.chores.map((c) => (
                <span key={c} className="chip">{c}
                  <button aria-label={`Remove ${c}`} onClick={() => update((d) => {
                    if (d.chores.length > 2) d.chores = d.chores.filter((x) => x !== c);
                  })}>✕</button>
                </span>
              ))}
            </div>
            <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => {
              e.preventDefault();
              if (!newChore.trim()) return;
              update((d) => { d.chores.push(newChore.trim()); });
              setNewChore('');
            }}>
              <input className="text-input" placeholder="New chore…" value={newChore} onChange={(e) => setNewChore(e.target.value)} />
              <button className="btn small" type="submit">Add</button>
            </form>
          </div>
          <div className="field"><label>Members</label>
            <div className="row wrap">
              {state.members.map((m) => (
                <span key={m.id} className="chip"><span className="dot" style={{ background: m.color }} />{m.name}</span>
              ))}
            </div>
            <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => {
              e.preventDefault();
              if (!newMember.trim()) return;
              update((d) => { d.members.push({ id: uid(), name: newMember.trim(), color: WHEEL_COLORS[d.members.length % 8] }); });
              setNewMember('');
            }}>
              <input className="text-input" placeholder="New member…" value={newMember} onChange={(e) => setNewMember(e.target.value)} />
              <button className="btn small" type="submit">Add</button>
            </form>
          </div>
          <button className="btn" onClick={() => setEditing(false)}>Done</button>
        </Modal>
      )}
    </Card>
  );
}

function PlantArt({ plant, thirsty }: { plant: Plant; thirsty: boolean }) {
  const leaf = thirsty ? '#a8a06a' : '#43b581';
  const droop = thirsty ? 'rotate(7 60 78)' : '';
  return (
    <svg viewBox="0 0 120 128" style={{ width: 104, display: 'block', margin: '0 auto' }} aria-hidden>
      <g transform={droop}>
        {plant.kind === 'cactus' ? (
          <g fill={thirsty ? '#8aa86a' : '#3d9970'}>
            <rect x="50" y="18" width="20" height="64" rx="10" />
            <rect x="30" y="38" width="13" height="30" rx="6.5" /><rect x="30" y="58" width="24" height="12" rx="6" />
            <rect x="78" y="30" width="13" height="34" rx="6.5" /><rect x="66" y="54" width="25" height="12" rx="6" />
          </g>
        ) : plant.kind === 'succulent' ? (
          <g fill={leaf}>
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <ellipse key={a} cx="60" cy="52" rx="9" ry="22" transform={`rotate(${a} 60 72)`} opacity="0.9" />
            ))}
            <circle cx="60" cy="68" r="10" fill={thirsty ? '#b8ac72' : '#57c78f'} />
          </g>
        ) : (
          <g fill={leaf}>
            <path d="M60 82 Q34 60 30 26 Q58 34 60 66 Q62 34 90 26 Q86 60 60 82" />
            <path d="M60 82 Q44 52 52 18 Q66 44 60 82" opacity="0.85" />
            <path d="M60 82 Q76 52 68 18 Q54 44 60 82" opacity="0.7" />
            {plant.kind === 'fern' && <path d="M60 82 Q20 74 12 44 Q44 50 60 82 M60 82 Q100 74 108 44 Q76 50 60 82" opacity="0.75" />}
          </g>
        )}
      </g>
      <path d="M36 84 h48 l-6 38 a6 6 0 0 1 -6 5 h-24 a6 6 0 0 1 -6 -5 z" fill="#c96f4a" />
      <rect x="32" y="78" width="56" height="12" rx="5" fill="#b25a38" />
      <circle cx="52" cy="104" r="2.6" fill="#2e2a3a" /><circle cx="68" cy="104" r="2.6" fill="#2e2a3a" />
      <path d={thirsty ? 'M54 114 Q60 110 66 114' : 'M54 112 Q60 117 66 112'} stroke="#2e2a3a" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Plants() {
  const { state, update, toast } = useDayline();
  const [watering, setWatering] = useState<string | null>(null);
  const info = state.plants.map((p) => {
    const since = -daysUntil(p.lastWatered);
    const left = p.intervalDays - since;
    return { plant: p, since, left, thirsty: left <= 0 };
  });
  const thirstyCount = info.filter((i) => i.thirsty).length;
  return (
    <Card icon="🪴" iconColor="#43b581" title="Water the plants"
      sub={thirstyCount ? `${thirstyCount} thirsty. Tap a pot to water it.` : 'All happy and hydrated 🌿'}>
      <div className="plant-row">
        {info.map(({ plant, left, thirsty }) => (
          <div key={plant.id} className={`card plant-card ${thirsty ? 'thirsty' : ''} ${watering === plant.id ? 'watering' : ''}`}
            role="button" tabIndex={0} aria-label={`Water ${plant.name}, ${thirsty ? 'thirsty now' : `water in ${left} days`}`}
            onClick={() => {
              update((d) => { d.plants.find((x) => x.id === plant.id)!.lastWatered = todayIso(); });
              setWatering(plant.id);
              setTimeout(() => setWatering(null), 750);
              toast(`${plant.name} says thanks 💦`);
            }}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.currentTarget as HTMLElement).click(); }}>
            {thirsty && <span className="thirsty-badge">THIRSTY</span>}
            <PlantArt plant={plant} thirsty={thirsty} />
            <strong>{plant.name}</strong>
            <p className="muted small">{plant.species} · every {plant.intervalDays} days</p>
            <p className="small" style={{ margin: '6px 0' }}>
              {thirsty ? '💧 Water me today!' : `Water in ${left} day${left === 1 ? '' : 's'}`}
            </p>
            <Bar value={clamp(left / plant.intervalDays, 0, 1)} color={thirsty ? '#e5484d' : '#43b581'} />
          </div>
        ))}
      </div>
    </Card>
  );
}

function Birthdays() {
  const { state, toast } = useDayline();
  const [lit, setLit] = useState<string | null>(null);
  return (
    <Card icon="🎂" iconColor="#f2b84b" title="Birthdays" sub="Hover to light the candles, tap for the countdown">
      <div className="grid grid-3">
        {[...state.birthdays].sort((a, b) => a.date.localeCompare(b.date)).map((b) => {
          const days = daysUntil(b.date);
          return (
            <div key={b.id} className={`cake-card ${lit === b.id ? 'lit' : ''}`} role="button" tabIndex={0}
              aria-label={`${b.name}'s birthday in ${days} days`}
              onClick={() => { setLit(b.id); toast(`${days} sleep${days === 1 ? '' : 's'} to ${b.name}'s birthday 🎂`); }}
              onKeyDown={(e) => { if (e.key === 'Enter') (e.currentTarget as HTMLElement).click(); }}>
              <svg viewBox="0 0 120 104" style={{ width: 104, display: 'block', margin: '0 auto' }} aria-hidden>
                <g className="flames" fill="#ffb84d">
                  <ellipse cx="42" cy="16" rx="4.5" ry="8" /><ellipse cx="60" cy="12" rx="4.5" ry="8" /><ellipse cx="78" cy="16" rx="4.5" ry="8" />
                </g>
                <g stroke="#e56ca0" strokeWidth="4"><line x1="42" y1="24" x2="42" y2="40" /><line x1="60" y1="20" x2="60" y2="40" /><line x1="78" y1="24" x2="78" y2="40" /></g>
                <rect x="26" y="40" width="68" height="26" rx="7" fill="#f6c9d8" />
                <path d="M26 47 q8 10 17 0 q8 10 17 0 q8 10 17 0 q8 10 17 0 v-7 h-68 z" fill="#fff" />
                <rect x="18" y="66" width="84" height="28" rx="7" fill="#e56ca0" />
                <ellipse cx="60" cy="99" rx="52" ry="5" fill="var(--track)" />
              </svg>
              <strong>{b.name}</strong>
              <p className="muted small">{days} days · {fmtDateShort(b.date)}</p>
              <p className="small">🎁 {b.gift}</p>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export default function Family() {
  return (
    <div>
      <Eyebrow>Family</Eyebrow>
      <h2 className="page-title">Home, <em>together</em></h2>
      <div className="grid grid-2">
        <ChoreWheel />
        <div className="grid" style={{ gap: 18, alignContent: 'start' }}>
          <Birthdays />
          <Plants />
        </div>
      </div>
    </div>
  );
}
