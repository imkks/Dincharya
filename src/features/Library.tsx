import { useMemo, useState } from 'react';
import { useDayline } from '../lib/store';
import { Bar, Card, Eyebrow, Modal, Ring } from '../components/ui';
import type { Book } from '../lib/types';
import { addDays, fmtDateShort, iso, seeded, todayIso, uid } from '../lib/time';

export default function Library() {
  const { state, update, toast } = useDayline();
  const [selected, setSelected] = useState<Book | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ title: '', author: '', pages: '300' });

  const current = state.books.find((b) => b.status === 'reading') ?? state.books[0];
  const finished = state.books.filter((b) => b.status === 'finished').length;
  // Seed shows a lively year: finished books + earlier reads this year.
  const yearCount = finished + 18;

  const logPages = (book: Book, n: number) => {
    update((d) => {
      const b = d.books.find((x) => x.id === book.id)!;
      b.pagesRead = Math.min(b.pages, b.pagesRead + n);
      if (b.pagesRead >= b.pages) b.status = 'finished';
      const today = d.readingLog.find((r) => r.date === todayIso());
      if (today) today.pages += n; else d.readingLog.push({ date: todayIso(), pages: n });
    });
    toast(`+${n} pages · ${book.title} 📖`);
  };

  const heat = useMemo(() => {
    const byDate = new Map(state.readingLog.map((r) => [r.date, r.pages]));
    const start = addDays(new Date(), -83);
    // Align to Monday of that week for a tidy 12-column grid.
    const aligned = addDays(start, -((start.getDay() + 6) % 7));
    return Array.from({ length: 84 }, (_, i) => {
      const d = addDays(aligned, i);
      const di = iso(d);
      return { date: di, pages: byDate.get(di) ?? 0, future: d > new Date() };
    });
  }, [state.readingLog]);

  const stats = useMemo(() => {
    const days = state.readingLog.slice(-84);
    const read = days.filter((d) => d.pages > 0);
    return {
      best: Math.max(0, ...days.map((d) => d.pages)),
      daysRead: read.length,
      avg: read.length ? Math.round(read.reduce((a, d) => a + d.pages, 0) / read.length) : 0,
    };
  }, [state.readingLog]);

  const streak = useMemo(() => {
    let s = 0;
    const sorted = [...state.readingLog].sort((a, b) => b.date.localeCompare(a.date));
    for (const d of sorted) { if (d.pages > 0) s++; else break; }
    return s;
  }, [state.readingLog]);

  const heatClass = (pages: number) =>
    pages === 0 ? '' : pages < 12 ? 'heat-1' : pages < 24 ? 'heat-2' : pages < 38 ? 'heat-3' : 'heat-4';

  const liveSelected = selected ? state.books.find((b) => b.id === selected.id) ?? null : null;

  return (
    <div>
      <Eyebrow>Library</Eyebrow>
      <h2 className="page-title">The reading <em>nook</em></h2>

      <div className="grid grid-2">
        <Card icon="📖" iconColor="#9b6ce5" title="Currently reading" sub="One tap logs ten pages everywhere">
          <div className="row" style={{ gap: 20, alignItems: 'flex-start' }}>
            <svg viewBox="0 0 110 150" style={{ width: 96, flex: '0 0 96px' }} aria-hidden>
              <rect x="6" y="4" width="98" height="142" rx="9" fill={current.color} />
              <rect x="6" y="4" width="13" height="142" rx="6" fill="rgba(0,0,0,0.22)" />
              <circle cx="62" cy="52" r="17" fill="#ffd93d" />
              <path d="M30 118 Q55 96 80 112 L94 104 V146 H16 V112 Z" fill="rgba(255,255,255,0.28)" />
              <text x="62" y="90" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#fff">
                {current.title.split(' ').slice(0, 2).join(' ')}
              </text>
            </svg>
            <div style={{ flex: 1 }}>
              <h3 style={{ fontSize: 21 }}>{current.title}</h3>
              <p className="muted small">by {current.author}</p>
              <p style={{ margin: '10px 0 4px' }}>
                <strong>p.{current.pagesRead}</strong> of {current.pages} · {Math.round((current.pagesRead / current.pages) * 100)}%
              </p>
              <Bar value={current.pagesRead / current.pages} color="#9b6ce5" />
              <p className="muted small" style={{ marginTop: 8 }}>
                At {stats.avg || 21} pages a day you'll finish in about{' '}
                {Math.max(1, Math.ceil((current.pages - current.pagesRead) / (stats.avg || 21)))} days.
              </p>
              <div className="row wrap" style={{ marginTop: 14 }}>
                <button className="btn" onClick={() => logPages(current, 10)}>+10 pages</button>
                <button className="btn ghost" onClick={() => {
                  update((d) => {
                    const b = d.books.find((x) => x.id === current.id)!;
                    b.pagesRead = b.pages; b.status = 'finished';
                  });
                  toast(`Finished ${current.title}! 🎉 Rate it on the shelf.`);
                }}>I finished it 🎉</button>
              </div>
            </div>
            <Ring value={current.pagesRead / current.pages} size={78} color="#9b6ce5" />
          </div>
        </Card>

        <Card icon="🎯" iconColor="#43b581" title={`${new Date().getFullYear()} reading goal`}
          sub={`${yearCount} of ${state.booksGoal} books`}>
          <div className="row" style={{ gap: 22 }}>
            <Ring value={yearCount / state.booksGoal} size={104} stroke={11} color="#43b581" label={`${yearCount}/${state.booksGoal}`} />
            <div style={{ flex: 1 }}>
              <p><strong>{state.booksGoal - yearCount} books</strong> to go — you're ahead of pace 🌿</p>
              <div className="load-bars" style={{ height: 56, marginTop: 14 }} aria-hidden>
                {state.readingLog.slice(-14).map((d) => (
                  <div key={d.date} className={`lb ${d.pages ? 'filled' : ''}`}
                    style={{ height: `${Math.max(8, (d.pages / 51) * 100)}%`, background: d.pages ? '#9b6ce5' : undefined }}
                    title={`${fmtDateShort(d.date)}: ${d.pages} pages`} />
                ))}
              </div>
              <p className="muted small">Pages per day, last 14 days</p>
            </div>
          </div>
        </Card>
      </div>

      <Card icon="📚" iconColor="#b07a45" title="Bookshelf" sub="Hover to pull a book out, click to open it"
        action={<button className="btn small" onClick={() => setAdding(true)}>+ Book</button>}>
        <div style={{ position: 'relative' }}>
          <div className="bookshelf">
            {state.books.map((b, i) => (
              <button key={b.id} className="spine"
                style={{
                  background: b.color,
                  height: 138 + seeded(i * 11) * 40,
                  opacity: b.status === 'to-read' ? 0.82 : 1,
                }}
                onClick={() => setSelected(b)}
                aria-label={`${b.title} by ${b.author}, ${b.status}`}>
                {b.title} · {b.author}
              </button>
            ))}
            <span style={{ fontSize: 34, marginLeft: 8 }} aria-hidden>🪴</span>
          </div>
        </div>
        <div className="row wrap" style={{ marginTop: 14 }}>
          <span className="chip">📖 Reading · {state.books.filter((b) => b.status === 'reading').length}</span>
          <span className="chip">✅ Finished · {finished}</span>
          <span className="chip">🔖 To read · {state.books.filter((b) => b.status === 'to-read').length}</span>
        </div>
      </Card>

      <div style={{ marginTop: 18 }}>
        <Card icon="🔥" iconColor="#2e7fd9" title="Last 12 weeks" sub="One square per day — darker means more pages"
          action={<span className="chip">🔥 {streak}-day run</span>}>
          <div className="heatmap" role="img" aria-label="Reading heatmap, last 12 weeks">
            {heat.map((cell) => (
              <div key={cell.date} className={`heat-cell ${heatClass(cell.pages)}`}
                style={cell.future ? { opacity: 0.25 } : undefined}
                title={`${fmtDateShort(cell.date)}: ${cell.pages} pages`} />
            ))}
          </div>
          <div className="stat-tiles">
            <div className="stat-tile"><div className="v">{stats.best} pages</div><div className="k">Best day</div></div>
            <div className="stat-tile"><div className="v">{stats.daysRead} of 84</div><div className="k">Days read</div></div>
            <div className="stat-tile"><div className="v">{stats.avg} pages</div><div className="k">Average a day</div></div>
          </div>
        </Card>
      </div>

      {liveSelected && (
        <Modal title={liveSelected.title} onClose={() => setSelected(null)}>
          <p className="muted">by {liveSelected.author} · {liveSelected.pages} pages · {liveSelected.status.replace('-', ' ')}</p>
          <div style={{ margin: '14px 0' }}><Bar value={liveSelected.pagesRead / liveSelected.pages} color={liveSelected.color} /></div>
          <p className="small">p.{liveSelected.pagesRead} of {liveSelected.pages} ({Math.round((liveSelected.pagesRead / liveSelected.pages) * 100)}%)</p>
          <div className="field" style={{ marginTop: 16 }}><label>Your rating</label>
            <div className="row">
              {[1, 2, 3, 4, 5].map((star) => (
                <button key={star} className="icon-btn" aria-label={`Rate ${star} stars`}
                  style={{ color: star <= liveSelected.rating ? '#f2b84b' : 'var(--muted)' }}
                  onClick={() => update((d) => { d.books.find((b) => b.id === liveSelected.id)!.rating = star; })}>
                  ★
                </button>
              ))}
            </div>
          </div>
          <div className="row wrap">
            {liveSelected.status !== 'finished' && (
              <button className="btn" onClick={() => logPages(liveSelected, 10)}>+10 pages</button>
            )}
            {liveSelected.status === 'to-read' && (
              <button className="btn ghost" onClick={() => update((d) => {
                d.books.forEach((b) => { if (b.status === 'reading') b.status = 'to-read'; });
                d.books.find((b) => b.id === liveSelected.id)!.status = 'reading';
              })}>Start reading</button>
            )}
            <button className="btn ghost" onClick={() => setSelected(null)}>Close</button>
          </div>
        </Modal>
      )}

      {adding && (
        <Modal title="Add a book 📚" onClose={() => setAdding(false)}>
          <form onSubmit={(e) => {
            e.preventDefault();
            if (!form.title.trim()) return;
            const colors = ['#e56ca0', '#4aa3df', '#43b581', '#f2b84b', '#9b6ce5', '#f28c5a'];
            update((d) => {
              d.books.push({
                id: uid(), title: form.title.trim(), author: form.author.trim() || 'Unknown',
                pages: parseInt(form.pages) || 300, pagesRead: 0, status: 'to-read',
                color: colors[d.books.length % colors.length], rating: 0,
              });
            });
            setAdding(false); toast('On the shelf 📚');
          }}>
            <div className="field"><label>Title</label>
              <input className="text-input" required value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div className="field"><label>Author</label>
              <input className="text-input" value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })} /></div>
            <div className="field"><label>Pages</label>
              <input className="text-input" type="number" min="1" value={form.pages}
                onChange={(e) => setForm({ ...form, pages: e.target.value })} /></div>
            <button className="btn" type="submit">Add book</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
