import { useState } from 'react';
import { useDincharya } from '../lib/store';
import { Bar, Card, Empty, Eyebrow, Modal } from '../components/ui';
import { addJarDeposit, categorySpend, EXPENSE_CATEGORIES, live, spentOn, stamp, touch } from '../lib/domain';
import type { Bill, Expense, Jar } from '../lib/types';
import { clamp, fmtDateShort, money, nowIso, seeded, todayIso, uid } from '../lib/time';

const JAR_COLORS = ['#43b581', '#e56ca0', '#f2b84b', '#4aa3df', '#9b6ce5', '#f28c5a', '#e5484d'];
const BILL_ICONS = ['🧾', '🏠', '💡', '📱', '🌐', '🎬', '🎵', '💪', '🚗', '🛡️'];

const confirmDelete = (label: string) =>
  window.confirm(`Delete ${label}? This can't be undone.`);
const ordinal = (n: number) =>
  `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th'}`;

/** Small round icon button used for edit/delete affordances. */
function IconBtn({ label, onClick, children }: {
  label: string; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <button type="button" className="icon-btn" aria-label={label} title={label}
      style={{ width: 32, height: 32, fontSize: 14, flex: '0 0 32px' }}
      onClick={onClick}>{children}</button>
  );
}

function JarVisual({ jar, dropKey, currency }: { jar: Jar; dropKey: number; currency: string }) {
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
      aria-label={`${jar.name}: ${money(jar.saved, currency)} of ${money(jar.target, currency)} saved`}>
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
            <text x={c.x} y={c.y + 4} textAnchor="middle" fontSize="10" fontWeight="800" fill="#a86e10">{currency === 'INR' ? '₹' : '$'}</text>
          </g>
        ))}
        <rect x="52" y="66" width="14" height="150" rx="7" fill="#fff" opacity="0.35" />
      </g>
      <path d="M62 44 h96 v18 c14 8 20 20 20 38 v128 a26 26 0 0 1 -26 26 h-84 a26 26 0 0 1 -26 -26 v-128 c0 -18 6 -30 20 -38 z"
        fill="none" stroke="#c9b8a3" strokeWidth="4" />
      <g>
        <rect x="58" y="146" width="104" height="42" rx="10" fill="#fffdf7" stroke="#e4d5bd" />
        <text x="110" y="164" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#2e2a3a">{money(jar.saved, currency)}</text>
        <text x="110" y="180" textAnchor="middle" fontSize="10.5" fill="#7a748c">of {money(jar.target, currency)}</text>
      </g>
    </svg>
  );
}

function JarCard({ jar, onEdit, onDelete }: {
  jar: Jar; onEdit: (j: Jar) => void; onDelete: (j: Jar) => void;
}) {
  const { state, update, toast, celebrate } = useDincharya();
  const currency = state.currency;
  const [dropKey, setDropKey] = useState(0);
  const [withdrawAmt, setWithdrawAmt] = useState('');
  const pctDone = Math.round((jar.saved / jar.target) * 100);
  const add = (amt: number) => {
    const wasFull = jar.saved >= jar.target;
    update((d) => { addJarDeposit(d, jar.id, amt); });
    setDropKey(Date.now());
    if (!wasFull && jar.saved + amt >= jar.target) { toast(`${jar.name} funded! 🪙🎉`); celebrate(); }
    else toast(`+${money(amt, currency)} into ${jar.name} 🪙`);
  };
  const withdraw = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(withdrawAmt);
    if (!amt || amt <= 0 || jar.saved <= 0) return;
    const applied = Math.min(amt, jar.saved); // clamp: saved never goes below 0
    update((d) => {
      const j = d.jars.find((x) => x.id === jar.id);
      if (!j) return;
      const real = Math.min(applied, Math.max(0, j.saved));
      if (real <= 0) return;
      j.saved = Math.max(0, j.saved - real);
      touch(j);
      d.jarDeposits.push(stamp({ id: uid(), jarId: jar.id, date: d.date, amount: -real }));
    });
    setWithdrawAmt('');
    toast(`−${money(applied, currency)} out of ${jar.name} 🫙`);
  };
  return (
    <Card className="jar-card" icon="🫙" iconColor={jar.color} title={jar.name}
      sub={`${pctDone}% · ${money(jar.monthly, currency)}/month · due ${fmtDateShort(jar.due)}`}
      action={(
        <div className="row" style={{ gap: 6 }}>
          <IconBtn label={`Edit jar ${jar.name}`} onClick={() => onEdit(jar)}>✏️</IconBtn>
          <IconBtn label={`Delete jar ${jar.name}`} onClick={() => onDelete(jar)}>🗑️</IconBtn>
        </div>
      )}>
      <JarVisual jar={jar} dropKey={dropKey} currency={currency} />
      <div style={{ margin: '10px 0 6px' }}><Bar value={jar.saved / jar.target} color={jar.color} /></div>
      <p className="small muted" style={{ textAlign: 'center', marginBottom: 12 }}>
        {jar.saved >= jar.target ? '🎉 Funded! Time to celebrate.' : `${money(jar.target - jar.saved, currency)} to go`}
      </p>
      <div className="row" style={{ justifyContent: 'center' }}>
        {(currency === 'INR' ? [500, 2000, 5000] : [25, 100, 400]).map((amt) => (
          <button key={amt} className="btn small" onClick={() => add(amt)}>+{money(amt, currency)}</button>
        ))}
      </div>
      <form className="row" style={{ justifyContent: 'center', marginTop: 10 }} onSubmit={withdraw}>
        <input className="text-input" type="number" min="0" step="0.01" placeholder="Withdraw"
          style={{ maxWidth: 130 }} value={withdrawAmt} disabled={jar.saved <= 0}
          aria-label={`Withdraw amount from ${jar.name}`}
          onChange={(e) => setWithdrawAmt(e.target.value)} />
        <button className="btn small ghost" type="submit" disabled={jar.saved <= 0}>Withdraw</button>
      </form>
    </Card>
  );
}

