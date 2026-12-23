import React, { useEffect, useRef } from 'react';

export function Card(props: {
  title?: string; sub?: string; icon?: string; iconColor?: string;
  action?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={`card ${props.className ?? ''}`}>
      {(props.title || props.action) && (
        <header className="card-head">
          {props.icon && (
            <span className="icon-chip" style={{ background: props.iconColor ?? 'var(--accent)' }} aria-hidden>
              {props.icon}
            </span>
          )}
          <div className="card-head-text">
            {props.title && <h3>{props.title}</h3>}
            {props.sub && <p>{props.sub}</p>}
          </div>
          {props.action}
        </header>
      )}
      {props.children}
    </section>
  );
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <div className="eyebrow">{children}</div>;
}

export function Bar({ value, color }: { value: number; color?: string }) {
  return (
    <div className="bar" role="progressbar" aria-label={`${Math.round(value * 100)} percent`} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className="bar-fill" style={{ width: `${Math.min(100, Math.max(0, value * 100))}%`, background: color }} />
    </div>
  );
}

export function Ring({ value, size = 72, stroke = 8, color = 'var(--accent)', label }: {
  value: number; size?: number; stroke?: number; color?: string; label?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(value * 100)} percent`}>
      <svg width={size} height={size} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0, value)))}
          transform={`rotate(-90 ${size / 2} ${size / 2})`} className="ring-arc"
        />
      </svg>
      <span className="ring-label">{label ?? `${Math.round(value * 100)}%`}</span>
    </div>
  );
}

export function Modal({ title, onClose, children }: {
  title: string; onClose: () => void; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const el = ref.current;
    const focusables = () => Array.from(
      el?.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      ) ?? [],
    ).filter((n) => !n.hasAttribute('disabled'));
    // Focus first field if present, else the dialog itself.
    (el?.querySelector<HTMLElement>('input, select, textarea') ?? el)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key === 'Tab') {
        const items = focusables();
        if (!items.length) return;
        const first = items[0]; const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div ref={ref} tabIndex={-1} className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </header>
        {children}
      </div>
    </div>
  );
}

export function CheckRow({ done, onToggle, children, strike = true }: {
  done: boolean; onToggle: () => void; children: React.ReactNode; strike?: boolean;
}) {
  return (
    <label className={`check-row ${done && strike ? 'done' : ''}`}>
      <input type="checkbox" checked={done} onChange={onToggle} />
      <span className="check-box" aria-hidden>{done ? '✓' : ''}</span>
      <span className="check-text">{children}</span>
    </label>
  );
}

export function Empty({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="empty-state">
      <span aria-hidden>{icon}</span>
      <p>{text}</p>
    </div>
  );
}

interface BoundaryState { error: Error | null }
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode }, BoundaryState
> {
  state: BoundaryState = { error: null };
  static getDerivedStateFromError(error: Error): BoundaryState { return { error }; }
  componentDidCatch(error: Error) { console.error('Dincharya render error', error); }
  render() {
    if (!this.state.error) return this.props.children;
    const raw = (() => { try { return localStorage.getItem('dayline-state-v1'); } catch { return null; } })();
    const download = () => {
      const blob = new Blob([raw ?? ''], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'dincharya-recovery.json';
      a.click();
      URL.revokeObjectURL(a.href);
    };
    return (
      <main className="recovery">
        <span aria-hidden style={{ fontSize: 44 }}>🌧️</span>
        <h1>Something broke</h1>
        <p>Your data is still in this browser. Export a raw copy first, then reset if needed.</p>
        <div className="row wrap" style={{ justifyContent: 'center' }}>
          {raw && <button className="btn" onClick={download}>Export raw data</button>}
          <button className="btn ghost" onClick={() => window.location.reload()}>Reload</button>
          <button className="btn ghost" onClick={() => {
            if (window.confirm('Reset all Dincharya data in this browser? Export first if unsure.')) {
              try { localStorage.removeItem('dayline-state-v1'); } catch { /* ignore */ }
              window.location.reload();
            }
          }}>Reset data</button>
        </div>
        <p className="muted small">{this.state.error.message}</p>
      </main>
    );
  }
}
