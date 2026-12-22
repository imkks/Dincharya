import { useState } from 'react';
import { useDayline } from '../lib/store';
import { Bar, Card, Eyebrow, Modal } from '../components/ui';
import type { Jar } from '../lib/types';
import { clamp, fmtDateShort, money, seeded, todayIso, uid } from '../lib/time';

function JarVisual({ jar, dropKey }: { jar: Jar; dropKey: number }) {
  const frac = clamp(jar.saved / jar.target, 0, 1);
  const coinCount = Math.round(frac * 42);
  const coins = Array.from({ length: 42 }, (_, i) => {
    const row = Math.floor(i / 6);
    const x = 52 + (i % 6) * 19 + seeded(i * 7) * 8;
    const y = 238 - row * 17 - seeded(i * 3) * 5;
    return { x, y, r: 10 + seeded(i) * 3 };
  });
  return (
    <svg viewBox="0 0 220 268" style={{ width: 190, display: 'block', margin: '0 auto' }} role="img"
      aria-label={`${jar.name}: ${money(jar.saved)} of ${money(jar.target)} saved`}>
      <defs>
        <clipPath id={`jar-${jar.id}`}>
          <path d="M62 44 h96 v18 c14 8 20 20 20 38 v128 a26 26 0 0 1 -26 26 h-84 a26 26 0 0 1 -26 -26 v-128 c0 -18 6 -30 20 -38 z" />
        </clipPath>
      </defs>
      <rect x="56" y="24" width="108" height="22" rx="9" fill="#b07a45" />
      <g clipPath={`url(#jar-${jar.id})`}>
        <rect x="36" y="40" width="148" height="218" fill="rgba(242,184,75,0.12)" />
        {coins.slice(0, coinCount).map((c, i) => (
          <g key={i} className={dropKey && i >= coinCount - 3 ? 'coin-drop' : ''} style={{ animationDelay: `${(i % 3) * 0.12}s` }}>
            <circle cx={c.x} cy={c.y} r={c.r} fill="#f2c14e" stroke="#d99a26" strokeWidth="2" />
            <text x={c.x} y={c.y + 4} textAnchor="middle" fontSize="10" fontWeight="800" fill="#a86e10">$</text>
          </g>
        ))}
        <rect x="52" y="66" width="14" height="150" rx="7" fill="#fff" opacity="0.35" />
      </g>
      <path d="M62 44 h96 v18 c14 8 20 20 20 38 v128 a26 26 0 0 1 -26 26 h-84 a26 26 0 0 1 -26 -26 v-128 c0 -18 6 -30 20 -38 z"
        fill="none" stroke="#c9b8a3" strokeWidth="4" />
      <g>
        <rect x="58" y="146" width="104" height="42" rx="10" fill="#fffdf7" stroke="#e4d5bd" />
        <text x="110" y="164" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#2e2a3a">{money(jar.saved)}</text>
        <text x="110" y="180" textAnchor="middle" fontSize="10.5" fill="#7a748c">of {money(jar.target)}</text>
      </g>
    </svg>
  );
}

function JarCard({ jar }: { jar: Jar }) {
  const { update, toast } = useDayline();
  const [dropKey, setDropKey] = useState(0);
  const pctDone = Math.round((jar.saved / jar.target) * 100);
  const add = (amt: number) => {
    const wasFull = jar.saved >= jar.target;
    update((d) => {
      const j = d.jars.find((x) => x.id === jar.id)!;
      j.saved = Math.min(j.target, j.saved + amt);
    });
    setDropKey(Date.now());
    if (!wasFull && jar.saved + amt >= jar.target) toast(`${jar.name} funded! 🪙🎉`);
    else toast(`+${money(amt)} into ${jar.name} 🪙`);
  };
  return (
    <Card className="jar-card" icon="🫙" iconColor={jar.color} title={jar.name}
      sub={`${pctDone}% · ${money(jar.monthly)}/month · due ${fmtDateShort(jar.due)}`}>
      <JarVisual jar={jar} dropKey={dropKey} />
      <div style={{ margin: '10px 0 6px' }}><Bar value={jar.saved / jar.target} color={jar.color} /></div>
      <p className="small muted" style={{ textAlign: 'center', marginBottom: 12 }}>
        {jar.saved >= jar.target ? '🎉 Funded! Time to celebrate.' : `${money(jar.target - jar.saved)} to go`}
      </p>
      <div className="row" style={{ justifyContent: 'center' }}>
        {[25, 100, 400].map((amt) => (
          <button key={amt} className="btn small" onClick={() => add(amt)}>+{money(amt)}</button>
        ))}
      </div>
    </Card>
  );
}

