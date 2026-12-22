import { useMemo, useState } from 'react';
import { useDayline } from '../lib/store';
import { Card, Eyebrow } from '../components/ui';
import { addDays, fmtDate, fmtDateShort, iso, seeded, todayIso, uid } from '../lib/time';

const MOODS = [
  { value: 1, face: '😖', label: 'Rough', color: '#5b6abf' },
  { value: 2, face: '😐', label: 'Meh', color: '#7db3ec' },
  { value: 3, face: '🙂', label: 'Okay', color: '#a8d8a8' },
  { value: 4, face: '😊', label: 'Good', color: '#f2c14e' },
  { value: 5, face: '🤩', label: 'Great', color: '#f28c5a' },
] as const;

const FLOWERS = ['🌸', '🌼', '🌷', '🌻', '🪻'];

function YearInPixels({ selected, onSelect }: { selected: string; onSelect: (d: string) => void }) {
  const { state } = useDayline();
  const byDate = new Map(state.journal.map((j) => [j.date, j]));
  const year = new Date().getFullYear();
  const jan1 = new Date(year, 0, 1);
  const start = addDays(jan1, -((jan1.getDay() + 6) % 7));
  const cells = Array.from({ length: 53 * 7 }, (_, i) => addDays(start, i))
    .filter((d) => d.getFullYear() === year || d < jan1);
  const counts = MOODS.map((m) => state.journal.filter((j) => j.mood === m.value).length);

  return (
    <Card icon="🎨" iconColor="#e56ca0" title="Year in pixels" sub="One cell per day, coloured by mood — click a day to open it">
      <div className="pixels" role="grid" aria-label="Year in pixels mood grid">
        {cells.map((d) => {
          const di = iso(d);
          const entry = byDate.get(di);
          const future = d > new Date();
          return (
            <button key={di}
              className={`pixel ${entry ? `mood-${entry.mood}` : ''} ${di === todayIso() ? 'today' : ''} ${di === selected ? 'selected' : ''}`}
              style={future || d.getFullYear() !== year ? { opacity: 0.22 } : undefined}
              title={`${fmtDateShort(di)}${entry ? ` · ${MOODS[entry.mood - 1].label}` : ''}`}
              aria-label={`${fmtDate(di)}${entry ? `, mood ${MOODS[entry.mood - 1].label}` : ''}`}
              onClick={() => { if (!future) onSelect(di); }} />
          );
        })}
      </div>
      <div className="row wrap">
        {MOODS.map((m, i) => (
          <span key={m.value} className="chip">
            <span className="dot" style={{ background: m.color, borderRadius: 3 }} />
            {m.label} · {counts[i]}
          </span>
        ))}
      </div>
    </Card>
  );
}

