import { useMemo, useState } from 'react';
import { useDincharya } from '../lib/store';
import { Bar, Card, Empty, Eyebrow, Modal, Ring } from '../components/ui';
import { booksFinishedInYear, live, logPages as logPagesDomain, stamp, touch } from '../lib/domain';
import type { Book } from '../lib/types';
import { addDays, clamp, fmtDateShort, iso, nowIso, seeded, uid } from '../lib/time';

const BOOK_COLORS = ['#e56ca0', '#4aa3df', '#43b581', '#f2b84b', '#9b6ce5', '#f28c5a', '#e5484d', '#2e7fd9'];
const STATUSES: { value: Book['status']; label: string }[] = [
  { value: 'to-read', label: '🔖 To read' },
  { value: 'reading', label: '📖 Reading' },
  { value: 'finished', label: '✅ Finished' },
];
const statusLabel = (s: Book['status']) => s.replace('-', ' ');
const stars = (rating: number) =>
  rating > 0 ? `${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}` : '☆☆☆☆☆';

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

/** 0–5 star rating picker; tapping the current rating again clears it to 0. */
function RatingPicker({ rating, onChange }: { rating: number; onChange: (r: number) => void }) {
  return (
    <div className="row" role="radiogroup" aria-label="Rating out of 5 stars">
      {[1, 2, 3, 4, 5].map((star) => (
        <button key={star} type="button" role="radio" aria-checked={rating === star}
          className="icon-btn"
          aria-label={rating === star ? `Clear rating (currently ${star} of 5)` : `Rate ${star} of 5 stars`}
          style={{ color: star <= rating ? '#f2b84b' : 'var(--muted)' }}
          onClick={() => onChange(rating === star ? 0 : star)}>
          ★
        </button>
      ))}
      <span className="muted small">{rating > 0 ? `${rating}/5` : 'Not rated'}</span>
    </div>
  );
}

