// Service-condition widgets: rain mode and shop closed.
import React, { useMemo } from 'react';
import { Icon } from './Icon.jsx';
import { cx } from './primitives.jsx';

/** Falling-rain layer. Absolutely fills its positioned parent; decorative only. */
export function RainEffect({ drops = 22, speed = 1, opacity = 0.55, color = 'var(--on-rain)', angle = 12 }) {
  const list = useMemo(() => Array.from({ length: drops }, (_, i) => {
    const r = (n) => ((Math.sin(i * 9301 + n * 49297) + 1) / 2); // deterministic pseudo-random
    return { left: r(1) * 104 - 2, delay: -r(2) * 1.2, dur: (0.55 + r(3) * 0.45) / speed, len: 10 + r(4) * 12, o: 0.45 + r(5) * 0.55 };
  }), [drops, speed]);
  return (
    <span className="fk-rain" aria-hidden="true" style={{ '--fk-rain-angle': `${angle}deg`, opacity }}>
      {list.map((d, i) => (
        <i key={i} style={{ left: `${d.left}%`, height: d.len, animationDelay: `${d.delay}s`, animationDuration: `${d.dur}s`, opacity: d.o, background: color }} />
      ))}
    </span>
  );
}

const DEFAULTS = {
  rain: { icon: 'rain', title: 'Rain mode is on', message: 'Deliveries may take a little longer. Stay dry — we’ve got this.' },
  closed: { icon: 'moon', title: 'We’re closed right now', message: 'Opens at 6:00 AM. Pre-order now for the first morning slot.' },
};

/**
 * Banner (Home) or note (cart, checkout, tracking) announcing a service condition.
 * mode: 'rain' | 'closed'; variant: 'banner' | 'note'.
 */
export function ServiceBanner({ mode = 'rain', variant = 'banner', title, message, meta, action, onAction, onClick, animated = true }) {
  const d = DEFAULTS[mode];
  if (variant === 'note') {
    return (
      <div className={cx('fk-svc-note', `fk-svc-note--${mode}`)} role="status">
        <Icon name={d.icon} size={18} />
        <span style={{ flex: 1 }}>{title && <b>{title} </b>}{message}</span>
        {meta && <span className="fk-svc-note__meta fk-num">{meta}</span>}
      </div>
    );
  }
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} className={cx('fk-svc', `fk-svc--${mode}`)} onClick={onClick} role={onClick ? undefined : 'status'}>
      {mode === 'rain' && animated && <RainEffect drops={26} opacity={0.35} />}
      {mode === 'closed' && <span className="fk-svc__stars" aria-hidden="true"><i /><i /><i /><i /></span>}
      <span className="fk-svc__icon"><Icon name={d.icon} size={22} /></span>
      <span className="fk-svc__body">
        <span className="fk-svc__title">{title || d.title}</span>
        <span className="fk-svc__msg">{message || d.message}</span>
        {meta && <span className="fk-svc__meta fk-num">{meta}</span>}
      </span>
      {action && (
        <span className="fk-svc__cta" onClick={onAction ? (e) => { e.stopPropagation(); onAction(); } : undefined} role={onAction ? 'button' : undefined}>
          {action}<Icon name="chev-right" size={16} strokeWidth={2.2} />
        </span>
      )}
    </Tag>
  );
}