function FocusGarden() {
  const { state, update, toast } = useDayline();
  const days = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i - 6));
  const perDay = days.map((d) => state.focusSessions.filter((s) => s.date === iso(d)));
  const total = state.focusSessions.length;
  return (
    <Card icon="🌷" iconColor="#43b581" title="Focus garden"
      sub="Every finished focus session grows a flower"
      action={
        <button className="btn small" onClick={() => {
          update((d) => { d.focusSessions.push({ id: uid(), date: todayIso(), minutes: 25, flower: Math.floor(Math.random() * 5) }); });
          toast('A new flower! 🌸');
        }}>Plant a seed 🌱</button>
      }>
      <div className="garden">
        <svg viewBox="0 0 560 220" style={{ width: '100%', display: 'block' }} role="img"
          aria-label={`Focus garden with ${total} flowers`}>
          <defs>
            <linearGradient id="garden-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#bfe6f7" /><stop offset="100%" stopColor="#eaf7fd" />
            </linearGradient>
          </defs>
          <rect width="560" height="220" fill="url(#garden-sky)" />
          <circle cx="500" cy="38" r="22" fill="#ffd93d" />
          <ellipse cx="110" cy="42" rx="52" ry="14" fill="#fff" opacity="0.9" />
          <path d="M0 158 Q140 132 280 152 T560 146 V220 H0 Z" fill="#7cbf7e" />
          <path d="M0 188 Q180 166 360 184 T560 180 V220 H0 Z" fill="#57a05e" />
          {perDay.map((sessions, di) => {
            const x = 48 + di * 78;
            return (
              <g key={di}>
                {sessions.slice(0, 6).map((s, i) => {
                  const fx = x + (seeded(di * 10 + i) - 0.5) * 44;
                  const fy = 196 - i * 4 - seeded(i * 7 + di) * 12;
                  return (
                    <g key={s.id} className={di === 6 && i === sessions.length - 1 ? 'flower-pop' : ''}>
                      <line x1={fx} y1={fy + 16} x2={fx} y2={fy + 2} stroke="#2f7a45" strokeWidth="2.4" />
                      <text x={fx} y={fy} textAnchor="middle" fontSize="19">{FLOWERS[s.flower % FLOWERS.length]}</text>
                    </g>
                  );
                })}
                <text x={x} y="214" textAnchor="middle" fontSize="11" fontWeight="700" fill="#eaffea">
                  {days[di].toLocaleDateString(undefined, { weekday: 'short' })}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="muted small" style={{ marginTop: 10 }}>
        {total} flowers grown · finish a focus session on Today to plant another.
      </p>
    </Card>
  );
}

export default function Journal() {
  const { state, update, toast } = useDayline();
  const [selected, setSelected] = useState(todayIso());
  const [query, setQuery] = useState('');
  const entry = state.journal.find((j) => j.date === selected);

  const setEntry = (fn: (e: { mood: 1 | 2 | 3 | 4 | 5; text: string; gratitude: string }) => void) => {
    update((d) => {
      let e = d.journal.find((j) => j.date === selected);
      if (!e) {
        e = { date: selected, mood: 3, text: '', gratitude: '' };
        d.journal.push(e);
      }
      fn(e);
    });
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...state.journal]
      .filter((j) => j.text || j.gratitude)
      .filter((j) => !q || j.text.toLowerCase().includes(q) || j.gratitude.toLowerCase().includes(q))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8);
  }, [state.journal, query]);

  return (
    <div>
      <Eyebrow>Journal</Eyebrow>
      <h2 className="page-title">A year in <em>colour</em></h2>
      <YearInPixels selected={selected} onSelect={setSelected} />

      <div className="grid grid-2" style={{ marginTop: 18 }}>
        <Card icon="✍️" iconColor="#f2b84b"
          title={selected === todayIso() ? "Today's entry" : fmtDate(selected)}
          sub="Mood, gratitude, and one honest paragraph">
          <div className="field"><label>How was it?</label>
            <div className="mood-picker" role="radiogroup" aria-label="Mood">
              {MOODS.map((m) => (
                <button key={m.value} role="radio" aria-checked={entry?.mood === m.value}
                  aria-label={m.label} title={m.label}
                  className={entry?.mood === m.value ? 'active' : ''}
                  style={{ background: entry?.mood === m.value ? m.color : undefined }}
                  onClick={() => setEntry((e) => { e.mood = m.value; })}>
                  {m.face}
                </button>
              ))}
            </div>
          </div>
          <div className="field"><label>Gratitude</label>
            <input className="text-input" placeholder="One thing you're grateful for…"
              value={entry?.gratitude ?? ''}
              onChange={(e) => setEntry((en) => { en.gratitude = e.target.value; })} />
          </div>
          <div className="field"><label>Reflection</label>
            <textarea className="text-input" rows={5} placeholder="Dear diary…"
              value={entry?.text ?? ''}
              onChange={(e) => setEntry((en) => { en.text = e.target.value; })} />
          </div>
          <button className="btn" onClick={() => toast('Entry saved ✍️')}>Save entry</button>
        </Card>

        <div className="grid" style={{ gap: 18, alignContent: 'start' }}>
          <FocusGarden />
          <Card icon="🔎" iconColor="#4aa3df" title="Past entries" sub="Search your reflections">
            <input className="text-input" placeholder="Search entries…" value={query}
              onChange={(e) => setQuery(e.target.value)} aria-label="Search journal entries" />
            <div style={{ marginTop: 12 }}>
              {results.length === 0 && <p className="muted small">No entries match.</p>}
              {results.map((j) => (
                <button key={j.date} className="check-row" style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left', font: 'inherit', color: 'inherit' }}
                  onClick={() => setSelected(j.date)}>
                  <span className="dot" style={{ background: MOODS[j.mood - 1].color, width: 12, height: 12, borderRadius: 4 }} />
                  <span className="check-text">
                    <strong>{fmtDateShort(j.date)}</strong>
                    <span className="muted"> · {j.text || j.gratitude}</span>
                  </span>
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