/* ---------- book editor (create + edit) ---------- */
function BookEditor({ book, onClose }: { book: Book | null; onClose: () => void }) {
  const { state, update, toast } = useDincharya();
  const [form, setForm] = useState(() => book ? {
    title: book.title, author: book.author, pages: String(book.pages),
    pagesRead: String(book.pagesRead), status: book.status,
    color: book.color, rating: book.rating,
  } : {
    title: '', author: '', pages: '300', pagesRead: '0',
    status: 'to-read' as Book['status'],
    color: BOOK_COLORS[state.books.length % BOOK_COLORS.length], rating: 0,
  });

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const pages = Math.max(1, parseInt(form.pages) || 300);
    let pagesRead = clamp(parseInt(form.pagesRead) || 0, 0, pages);
    let status = form.status;
    // A finished book has read every page; reading the last page finishes it.
    if (status === 'finished' || pagesRead >= pages) { status = 'finished'; pagesRead = pages; }
    const rating = clamp(Math.round(form.rating), 0, 5);
    update((d) => {
      // Keep the single "currently reading" invariant the shelf relies on.
      if (status === 'reading') {
        d.books.forEach((b) => {
          if (b.id !== book?.id && b.status === 'reading' && !b.deletedAt) { b.status = 'to-read'; touch(b); }
        });
      }
      if (!book) {
        d.books.push(stamp({
          id: uid(), title: form.title.trim(), author: form.author.trim() || 'Unknown',
          pages, pagesRead, status, color: form.color, rating,
          finishedDate: status === 'finished' ? d.date : null, archived: false,
        }));
        return;
      }
      const b = d.books.find((x) => x.id === book.id);
      if (!b) return;
      b.title = form.title.trim();
      b.author = form.author.trim() || 'Unknown';
      b.pages = pages;
      b.pagesRead = pagesRead;
      b.status = status;
      b.color = form.color;
      b.rating = rating;
      b.finishedDate = status === 'finished' ? (b.finishedDate ?? d.date) : null;
      touch(b);
    });
    onClose();
    toast(book ? 'Book updated 📚' : 'On the shelf 📚');
  };

  return (
    <Modal title={book ? 'Edit book 📚' : 'Add a book 📚'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="field"><label htmlFor="book-title">Title</label>
          <input id="book-title" className="text-input" required value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
        <div className="field"><label htmlFor="book-author">Author</label>
          <input id="book-author" className="text-input" value={form.author}
            onChange={(e) => setForm({ ...form, author: e.target.value })} /></div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div className="field" style={{ flex: 1 }}><label htmlFor="book-pages">Pages</label>
            <input id="book-pages" className="text-input" type="number" min="1" step="1" value={form.pages}
              onChange={(e) => setForm({ ...form, pages: e.target.value })} /></div>
          <div className="field" style={{ flex: 1 }}><label htmlFor="book-pages-read">Pages read</label>
            <input id="book-pages-read" className="text-input" type="number" min="0" step="1" value={form.pagesRead}
              onChange={(e) => setForm({ ...form, pagesRead: e.target.value })} /></div>
        </div>
        <div className="field"><label htmlFor="book-status">Status</label>
          <select id="book-status" className="text-input" value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as Book['status'] })}>
            {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select></div>
        <div className="field">
          <label>Spine colour</label>
          <div className="swatch-row" role="radiogroup" aria-label="Spine colour">
            {BOOK_COLORS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={form.color === c}
                aria-label={`Colour ${c}`} className={`swatch ${form.color === c ? 'active' : ''}`}
                style={{ background: c }} onClick={() => setForm({ ...form, color: c })} />
            ))}
          </div>
        </div>
        <div className="field"><label>Your rating</label>
          <RatingPicker rating={form.rating} onChange={(rating) => setForm({ ...form, rating })} /></div>
        <div className="row">
          <button className="btn" type="submit">{book ? 'Save book' : 'Add book'}</button>
          <button className="btn ghost" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Library() {
  const { state, update, toast } = useDincharya();
  const [selected, setSelected] = useState<Book | null>(null);
  const [bookEditor, setBookEditor] = useState<{ book: Book | null } | null>(null);

  const shelf = live(state.books).filter((b) => !b.archived);
  const current = shelf.find((b) => b.status === 'reading') ?? shelf[0];
  const finished = shelf.filter((b) => b.status === 'finished').length;
  const yearCount = booksFinishedInYear(state, new Date().getFullYear());

  const logPages = (book: Book, n: number) => {
    update((d) => { logPagesDomain(d, book.id, n); });
    toast(`+${n} pages · ${book.title} 📖`);
  };

  const deleteBook = (book: Book) => {
    if (!window.confirm(`Delete “${book.title}” from your library? This can't be undone.`)) return;
    update((d) => {
      const b = d.books.find((x) => x.id === book.id);
      if (b) { b.deletedAt = nowIso(); touch(b); }
    });
    setSelected(null);
    toast(`“${book.title}” deleted`);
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

  const foundSelected = selected ? state.books.find((b) => b.id === selected.id) : undefined;
  const liveSelected = foundSelected && !foundSelected.deletedAt ? foundSelected : null;

  return (
    <div>
      <Eyebrow>Library</Eyebrow>
      <h2 className="page-title">The reading <em>nook</em></h2>

      <div className="grid grid-2">
        <Card icon="📖" iconColor="#9b6ce5" title="Currently reading" sub="One tap logs ten pages everywhere">
          {!current && <Empty icon="📖" text="No book on the go. Add one to the shelf below." />}
          {current && (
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
              <div className="row">
                <h3 style={{ fontSize: 21, flex: 1 }}>{current.title}</h3>
                <IconBtn label={`Edit ${current.title}`}
                  onClick={() => setBookEditor({ book: current })}>✏️</IconBtn>
                <IconBtn label={`Delete ${current.title}`}
                  onClick={() => deleteBook(current)}>🗑️</IconBtn>
              </div>
              <p className="muted small">by {current.author}</p>
              {current.rating > 0 && (
                <p className="small" style={{ color: '#f2b84b', marginTop: 4 }}
                  aria-label={`Your rating: ${current.rating} of 5 stars`}>
                  {stars(current.rating)} <span className="muted">{current.rating}/5</span>
                </p>
              )}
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
                  update((d) => { logPagesDomain(d, current.id, current.pages); });
                  toast(`Finished ${current.title}! 🎉 Rate it on the shelf.`);
                }}>I finished it 🎉</button>
              </div>
            </div>
            <Ring value={current.pagesRead / current.pages} size={78} color="#9b6ce5" />
          </div>
          )}
        </Card>

        <Card icon="🎯" iconColor="#43b581" title={`${new Date().getFullYear()} reading goal`}
          sub={`${yearCount} of ${state.booksGoal} books`}>
          <div className="row" style={{ gap: 22 }}>
            <Ring value={state.booksGoal ? yearCount / state.booksGoal : 0} size={104} stroke={11} color="#43b581" label={`${yearCount}/${state.booksGoal}`} />
            <div style={{ flex: 1 }}>
              <p><strong>{Math.max(0, state.booksGoal - yearCount)} books</strong> to go{yearCount >= state.booksGoal ? ' — goal reached 🎉' : ''}</p>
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
        action={<button className="btn small" onClick={() => setBookEditor({ book: null })}>+ Book</button>}>
        <div style={{ position: 'relative' }}>
          <div className="bookshelf">
            {shelf.length === 0 && <Empty icon="📚" text="An empty shelf, full of possibility." />}
            {shelf.map((b, i) => (
              <button key={b.id} className="spine"
                style={{
                  background: b.color,
                  height: 138 + seeded(i * 11) * 40,
                  opacity: b.status === 'to-read' ? 0.82 : 1,
                }}
                onClick={() => setSelected(b)}
                title={b.rating > 0 ? `${b.title} · ${stars(b.rating)} ${b.rating}/5` : b.title}
                aria-label={`${b.title} by ${b.author}, ${statusLabel(b.status)}${b.rating > 0 ? `, rated ${b.rating} of 5 stars` : ', not rated'}`}>
                {b.title} · {b.author}
              </button>
            ))}
            <span style={{ fontSize: 34, marginLeft: 8 }} aria-hidden>🪴</span>
          </div>
        </div>
        <div className="row wrap" style={{ marginTop: 14 }}>
          <span className="chip">📖 Reading · {shelf.filter((b) => b.status === 'reading').length}</span>
          <span className="chip">✅ Finished · {finished}</span>
          <span className="chip">🔖 To read · {shelf.filter((b) => b.status === 'to-read').length}</span>
          {shelf.some((b) => b.rating > 0) && (
            <span className="chip">
              ★ Average rating · {(shelf.filter((b) => b.rating > 0)
                .reduce((a, b) => a + b.rating, 0) / shelf.filter((b) => b.rating > 0).length).toFixed(1)}/5
            </span>
          )}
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
          <p className="muted">by {liveSelected.author} · {liveSelected.pages} pages · {statusLabel(liveSelected.status)}</p>
          <p className="small" style={{ marginTop: 6, color: liveSelected.rating > 0 ? '#f2b84b' : 'var(--muted)' }}
            aria-label={liveSelected.rating > 0 ? `Your rating: ${liveSelected.rating} of 5 stars` : 'Not rated yet'}>
            {stars(liveSelected.rating)}{' '}
            <span className="muted">{liveSelected.rating > 0 ? `${liveSelected.rating}/5` : 'Not rated'}</span>
          </p>
          <div style={{ margin: '14px 0' }}><Bar value={liveSelected.pagesRead / liveSelected.pages} color={liveSelected.color} /></div>
          <p className="small">p.{liveSelected.pagesRead} of {liveSelected.pages} ({Math.round((liveSelected.pagesRead / liveSelected.pages) * 100)}%)</p>
          <div className="field" style={{ marginTop: 16 }}><label>Your rating</label>
            <RatingPicker rating={liveSelected.rating} onChange={(rating) => update((d) => {
              const b = d.books.find((x) => x.id === liveSelected.id)!;
              b.rating = clamp(rating, 0, 5); touch(b);
            })} />
          </div>
          <div className="row wrap">
            {liveSelected.status !== 'finished' && (
              <button className="btn" onClick={() => logPages(liveSelected, 10)}>+10 pages</button>
            )}
            {liveSelected.status === 'to-read' && (
              <button className="btn ghost" onClick={() => update((d) => {
                d.books.forEach((b) => { if (b.status === 'reading' && !b.deletedAt) { b.status = 'to-read'; touch(b); } });
                const b = d.books.find((x) => x.id === liveSelected.id)!;
                b.status = 'reading'; touch(b);
              })}>Start reading</button>
            )}
            <button className="btn ghost" onClick={() => setBookEditor({ book: liveSelected })}>Edit ✏️</button>
            <button className="btn ghost" onClick={() => deleteBook(liveSelected)}>Delete 🗑️</button>
            <button className="btn ghost" onClick={() => setSelected(null)}>Close</button>
          </div>
        </Modal>
      )}

      {bookEditor && (
        <BookEditor key={bookEditor.book?.id ?? 'new'} book={bookEditor.book}
          onClose={() => setBookEditor(null)} />
      )}
    </div>
  );
}
