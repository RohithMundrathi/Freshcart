import React, { useRef, useEffect, useState } from 'react';
import { Icon } from './Icon.jsx';
import { ART, LOGO_MARK } from '../data/art.js';

const cx = (...a) => a.filter(Boolean).join(' ');
export { cx };

/** Produce illustration on a tinted tile. */
export function ProduceArt({ art, tint = 'neutral', size, round, className, style, label }) {
  const s = size ? { width: size, height: size, ...style } : style;
  return (
    <div className={cx('fk-art', tint !== 'neutral' && `fk-art--${tint}`, round && 'fk-art--round', className)} style={s} role={label ? 'img' : undefined} aria-label={label}>
      <span dangerouslySetInnerHTML={{ __html: ART[art] || '' }} />
    </div>
  );
}

/** FreshKart mark + optional wordmark. */
export function Logo({ size = 40, wordmark = true, tagline, inverse }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.28 }}>
      <span style={{ width: size, height: size, display: 'block' }} dangerouslySetInnerHTML={{ __html: LOGO_MARK.replace('<svg ', `<svg width="${size}" height="${size}" `) }} />
      {wordmark && (
        <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
          <span style={{ fontSize: size * 0.62, fontWeight: 800, letterSpacing: '-0.03em', color: inverse ? 'var(--on-brand)' : 'var(--ink)' }}>
            Fresh<span style={{ color: inverse ? 'var(--on-brand)' : 'var(--brand)' }}>Kart</span>
          </span>
          {tagline && <span style={{ fontSize: Math.max(11, size * 0.26), fontWeight: 500, color: 'var(--ink-muted)', marginTop: 4 }}>{tagline}</span>}
        </span>
      )}
    </div>
  );
}

export function Avatar({ name = '', size = 40 }) {
  const initials = name.split(' ').map((w) => w[0]).slice(0, 2).join('');
  return <span className="fk-avatar" style={{ width: size, height: size, fontSize: size * 0.38 }} aria-label={name}>{initials}</span>;
}

export function IconButton({ icon, label, onClick, variant, round, size, dot, badge, iconSize = 22, style }) {
  return (
    <button type="button" className={cx('fk-iconbtn', variant && `fk-iconbtn--${variant}`, round && 'fk-iconbtn--round', size === 'sm' && 'fk-iconbtn--sm')} aria-label={label} onClick={onClick} style={style}>
      <Icon name={icon} size={iconSize} />
      {dot && <span className="fk-dot" />}
      {badge > 0 && <span className="fk-nav__badge" style={{ top: 2, right: 0 }}>{badge}</span>}
    </button>
  );
}

export function Chip({ children, active, onClick, icon, soft, count }) {
  return (
    <button type="button" className={cx('fk-chip', soft && 'fk-chip--soft')} aria-pressed={!!active} onClick={onClick}>
      {icon && <Icon name={icon} size={16} />}{children}{count != null && <span className="fk-muted" style={{ fontWeight: 500 }}>{count}</span>}
    </button>
  );
}