function Donut() {
  const { state } = useDincharya();
  const cats = categorySpend(state);
  const total = cats.reduce((a, c) => a + c.amount, 0);
  const r = 78, c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="row" style={{ gap: 22, flexWrap: 'wrap' }}>
      <svg width="196" height="196" viewBox="0 0 196 196" role="img" aria-label="Spending by category">
        <circle cx="98" cy="98" r={r} fill="none" stroke="var(--track)" strokeWidth="26" />
        {cats.map((cat) => {
          const frac = total ? cat.amount / total : 0;
          const el = (
            <circle key={cat.category} cx="98" cy="98" r={r} fill="none" stroke={cat.color} strokeWidth="26"
              strokeDasharray={`${Math.max(2, frac * c - 3)} ${c}`} strokeDashoffset={-acc * c}
              transform="rotate(-90 98 98)" />
          );
          acc += frac;
          return el;
        })}
        <text x="98" y="94" textAnchor="middle" fontSize="23" fontWeight="800" fill="var(--text)">{money(total, state.currency)}</text>
        <text x="98" y="114" textAnchor="middle" fontSize="12" fill="var(--muted)">this month</text>
      </svg>
      <div style={{ flex: 1, minWidth: 180 }}>
        {cats.map((cat) => (
          <div key={cat.category} className="legend-row">
            <span className="dot" style={{ background: cat.color, width: 11, height: 11 }} />
            <span style={{ flex: 1 }}>{cat.category}</span>
            <strong>{money(cat.amount, state.currency)}</strong>
            <span className="muted small">{total ? Math.round((cat.amount / total) * 100) : 0}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- jar editor (create + edit) ---------- */
function JarEditor({ jar, onClose }: { jar: Jar | null; onClose: () => void }) {
  const { state, update, toast } = useDincharya();
  const [form, setForm] = useState(() => jar ? {
    name: jar.name, target: String(jar.target), monthly: String(jar.monthly),
    due: jar.due, color: jar.color,
  } : {
    name: '', target: state.currency === 'INR' ? '50000' : '1000',
    monthly: '', due: '', color: JAR_COLORS[0],
  });
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFloat(form.target);
    if (!form.name.trim() || !target || target <= 0) return;
    const monthly = form.monthly.trim()
      ? Math.max(0, parseFloat(form.monthly) || 0)
      : Math.round(target / 12);
    update((d) => {
      if (!jar) {
        d.jars.push(stamp({
          id: uid(), name: form.name.trim(), target, saved: 0,
          monthly, due: form.due || todayIso(), color: form.color,
        }));
        return;
      }
      const j = d.jars.find((x) => x.id === jar.id);
      if (!j) return;
      j.name = form.name.trim();
      j.target = target;
      j.monthly = monthly;
      j.due = form.due || j.due;
      j.color = form.color;
      touch(j);
    });
    onClose();
    toast(jar ? 'Jar updated 🫙' : 'Jar on the shelf 🫙');
  };
  return (
    <Modal title={jar ? 'Edit savings jar 🫙' : 'New savings jar 🫙'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="field"><label htmlFor="jar-name">Saving for</label>
          <input id="jar-name" className="text-input" required value={form.name} placeholder="e.g. Camera fund"
            onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div className="field" style={{ flex: 1 }}><label htmlFor="jar-target">Target ({state.currency})</label>
            <input id="jar-target" className="text-input" type="number" min="1" step="0.01" required value={form.target}
              onChange={(e) => setForm({ ...form, target: e.target.value })} /></div>
          <div className="field" style={{ flex: 1 }}><label htmlFor="jar-monthly">Monthly ({state.currency})</label>
            <input id="jar-monthly" className="text-input" type="number" min="0" step="0.01" value={form.monthly}
              placeholder="Auto: target ÷ 12"
              onChange={(e) => setForm({ ...form, monthly: e.target.value })} /></div>
        </div>
        <div className="field"><label htmlFor="jar-due">Due date</label>
          <input id="jar-due" type="date" className="text-input" value={form.due}
            onChange={(e) => setForm({ ...form, due: e.target.value })} /></div>
        <div className="field">
          <label>Jar colour</label>
          <div className="swatch-row" role="radiogroup" aria-label="Jar colour">
            {JAR_COLORS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={form.color === c}
                aria-label={`Colour ${c}`} className={`swatch ${form.color === c ? 'active' : ''}`}
                style={{ background: c }} onClick={() => setForm({ ...form, color: c })} />
            ))}
          </div>
        </div>
        {jar && (
          <p className="muted small" style={{ marginBottom: 13 }}>
            Saved so far: {money(jar.saved, state.currency)} — use Withdraw on the jar to take money out.
          </p>
        )}
        <div className="row">
          <button className="btn" type="submit">{jar ? 'Save jar' : 'Add jar'}</button>
          <button className="btn ghost" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- expense editor ---------- */
function ExpenseEditor({ expense, onClose }: { expense: Expense; onClose: () => void }) {
  const { state, update, toast } = useDincharya();
  const [form, setForm] = useState({
    amount: String(expense.amount), category: expense.category, date: expense.date,
  });
  const categories = EXPENSE_CATEGORIES.map((c) => c.category);
  const options = categories.includes(form.category) ? categories : [form.category, ...categories];
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(form.amount);
    if (!amount || amount <= 0 || !form.date) return;
    update((d) => {
      const x = d.expenses.find((y) => y.id === expense.id);
      if (!x) return;
      x.amount = amount;
      x.category = form.category;
      x.date = form.date;
      touch(x);
    });
    onClose();
    toast('Expense updated 👛');
  };
  return (
    <Modal title="Edit expense 👛" onClose={onClose}>
      <form onSubmit={save}>
        <div className="field"><label htmlFor="expense-amount">Amount ({state.currency})</label>
          <input id="expense-amount" className="text-input" type="number" min="0.01" step="0.01" required
            value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
        <div className="field"><label htmlFor="expense-category">Category</label>
          <select id="expense-category" className="text-input" value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {options.map((c) => <option key={c} value={c}>{c}</option>)}
          </select></div>
        <div className="field"><label htmlFor="expense-date">Date</label>
          <input id="expense-date" type="date" required className="text-input" value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
        <div className="row">
          <button className="btn" type="submit">Save expense</button>
          <button className="btn ghost" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- bill editor (create + edit) ---------- */
function BillEditor({ bill, onClose }: { bill: Bill | null; onClose: () => void }) {
  const { state, update, toast } = useDincharya();
  const [form, setForm] = useState(() => bill ? {
    name: bill.name, amount: String(bill.amount), dueDay: String(bill.dueDay), icon: bill.icon,
  } : { name: '', amount: '', dueDay: '1', icon: '🧾' });
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(form.amount);
    if (!form.name.trim() || !amount || amount <= 0) return;
    const dueDay = clamp(Math.round(parseInt(form.dueDay) || 1), 1, 31);
    update((d) => {
      if (!bill) {
        d.bills.push(stamp({
          id: uid(), name: form.name.trim(), amount, dueDay,
          icon: form.icon.trim() || '🧾', lastPaidMonth: null,
        }));
        return;
      }
      const b = d.bills.find((x) => x.id === bill.id);
      if (!b) return;
      b.name = form.name.trim();
      b.amount = amount;
      b.dueDay = dueDay;
      b.icon = form.icon.trim() || '🧾';
      touch(b);
    });
    onClose();
    toast(bill ? 'Bill updated 🧾' : 'Bill added 🧾');
  };
  return (
    <Modal title={bill ? 'Edit bill 🧾' : 'New bill 🧾'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="field"><label htmlFor="bill-name">Name</label>
          <input id="bill-name" className="text-input" required value={form.name} placeholder="e.g. Electricity"
            onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div className="field" style={{ flex: 1 }}><label htmlFor="bill-amount">Amount ({state.currency})</label>
            <input id="bill-amount" className="text-input" type="number" min="0.01" step="0.01" required
              value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
          <div className="field" style={{ flex: 1 }}><label htmlFor="bill-due-day">Due day of month</label>
            <input id="bill-due-day" className="text-input" type="number" min="1" max="31" step="1" required
              value={form.dueDay} onChange={(e) => setForm({ ...form, dueDay: e.target.value })} /></div>
        </div>
        <div className="field"><label htmlFor="bill-icon">Icon</label>
          <div className="row wrap" style={{ marginBottom: 8 }}>
            {BILL_ICONS.map((icon) => (
              <button key={icon} type="button" className={`cat-chip ${form.icon === icon ? 'active' : ''}`}
                aria-label={`Use icon ${icon}`} aria-pressed={form.icon === icon}
                onClick={() => setForm({ ...form, icon })}>{icon}</button>
            ))}
          </div>
          <input id="bill-icon" className="text-input" value={form.icon} maxLength={4}
            aria-label="Bill icon (emoji)"
            onChange={(e) => setForm({ ...form, icon: e.target.value })} /></div>
        <div className="row">
          <button className="btn" type="submit">{bill ? 'Save bill' : 'Add bill'}</button>
          <button className="btn ghost" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Money() {
  const { state, update, toast } = useDincharya();
  const [category, setCategory] = useState('Food');
  const [amount, setAmount] = useState('');
  const [jarEditor, setJarEditor] = useState<{ jar: Jar | null } | null>(null);
  const [expenseEditor, setExpenseEditor] = useState<Expense | null>(null);
  const [billEditor, setBillEditor] = useState<{ bill: Bill | null } | null>(null);
  const spent = spentOn(state, state.date);
  const left = state.dailyBudget - spent;
  const categories = EXPENSE_CATEGORIES.map((c) => c.category);
  const jars = live(state.jars);
  const expenses = live(state.expenses).slice().sort((a, b) => b.date.localeCompare(a.date));
  const bills = live(state.bills);
  const thisMonth = state.date.slice(0, 7);

  const deleteJar = (j: Jar) => {
    if (!confirmDelete(`the jar “${j.name}”`)) return;
    update((d) => {
      const jar = d.jars.find((x) => x.id === j.id);
      if (jar) { jar.deletedAt = nowIso(); touch(jar); }
    });
    toast(`Jar “${j.name}” deleted`);
  };
  const deleteExpense = (x: Expense) => {
    if (!confirmDelete(`this ${money(x.amount, state.currency)} ${x.category} expense`)) return;
    update((d) => {
      const e = d.expenses.find((y) => y.id === x.id);
      if (e) { e.deletedAt = nowIso(); touch(e); }
    });
    toast('Expense deleted');
  };
  const deleteBill = (b: Bill) => {
    if (!confirmDelete(`the bill “${b.name}”`)) return;
    update((d) => {
      const bill = d.bills.find((x) => x.id === b.id);
      if (bill) { bill.deletedAt = nowIso(); touch(bill); }
    });
    toast(`Bill “${b.name}” deleted`);
  };

  return (
    <div>
      <Eyebrow>Money</Eyebrow>
      <h2 className="page-title">Fill the <em>jar</em></h2>

      <div className="row" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 20, flex: 1 }}>Savings jars 🫙</h3>
        <button className="btn small" onClick={() => setJarEditor({ jar: null })}>+ Jar</button>
      </div>
      <div className="jar-row">
        {jars.length === 0 && <Empty icon="🫙" text="No jars yet. Add one for a trip, a bike, a rainy day." />}
        {jars.map((j) => (
          <JarCard key={j.id} jar={j}
            onEdit={(jar) => setJarEditor({ jar })}
            onDelete={deleteJar} />
        ))}
      </div>

      <div className="grid grid-2" style={{ marginTop: 18 }}>
        <Card icon="👛" iconColor="#e5a13c" title="Daily budget" sub={`${money(left, state.currency)} left of ${money(state.dailyBudget, state.currency)} today`}>
          <div className="row">
            <span className="big-num">{money(left, state.currency)}</span>
            <span className="muted">left today · spent {money(spent, state.currency)}</span>
          </div>
          <div style={{ margin: '12px 0 16px' }}>
            <Bar value={clamp(left / state.dailyBudget, 0, 1)} color={left < state.dailyBudget * 0.15 ? '#e5484d' : '#e5a13c'} />
          </div>
          <div className="row wrap" style={{ marginBottom: 12 }}>
            {categories.map((cat) => (
              <button key={cat} className={`cat-chip ${category === cat ? 'active' : ''}`}
                aria-pressed={category === cat}
                onClick={() => setCategory(cat)}>{cat}</button>
            ))}
          </div>
          <form className="row" onSubmit={(e) => {
            e.preventDefault();
            const amt = parseFloat(amount);
            if (!amt || amt <= 0) return;
            update((d) => { d.expenses.unshift(stamp({ id: uid(), date: d.date, amount: amt, category })); });
            setAmount('');
            toast(`${money(amt, state.currency)} · ${category} logged`);
          }}>
            <input className="text-input" type="number" min="0" step="0.01" placeholder="Amount"
              value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Expense amount" />
            <button className="btn" type="submit">Add expense</button>
          </form>
          {expenses.length === 0 && <Empty icon="👛" text="No expenses logged yet today." />}
          {expenses.slice(0, 8).map((x) => (
            <div key={x.id} className="legend-row">
              <span style={{ flex: 1 }}>{x.category}</span>
              <span className="muted small">{fmtDateShort(x.date)}</span>
              <strong>−{money(x.amount, state.currency)}</strong>
              <IconBtn label={`Edit ${x.category} expense of ${money(x.amount, state.currency)}`}
                onClick={() => setExpenseEditor(x)}>✏️</IconBtn>
              <IconBtn label={`Delete ${x.category} expense of ${money(x.amount, state.currency)}`}
                onClick={() => deleteExpense(x)}>🗑️</IconBtn>
            </div>
          ))}
        </Card>

        <div className="grid" style={{ gap: 18, alignContent: 'start' }}>
          <Card icon="🍩" iconColor="#9b6ce5" title="Where it goes" sub="Category breakdown, this month">
            <Donut />
          </Card>
          <Card icon="🧾" iconColor="#4aa3df" title="Bills & subscriptions" sub="Coming out each month"
            action={<button className="btn small" onClick={() => setBillEditor({ bill: null })}>+ Bill</button>}>
            {bills.length === 0 && <Empty icon="🧾" text="No bills tracked yet." />}
            {bills.map((b) => {
              const paid = b.lastPaidMonth === thisMonth;
              return (
              <div key={b.id} className="legend-row">
                <span aria-hidden>{b.icon}</span>
                <span style={{ flex: 1 }}>{b.name}</span>
                <span className="muted small">due {ordinal(b.dueDay)}</span>
                <strong>{money(b.amount, state.currency)}</strong>
                <button className={`cat-chip ${paid ? 'active' : ''}`} aria-pressed={paid}
                  aria-label={paid ? `Mark ${b.name} as not paid` : `Mark ${b.name} as paid`}
                  onClick={() => update((d) => {
                    const x = d.bills.find((y) => y.id === b.id)!;
                    x.lastPaidMonth = paid ? null : thisMonth; touch(x);
                  })}>{paid ? '✓ Paid' : 'Mark paid'}</button>
                <IconBtn label={`Edit bill ${b.name}`} onClick={() => setBillEditor({ bill: b })}>✏️</IconBtn>
                <IconBtn label={`Delete bill ${b.name}`} onClick={() => deleteBill(b)}>🗑️</IconBtn>
              </div>
              );
            })}
          </Card>
        </div>
      </div>

      {jarEditor && (
        <JarEditor key={jarEditor.jar?.id ?? 'new'} jar={jarEditor.jar}
          onClose={() => setJarEditor(null)} />
      )}
      {expenseEditor && (
        <ExpenseEditor key={expenseEditor.id} expense={expenseEditor}
          onClose={() => setExpenseEditor(null)} />
      )}
      {billEditor && (
        <BillEditor key={billEditor.bill?.id ?? 'new'} bill={billEditor.bill}
          onClose={() => setBillEditor(null)} />
      )}
    </div>
  );
}
