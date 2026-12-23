import { useRef, useState } from 'react';
import { useDincharya } from '../lib/store';
import { Bar, Card, Empty, Eyebrow, Modal } from '../components/ui';
import { assignmentCounts, daysUntilBirthday, fairnessPick, live, nextBirthdayDate, stamp, touch } from '../lib/domain';
import type { Birthday, Plant } from '../lib/types';
import { clamp, daysUntil, fmtDateShort, nowIso, uid } from '../lib/time';

const WHEEL_COLORS = ['#e56ca0', '#f2b84b', '#43b581', '#4aa3df', '#9b6ce5', '#f28c5a', '#2ec4b6', '#e5484d'];
const PLANT_KINDS: { value: Plant['kind']; label: string }[] = [
  { value: 'leafy', label: 'Leafy' }, { value: 'cactus', label: 'Cactus' },
  { value: 'fern', label: 'Fern' }, { value: 'succulent', label: 'Succulent' },
];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; // Feb 29 birthdays allowed

function ChoreWheel() {
  const { state, update, toast } = useDincharya();
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [newChore, setNewChore] = useState('');
  const [newMember, setNewMember] = useState('');
  const [editChore, setEditChore] = useState<{ id: string; name: string } | null>(null);
  const [editMember, setEditMember] = useState<{ id: string; name: string; color: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const chores = live(state.chores);
  const members = live(state.members);
  const n = chores.length;
  const seg = n ? 360 / n : 360;
  const cx = 170, cy = 170, r = 158;
  const polar = (deg: number, rad: number): [number, number] => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
  };

  // Fairness tally: assignments per member from (live) chore history.
  const counts = assignmentCounts(members, state.choreHistory);
  const tally = members.map((m, i) => ({ ...m, count: counts[i]?.count ?? 0 }));
  const minCount = tally.length ? Math.min(...tally.map((m) => m.count)) : 0;

  const spin = () => {
    if (spinning || n === 0 || members.length === 0) return;
    const idx = Math.floor(Math.random() * n);
    // Fairness-weighted: fewest past assignments wins, random tie-break.
    const member = fairnessPick(members, state.choreHistory);
    if (!member) return;
    // Land segment idx centre under the top pointer, after 5 full turns.
    const target = 360 * 5 - (idx * seg + seg / 2);
    const base = Math.ceil(rotation / 360) * 360;
    setRotation(base + target);
    setSpinning(true);
    setResult(null);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setSpinning(false);
      const chore = chores[idx]?.name ?? 'Chores';
      setResult(`${chore} → ${member.name}!`);
      update((d) => { d.choreHistory.unshift(stamp({ id: uid(), chore, member: member.name, date: d.date })); });
      toast(`The wheel has spoken: ${chore} for ${member.name} 🎡`);
    }, 4300);
  };

  const nameTaken = (list: { id: string; name: string }[], name: string, exceptId?: string) =>
    list.some((x) => x.id !== exceptId && x.name.trim().toLowerCase() === name.trim().toLowerCase());

  const saveChoreEdit = () => {
    if (!editChore) return;
    const name = editChore.name.trim();
    if (!name) { toast('Give the chore a name first'); return; }
    if (nameTaken(chores, name, editChore.id)) { toast(`"${name}" is already on the wheel`); return; }
    update((d) => {
      const x = d.chores.find((y) => y.id === editChore.id);
      if (!x) return;
      const old = x.name;
      x.name = name; touch(x);
      // History stores names, so carry the rename through it.
      for (const h of d.choreHistory) if (h.chore === old && !h.deletedAt) { h.chore = name; touch(h); }
    });
    setEditChore(null);
    toast(`Chore renamed to ${name} 🎡`);
  };

  const deleteChore = (id: string, name: string) => {
    if (chores.length <= 2) { toast('Keep at least two chores on the wheel'); return; }
    if (!window.confirm(`Delete the chore "${name}"? Past assignments stay in the history.`)) return;
    update((d) => {
      const x = d.chores.find((y) => y.id === id);
      if (x) { x.deletedAt = nowIso(); touch(x); }
    });
    if (editChore?.id === id) setEditChore(null);
    toast(`"${name}" removed from the wheel`);
  };

  const saveMemberEdit = () => {
    if (!editMember) return;
    const name = editMember.name.trim();
    if (!name) { toast('Give the member a name first'); return; }
    if (nameTaken(members, name, editMember.id)) { toast(`"${name}" is already a member`); return; }
    update((d) => {
      const x = d.members.find((y) => y.id === editMember.id);
      if (!x) return;
      const old = x.name;
      x.name = name; x.color = editMember.color; touch(x);
      // Fairness counts history by name, so carry the rename through it.
      for (const h of d.choreHistory) if (h.member === old && !h.deletedAt) { h.member = name; touch(h); }
    });
    setEditMember(null);
    toast(`Member updated: ${name}`);
  };

  const deleteMember = (id: string, name: string) => {
    if (members.length <= 1) { toast('Keep at least one member for the wheel'); return; }
    if (!window.confirm(`Delete member "${name}"? Their past assignments stay in the history.`)) return;
    update((d) => {
      const x = d.members.find((y) => y.id === id);
      if (x) { x.deletedAt = nowIso(); touch(x); }
    });
    if (editMember?.id === id) setEditMember(null);
    toast(`${name} removed from the wheel`);
  };

  return (
    <Card icon="🎡" iconColor="#e56ca0" title="Spin for chores"
      sub="Nobody wants the bathroom. Let the wheel decide — fairly."
      action={<button className="btn small ghost" onClick={() => setEditing(true)}>Edit</button>}>
      <div className="wheel-wrap">
        <div className="wheel-pointer" aria-hidden>▼</div>
        <svg className="wheel-svg" width="340" height="340" viewBox="0 0 340 340"
          style={{ transform: `rotate(${rotation}deg)`, maxWidth: '88vw', height: 'auto' }}
          role="img" aria-label={`Chore wheel with ${chores.map((c) => c.name).join(', ')}`}>
          {chores.map((choreObj, i) => { const chore = choreObj.name;
            const [x1, y1] = polar(i * seg, r);
            const [x2, y2] = polar((i + 1) * seg, r);
            const [tx, ty] = polar(i * seg + seg / 2, r * 0.66);
            return (
              <g key={choreObj.id}>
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
        <button className="btn" onClick={spin} disabled={spinning || n === 0 || members.length === 0} aria-label="Spin the chore wheel">
          {spinning ? 'Round and round it goes…' : 'Spin the wheel'}
        </button>
        {(n === 0 || members.length === 0) && (
          <p className="small muted">Add {n === 0 ? 'chores' : 'members'} with Edit above to spin.</p>
        )}
        {result && (
          <div className="chip" style={{ fontSize: 15, padding: '9px 20px', background: '#d8f5e3', color: '#1d6b45' }}>
            🎉 {result}
          </div>
        )}
        <p className="small muted" style={{ margin: 0 }}>
          Fairness tally — the next spin goes to whoever has the fewest assignments.
        </p>
        <div className="row wrap" style={{ justifyContent: 'center' }} aria-label="Fairness tally, assignments per member">
          {tally.map((m) => (
            <span key={m.id} className="chip"
              style={m.count === minCount && tally.length > 1 ? { background: '#d8f5e3', color: '#1d6b45' } : undefined}>
              <span className="dot" style={{ background: m.color }} />{m.name} · {m.count}
              {m.count === minCount && tally.length > 1 ? ' · next up' : ''}
            </span>
          ))}
        </div>
        {live(state.choreHistory).slice(0, 4).map((h) => (
          <p key={h.id} className="small muted">{fmtDateShort(h.date)} — {h.chore} → {h.member}</p>
        ))}
      </div>
      {editing && (
        <Modal title="Chores & members" onClose={() => setEditing(false)}>
          <div className="field"><label>Chores</label>
            <div className="grid" style={{ gap: 6 }}>
              {chores.map((c) => editChore?.id === c.id ? (
                <form key={c.id} className="row" onSubmit={(e) => { e.preventDefault(); saveChoreEdit(); }}>
                  <label className="small muted" htmlFor={`chore-edit-${c.id}`}>Chore name</label>
                  <input id={`chore-edit-${c.id}`} className="text-input" value={editChore.name}
                    onChange={(e) => setEditChore({ id: c.id, name: e.target.value })} />
                  <button className="btn small" type="submit">Save</button>
                  <button className="btn small ghost" type="button" onClick={() => setEditChore(null)}>Cancel</button>
                </form>
              ) : (
                <div key={c.id} className="row">
                  <span className="chip" style={{ flex: 1 }}>{c.name}</span>
                  <button className="btn small ghost" aria-label={`Edit chore ${c.name}`}
                    onClick={() => setEditChore({ id: c.id, name: c.name })}>✏️</button>
                  <button className="btn small ghost" aria-label={`Delete chore ${c.name}`}
                    onClick={() => deleteChore(c.id, c.name)}>🗑️</button>
                </div>
              ))}
            </div>
            <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => {
              e.preventDefault();
              const name = newChore.trim();
              if (!name) return;
              if (nameTaken(chores, name)) { toast(`"${name}" is already on the wheel`); return; }
              update((d) => { d.chores.push(stamp({ id: uid(), name })); });
              setNewChore('');
            }}>
              <label className="small muted" htmlFor="chore-new">New chore</label>
              <input id="chore-new" className="text-input" placeholder="New chore…" value={newChore} onChange={(e) => setNewChore(e.target.value)} />
              <button className="btn small" type="submit">Add</button>
            </form>
          </div>
          <div className="field"><label>Members</label>
            <div className="grid" style={{ gap: 6 }}>
              {members.map((m) => editMember?.id === m.id ? (
                <form key={m.id} className="grid" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); saveMemberEdit(); }}>
                  <div className="row">
                    <label className="small muted" htmlFor={`member-edit-${m.id}`}>Member name</label>
                    <input id={`member-edit-${m.id}`} className="text-input" value={editMember.name}
                      onChange={(e) => setEditMember({ ...editMember, name: e.target.value })} />
                  </div>
                  <div className="row wrap">
                    <span className="small muted" id={`member-color-${m.id}`}>Colour</span>
                    <div className="swatch-row" role="radiogroup" aria-labelledby={`member-color-${m.id}`}>
                      {WHEEL_COLORS.map((color) => (
                        <button key={color} type="button" role="radio" aria-checked={editMember.color === color}
                          aria-label={`Member colour ${color}`}
                          className={`swatch ${editMember.color === color ? 'active' : ''}`}
                          style={{ background: color }}
                          onClick={() => setEditMember({ ...editMember, color })} />
                      ))}
                    </div>
                    <span className="spacer" />
                    <button className="btn small" type="submit">Save</button>
                    <button className="btn small ghost" type="button" onClick={() => setEditMember(null)}>Cancel</button>
                  </div>
                </form>
              ) : (
                <div key={m.id} className="row">
                  <span className="chip" style={{ flex: 1 }}>
                    <span className="dot" style={{ background: m.color }} />{m.name}
                    <span className="muted">· {tally.find((t) => t.id === m.id)?.count ?? 0} assignments</span>
                  </span>
                  <button className="btn small ghost" aria-label={`Edit member ${m.name}`}
                    onClick={() => setEditMember({ id: m.id, name: m.name, color: m.color })}>✏️</button>
                  <button className="btn small ghost" aria-label={`Delete member ${m.name}`}
                    onClick={() => deleteMember(m.id, m.name)}>🗑️</button>
                </div>
              ))}
            </div>
            <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => {
              e.preventDefault();
              const name = newMember.trim();
              if (!name) return;
              if (nameTaken(members, name)) { toast(`"${name}" is already a member`); return; }
              update((d) => { d.members.push(stamp({ id: uid(), name, color: WHEEL_COLORS[live(d.members).length % 8] })); });
              setNewMember('');
            }}>
              <label className="small muted" htmlFor="member-new">New member</label>
              <input id="member-new" className="text-input" placeholder="New member…" value={newMember} onChange={(e) => setNewMember(e.target.value)} />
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

interface PlantForm { id: string | null; name: string; species: string; intervalDays: string; kind: Plant['kind'] }

function Plants() {
  const { state, update, toast } = useDincharya();
  const [watering, setWatering] = useState<string | null>(null);
  const [form, setForm] = useState<PlantForm | null>(null);
  const info = live(state.plants).map((p) => {
    const since = -daysUntil(p.lastWatered);
    const left = p.intervalDays - since;
    return { plant: p, since, left, thirsty: left <= 0 };
  });
  const thirstyCount = info.filter((i) => i.thirsty).length;

  const save = () => {
    if (!form) return;
    const name = form.name.trim();
    const interval = parseInt(form.intervalDays, 10);
    if (!name) { toast('Give your plant a name first'); return; }
    if (Number.isNaN(interval) || interval < 1 || interval > 365) {
      toast('Watering interval must be 1–365 days'); return;
    }
    update((d) => {
      if (form.id) {
        const x = d.plants.find((y) => y.id === form.id);
        if (x) {
          x.name = name; x.species = form.species.trim();
          x.intervalDays = interval; x.kind = form.kind; touch(x);
        }
      } else {
        d.plants.push(stamp({
          id: uid(), name, species: form.species.trim(), intervalDays: interval,
          lastWatered: d.date, kind: form.kind,
        }));
      }
    });
    toast(form.id ? `${name} updated 🪴` : `${name} joins the shelf 🪴`);
    setForm(null);
  };

  const deletePlant = (id: string, name: string) => {
    if (!window.confirm(`Delete plant "${name}"? This removes it from your shelf.`)) return;
    update((d) => {
      const x = d.plants.find((y) => y.id === id);
      if (x) { x.deletedAt = nowIso(); touch(x); }
    });
    setForm(null);
    toast(`${name} removed 🪴`);
  };

  return (
    <Card icon="🪴" iconColor="#43b581" title="Water the plants"
      sub={thirstyCount ? `${thirstyCount} thirsty. Tap a pot to water it.` : 'All happy and hydrated 🌿'}
      action={(
        <button className="btn small ghost"
          onClick={() => setForm({ id: null, name: '', species: '', intervalDays: '7', kind: 'leafy' })}>
          + Add plant
        </button>
      )}>
      {info.length === 0 && <Empty icon="🪴" text="No plants yet. Your shelf awaits its first pot." />}
      <div className="plant-row">
        {info.map(({ plant, left, thirsty }) => (
          <div key={plant.id} className={`card plant-card ${thirsty ? 'thirsty' : ''} ${watering === plant.id ? 'watering' : ''}`}
            role="button" tabIndex={0} aria-label={`Water ${plant.name}, ${thirsty ? 'thirsty now' : `water in ${left} days`}`}
            onClick={() => {
              update((d) => { const x = d.plants.find((y) => y.id === plant.id)!; x.lastWatered = d.date; touch(x); });
              setWatering(plant.id);
              setTimeout(() => setWatering(null), 750);
              toast(`${plant.name} says thanks 💦`);
            }}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return; // let inner buttons handle their own keys
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); (e.currentTarget as HTMLElement).click(); }
            }}>
            {thirsty && <span className="thirsty-badge">THIRSTY</span>}
            <PlantArt plant={plant} thirsty={thirsty} />
            <strong>{plant.name}</strong>
            <p className="muted small">
              {plant.species ? `${plant.species} · ` : ''}every {plant.intervalDays} day{plant.intervalDays === 1 ? '' : 's'}
            </p>
            <p className="small" style={{ margin: '6px 0' }}>
              {thirsty ? '💧 Water me today!' : `Water in ${left} day${left === 1 ? '' : 's'}`}
            </p>
            <Bar value={clamp(left / plant.intervalDays, 0, 1)} color={thirsty ? '#e5484d' : '#43b581'} />
            <div className="row" style={{ justifyContent: 'center', marginTop: 10 }}>
              <button className="btn small ghost" aria-label={`Edit plant ${plant.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setForm({
                    id: plant.id, name: plant.name, species: plant.species,
                    intervalDays: String(plant.intervalDays), kind: plant.kind,
                  });
                }}>✏️ Edit</button>
              <button className="btn small ghost" aria-label={`Delete plant ${plant.name}`}
                onClick={(e) => { e.stopPropagation(); deletePlant(plant.id, plant.name); }}>🗑️</button>
            </div>
          </div>
        ))}
      </div>
      {form && (
        <Modal title={form.id ? 'Edit plant' : 'Add a plant'} onClose={() => setForm(null)}>
          <form onSubmit={(e) => { e.preventDefault(); save(); }}>
            <div className="field">
              <label htmlFor="plant-name">Name</label>
              <input id="plant-name" className="text-input" placeholder="e.g. Fernie" value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="plant-species">Species</label>
              <input id="plant-species" className="text-input" placeholder="e.g. Monstera" value={form.species}
                onChange={(e) => setForm({ ...form, species: e.target.value })} />
            </div>
            <div className="settings-grid">
              <div className="field">
                <label htmlFor="plant-interval">Water every (days)</label>
                <input id="plant-interval" className="text-input" type="number" min="1" max="365"
                  value={form.intervalDays}
                  onChange={(e) => setForm({ ...form, intervalDays: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="plant-kind">Kind</label>
                <select id="plant-kind" className="text-input" value={form.kind}
                  onChange={(e) => setForm({ ...form, kind: e.target.value as Plant['kind'] })}>
                  {PLANT_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                </select>
              </div>
            </div>
            <div className="row wrap">
              <button className="btn" type="submit">{form.id ? 'Save plant' : 'Add plant'}</button>
              <button className="btn ghost" type="button" onClick={() => setForm(null)}>Cancel</button>
              {form.id && (
                <>
                  <span className="spacer" />
                  <button className="btn ghost" type="button" aria-label={`Delete plant ${form.name}`}
                    onClick={() => deletePlant(form.id!, form.name.trim() || 'this plant')}>🗑️ Delete</button>
                </>
              )}
            </div>
          </form>
        </Modal>
      )}
    </Card>
  );
}

interface BirthdayForm { id: string | null; name: string; month: string; day: string; birthYear: string; gift: string }

function Birthdays() {
  const { state, update, toast } = useDincharya();
  const [lit, setLit] = useState<string | null>(null);
  const [form, setForm] = useState<BirthdayForm | null>(null);

  const save = () => {
    if (!form) return;
    const name = form.name.trim();
    const month = parseInt(form.month, 10);
    const day = parseInt(form.day, 10);
    const birthYear = form.birthYear.trim() ? parseInt(form.birthYear, 10) : null;
    if (!name) { toast('Whose birthday is it? Add a name'); return; }
    if (Number.isNaN(month) || month < 1 || month > 12 ||
        Number.isNaN(day) || day < 1 || day > DAYS_IN_MONTH[month - 1]) {
      toast('That date does not exist — check the month and day'); return;
    }
    if (birthYear !== null &&
        (Number.isNaN(birthYear) || birthYear < 1900 || birthYear > new Date().getFullYear())) {
      toast('Birth year looks off — leave it blank if unsure'); return;
    }
    update((d) => {
      if (form.id) {
        const x = d.birthdays.find((y) => y.id === form.id);
        if (x) {
          x.name = name; x.month = month; x.day = day;
          x.birthYear = birthYear; x.gift = form.gift.trim(); touch(x);
        }
      } else {
        d.birthdays.push(stamp({ id: uid(), name, month, day, birthYear, gift: form.gift.trim() }));
      }
    });
    toast(form.id ? `${name}'s birthday updated 🎂` : `${name}'s birthday added 🎂`);
    setForm(null);
  };

  const deleteBirthday = (id: string, name: string) => {
    if (!window.confirm(`Delete ${name}'s birthday? You will stop getting the countdown.`)) return;
    update((d) => {
      const x = d.birthdays.find((y) => y.id === id);
      if (x) { x.deletedAt = nowIso(); touch(x); }
    });
    setForm(null);
    toast(`${name}'s birthday removed`);
  };

  const openEdit = (b: Birthday) => setForm({
    id: b.id, name: b.name, month: String(b.month), day: String(b.day),
    birthYear: b.birthYear ? String(b.birthYear) : '', gift: b.gift,
  });

  return (
    <Card icon="🎂" iconColor="#f2b84b" title="Birthdays" sub="Hover to light the candles, tap for the countdown"
      action={(
        <button className="btn small ghost"
          onClick={() => setForm({ id: null, name: '', month: '1', day: '1', birthYear: '', gift: '' })}>
          + Add birthday
        </button>
      )}>
      <div className="grid grid-3">
        {live(state.birthdays).length === 0 && <Empty icon="🎂" text="No birthdays tracked yet." />}
        {[...live(state.birthdays)].sort((a, b) => daysUntilBirthday(a) - daysUntilBirthday(b)).map((b) => {
          const days = daysUntilBirthday(b);
          const nextDate = nextBirthdayDate(b);
          const turning = b.birthYear ? Number(nextDate.slice(0, 4)) - b.birthYear : null;
          return (
            <div key={b.id} className={`cake-card ${lit === b.id ? 'lit' : ''}`} role="button" tabIndex={0}
              aria-label={`${b.name}'s birthday in ${days} days`}
              onClick={() => { setLit(b.id); toast(`${days} sleep${days === 1 ? '' : 's'} to ${b.name}'s birthday 🎂`); }}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); (e.currentTarget as HTMLElement).click(); }
              }}>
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
              <p className="muted small">
                {days === 0 ? 'Today! 🎉' : `${days} days`} · {fmtDateShort(nextDate)}
                {turning !== null && turning > 0 ? ` · turns ${turning}` : ''}
              </p>
              <p className="small">{b.gift ? `🎁 ${b.gift}` : '🎁 Gift idea TBD'}</p>
              <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}>
                <button className="btn small ghost" aria-label={`Edit ${b.name}'s birthday`}
                  onClick={(e) => { e.stopPropagation(); openEdit(b); }}>✏️ Edit</button>
                <button className="btn small ghost" aria-label={`Delete ${b.name}'s birthday`}
                  onClick={(e) => { e.stopPropagation(); deleteBirthday(b.id, b.name); }}>🗑️</button>
              </div>
            </div>
          );
        })}
      </div>
      {form && (
        <Modal title={form.id ? 'Edit birthday' : 'Add a birthday'} onClose={() => setForm(null)}>
          <form onSubmit={(e) => { e.preventDefault(); save(); }}>
            <div className="field">
              <label htmlFor="birthday-name">Name</label>
              <input id="birthday-name" className="text-input" placeholder="e.g. Ana" value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="settings-grid">
              <div className="field">
                <label htmlFor="birthday-month">Month</label>
                <select id="birthday-month" className="text-input" value={form.month}
                  onChange={(e) => setForm({ ...form, month: e.target.value })}>
                  {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="birthday-day">Day</label>
                <input id="birthday-day" className="text-input" type="number" min="1" max="31" value={form.day}
                  onChange={(e) => setForm({ ...form, day: e.target.value })} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="birthday-year">Birth year (optional)</label>
              <input id="birthday-year" className="text-input" type="number" min="1900"
                max={new Date().getFullYear()} placeholder="e.g. 1998" value={form.birthYear}
                onChange={(e) => setForm({ ...form, birthYear: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="birthday-gift">Gift idea</label>
              <input id="birthday-gift" className="text-input" placeholder="e.g. Ceramics class voucher" value={form.gift}
                onChange={(e) => setForm({ ...form, gift: e.target.value })} />
            </div>
            <div className="row wrap">
              <button className="btn" type="submit">{form.id ? 'Save birthday' : 'Add birthday'}</button>
              <button className="btn ghost" type="button" onClick={() => setForm(null)}>Cancel</button>
              {form.id && (
                <>
                  <span className="spacer" />
                  <button className="btn ghost" type="button" aria-label={`Delete ${form.name}'s birthday`}
                    onClick={() => deleteBirthday(form.id!, form.name.trim() || 'this person')}>🗑️ Delete</button>
                </>
              )}
            </div>
          </form>
        </Modal>
      )}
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