export function TextField({ label, value, onChange, placeholder, prefix, icon, type = 'text', inputMode, help, error, autoFocus, maxLength, name, autoComplete, enterKeyHint, onEnter }) {
  const id = useRef('fk-f-' + Math.random().toString(36).slice(2, 8)).current;
  return (
    <div className={cx('fk-field', error && 'fk-field--error')}>
      {label && <label className="fk-field__label" htmlFor={id}>{label}</label>}
      <div className="fk-field__control">
        {icon && <Icon name={icon} size={20} style={{ color: 'var(--ink-muted)' }} />}
        {prefix && <span className="fk-field__prefix">{prefix}</span>}
        <input id={id} name={name} type={type} inputMode={inputMode} value={value} placeholder={placeholder} autoFocus={autoFocus} maxLength={maxLength}
          autoComplete={autoComplete} enterKeyHint={enterKeyHint} aria-invalid={!!error} aria-describedby={help || error ? id + '-h' : undefined}
          onChange={(e) => onChange && onChange(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onEnter && onEnter()} />
      </div>
      {(error || help) && <span className="fk-field__help" id={id + '-h'}>{error || help}</span>}
    </div>
  );
}

export function OtpInput({ length = 4, value = '', onChange, autoFocus }) {
  const refs = useRef([]);
  useEffect(() => { if (autoFocus) refs.current[0]?.focus(); }, []);
  const set = (i, ch) => {
    const d = ch.replace(/\D/g, '');
    const arr = value.padEnd(length, ' ').split('');
    if (d.length > 1) { onChange(d.slice(0, length)); refs.current[Math.min(d.length, length) - 1]?.focus(); return; }
    arr[i] = d || ' ';
    onChange(arr.join('').trimEnd().replace(/ /g, ''));
    if (d && i < length - 1) refs.current[i + 1]?.focus();
  };
  return (
    <div className="fk-otp" role="group" aria-label="One-time password">
      {Array.from({ length }).map((_, i) => (
        <input key={i} ref={(el) => (refs.current[i] = el)} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={length}
          aria-label={`Digit ${i + 1}`} value={value[i] || ''} onChange={(e) => set(i, e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Backspace' && !value[i] && i > 0) refs.current[i - 1]?.focus(); }} />
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label }) {
  return <button type="button" role="switch" aria-checked={!!checked} aria-label={label} className="fk-switch" onClick={() => onChange(!checked)} />;
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="fk-tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}>
          {t.label}{t.count != null && <span className="fk-tabs__count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function AppBar({ title, onBack, actions, surface, center, children }) {
  return (
    <header className={cx('fk-appbar', surface && 'fk-appbar--surface')}>
      {onBack && <IconButton icon="chev-left" label="Back" onClick={onBack} />}
      {children || <h1 className={cx('fk-appbar__title', center && 'fk-appbar__title--center')} style={{ margin: 0, paddingLeft: onBack ? 0 : 8 }}>{title}</h1>}
      {actions}
    </header>
  );
}

export function SectionHeader({ title, action, onAction }) {
  return (
    <div className="fk-section__head">
      <h3>{title}</h3>
      {action && <button type="button" className="fk-link" onClick={onAction}>{action}<Icon name="chev-right" size={16} /></button>}
    </div>
  );
}

/** Bottom sheet; renders inside the nearest positioned screen host. */
export function Sheet({ open, onClose, title, children, footer }) {
  const [shown, setShown] = useState(open);
  useEffect(() => { if (open) setShown(true); else setShown(false); }, [open]);
  if (!shown) return null;
  return (
    <div className="fk-layer" role="dialog" aria-modal="true" aria-label={title} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="fk-scrim" onClick={onClose} />
      <div className="fk-sheet">
        <div className="fk-sheet__grab" />
        {title && <div className="fk-sheet__head"><h2 className="fk-t-title" style={{ margin: 0 }}>{title}</h2><IconButton icon="x" label="Close" onClick={onClose} /></div>}
        <div className="fk-sheet__body">{children}</div>
        {footer && <div className="fk-sheet__foot">{footer}</div>}
      </div>
    </div>
  );
}

/** Device shell with status bar + safe areas. width: 360 | 390 | 430. */
export function PhoneFrame({ width = 390, height = 844, theme = 'light', bare, platform = 'ios', children }) {
  const safeTop = platform === 'ios' ? 47 : 32, safeBottom = platform === 'ios' ? 24 : 12;
  return (
    <div className={cx('fk-root fk-phone', bare && 'fk-phone--bare')} data-theme={theme}>
      <div className="fk-phone__screen" style={{ width, height, '--fk-safe-top': safeTop + 'px', '--fk-safe-bottom': safeBottom + 'px' }}>
        <div className="fk-status">
          <span className="fk-num">9:41</span>
          {platform === 'ios' && <span className="fk-status__island" />}
          <span className="fk-status__icons" aria-hidden="true">
            <svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor"/><rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor"/><rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor"/></svg>
            <svg width="26" height="12" viewBox="0 0 26 12"><rect x=".5" y=".5" width="22" height="11" rx="3.5" stroke="currentColor" opacity=".4" fill="none"/><rect x="2" y="2" width="17" height="8" rx="2" fill="currentColor"/><rect x="24" y="4" width="1.5" height="4" rx=".75" fill="currentColor" opacity=".4"/></svg>
          </span>
        </div>
        {children}
        {platform === 'ios' && <div className="fk-home-ind" />}
      </div>
    </div>
  );
}