function Donut() {
  const { state } = useDayline();
  const total = state.categorySpend.reduce((a, c) => a + c.amount, 0);
  const r = 78, c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="row" style={{ gap: 22, flexWrap: 'wrap' }}>
      <svg width="196" height="196" viewBox="0 0 196 196" role="img" aria-label="Spending by category">
        <circle cx="98" cy="98" r={r} fill="none" stroke="var(--track)" strokeWidth="26" />
        {state.categorySpend.map((cat) => {
          const frac = cat.amount / total;
          const el = (
            <circle key={cat.category} cx="98" cy="98" r={r} fill="none" stroke={cat.color} strokeWidth="26"
              strokeDasharray={`${Math.max(2, frac * c - 3)} ${c}`} strokeDashoffset={-acc * c}
              transform="rotate(-90 98 98)" />
          );
          acc += frac;
          return el;
        })}
        <text x="98" y="94" textAnchor="middle" fontSize="23" fontWeight="800" fill="var(--text)">{money(total)}</text>
        <text x="98" y="114" textAnchor="middle" fontSize="12" fill="var(--muted)">this month</text>
      </svg>
      <div style={{ flex: 1, minWidth: 180 }}>
        {state.categorySpend.map((cat) => (
          <div key={cat.category} className="legend-row">
            <span className="dot" style={{ background: cat.color, width: 11, height: 11 }} />
            <span style={{ flex: 1 }}>{cat.category}</span>
            <strong>{money(cat.amount)}</strong>
            <span className="muted small">{Math.round((cat.amount / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Money() {
  const { state, update, toast } = useDayline();
  const [category, setCategory] = useState('Food');
  const [amount, setAmount] = useState('');
  const [addingJar, setAddingJar] = useState(false);
  const [jarForm, setJarForm] = useState({ name: '', target: '1000' });
  const left = state.dailyBudget - state.spentToday;
  const categories = state.categorySpend.map((c) => c.category);

  return (
    <div>
      <Eyebrow>Money</Eyebrow>
      <h2 className="page-title">Fill the <em>jar</em></h2>

      <div className="row" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 20, flex: 1 }}>Savings jars 🫙</h3>
        <button className="btn small" onClick={() => setAddingJar(true)}>+ Jar</button>
      </div>
      <div className="jar-row">
        {state.jars.map((j) => <JarCard key={j.id} jar={j} />)}
      </div>

      <div className="grid grid-2" style={{ marginTop: 18 }}>
        <Card icon="👛" iconColor="#e5a13c" title="Daily budget" sub={`${money(left)} left of ${money(state.dailyBudget)} today`}>
          <div className="row">
            <span className="big-num">{money(left)}</span>
            <span className="muted">left today · spent {money(state.spentToday)}</span>
          </div>
          <div style={{ margin: '12px 0 16px' }}>
            <Bar value={clamp(left / state.dailyBudget, 0, 1)} color={left < 10 ? '#e5484d' : '#e5a13c'} />
          </div>
          <div className="row wrap" style={{ marginBottom: 12 }}>
            {categories.map((cat) => (
              <button key={cat} className={`cat-chip ${category === cat ? 'active' : ''}`}
                onClick={() => setCategory(cat)}>{cat}</button>
            ))}
          </div>
          <form className="row" onSubmit={(e) => {
            e.preventDefault();
            const amt = parseFloat(amount);
            if (!amt || amt <= 0) return;
            update((d) => {
              d.spentToday += amt;
              d.expenses.unshift({ id: uid(), date: todayIso(), amount: amt, category });
              const cat = d.categorySpend.find((c) => c.category === category);
              if (cat) cat.amount += amt;
            });
            setAmount('');
            toast(`${money(amt)} · ${category} logged`);
          }}>
            <input className="text-input" type="number" min="0" step="0.01" placeholder="Amount $"
              value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Expense amount" />
            <button className="btn" type="submit">Add expense</button>
          </form>
          {state.expenses.slice(0, 4).map((x) => (
            <div key={x.id} className="legend-row">
              <span style={{ flex: 1 }}>{x.category}</span>
              <span className="muted small">{fmtDateShort(x.date)}</span>
              <strong>−{money(x.amount)}</strong>
            </div>
          ))}
        </Card>

        <div className="grid" style={{ gap: 18, alignContent: 'start' }}>
          <Card icon="🍩" iconColor="#9b6ce5" title="Where it goes" sub="Category breakdown, this month">
            <Donut />
          </Card>
          <Card icon="🧾" iconColor="#4aa3df" title="Bills & subscriptions" sub="Coming out each month">
            {state.bills.map((b) => (
              <div key={b.id} className="legend-row">
                <span>{b.icon}</span>
                <span style={{ flex: 1 }}>{b.name}</span>
                <span className="muted small">due {b.dueDay}{b.dueDay === 1 ? 'st' : b.dueDay === 2 ? 'nd' : b.dueDay === 3 ? 'rd' : 'th'}</span>
                <strong>{money(b.amount)}</strong>
              </div>
            ))}
          </Card>
        </div>
      </div>

      {addingJar && (
        <Modal title="New savings jar 🫙" onClose={() => setAddingJar(false)}>
          <form onSubmit={(e) => {
            e.preventDefault();
            const target = parseFloat(jarForm.target);
            if (!jarForm.name.trim() || !target) return;
            update((d) => {
              d.jars.push({
                id: uid(), name: jarForm.name.trim(), target, saved: 0, monthly: 100,
                due: todayIso(), color: '#43b581',
              });
            });
            setAddingJar(false); toast('Jar on the shelf 🫙');
          }}>
            <div className="field"><label>Saving for</label>
              <input className="text-input" required value={jarForm.name} placeholder="e.g. Camera fund"
                onChange={(e) => setJarForm({ ...jarForm, name: e.target.value })} /></div>
            <div className="field"><label>Target $</label>
              <input className="text-input" type="number" min="1" required value={jarForm.target}
                onChange={(e) => setJarForm({ ...jarForm, target: e.target.value })} /></div>
            <button className="btn" type="submit">Add jar</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
