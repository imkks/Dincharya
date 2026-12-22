import React from 'react';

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
    <div className="bar" role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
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
    <div className="ring" style={{ width: size, height: size }}>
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
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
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
