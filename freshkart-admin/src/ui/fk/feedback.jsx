import React from 'react';
import { Icon } from './Icon.jsx';
import { cx } from './primitives.jsx';
import { Button } from './commerce.jsx';
import { ART } from '../data/art.js';

/* 18 · Empty state */
export function EmptyState({ art = 'basket', icon, title, message, action, onAction, secondary, onSecondary }) {
  return (
    <div className="fk-empty">
      <div className="fk-empty__art">
        <span dangerouslySetInnerHTML={{ __html: ART[art] }} />
        {icon && <span className="fk-empty__icon"><Icon name={icon} size={22} /></span>}
      </div>
      <h4>{title}</h4>
      <p>{message}</p>
      {action && <Button onClick={onAction}>{action}</Button>}
      {secondary && <Button variant="ghost" onClick={onSecondary}>{secondary}</Button>}
    </div>
  );
}

/* 19 · Loading skeleton */
export function Skeleton({ variant = 'line', width, height, count = 1, style }) {
  if (variant === 'card') {
    return (
      <div className="fk-pcard" aria-hidden="true">
        <div className="fk-skel" style={{ aspectRatio: '1 / 0.86', borderRadius: 12 }} />
        <div style={{ padding: '0 4px 4px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="fk-skel" style={{ height: 14, width: '70%' }} />
          <div className="fk-skel" style={{ height: 10, width: '45%' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
            <div className="fk-skel" style={{ height: 18, width: 48 }} /><div className="fk-skel" style={{ height: 36, width: 64 }} />
          </div>
        </div>
      </div>
    );
  }
  if (variant === 'row') {
    return (
      <div className="fk-prow" aria-hidden="true">
        <div className="fk-skel" style={{ width: 76, height: 76, borderRadius: 12 }} />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="fk-skel" style={{ height: 14, width: '60%' }} /><div className="fk-skel" style={{ height: 12, width: '35%' }} /><div className="fk-skel" style={{ height: 28, width: '45%' }} />
        </div>
      </div>
    );
  }
  if (variant === 'circle') return <div className="fk-skel" aria-hidden="true" style={{ width: width || 64, height: width || 64, borderRadius: '50%', ...style }} />;
  return (
    <div aria-hidden="true" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {Array.from({ length: count }).map((_, i) => <div key={i} className="fk-skel" style={{ height: height || 12, width: i === count - 1 && count > 1 ? '60%' : width || '100%', ...style }} />)}
    </div>
  );
}

/* 20 · Toast */
const TOAST_ICON = { success: 'check', warning: 'alert', error: 'alert', info: 'info' };
export function Toast({ type = 'success', message, detail, onClose, action, onAction }) {
  return (
    <div className={cx('fk-toast', `fk-toast--${type}`)} role={type === 'error' ? 'alert' : 'status'}>
      <span className="fk-toast__icon"><Icon name={TOAST_ICON[type]} size={18} strokeWidth={2.2} /></span>
      <span className="fk-toast__msg">{message}{detail && <small>{detail}</small>}</span>
      {action && <button type="button" className="fk-link" onClick={onAction}>{action}</button>}
      {onClose && <button type="button" className="fk-iconbtn fk-iconbtn--sm" aria-label="Dismiss" onClick={onClose}><Icon name="x" size={16} /></button>}
    </div>
  );
}
export function ToastHost({ toasts, onDismiss }) {
  return <div className="fk-toasts" aria-live="polite">{toasts.map((t) => <Toast key={t.id} {...t} onClose={() => onDismiss(t.id)} />)}</div>;
}

/* 21 · Confirmation dialog */
export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'default', icon, onConfirm, onCancel, loading }) {
  if (!open) return null;
  return (
    <div className="fk-layer" role="alertdialog" aria-modal="true" aria-label={title} onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
      <div className="fk-scrim" onClick={onCancel} />
      <div className={cx('fk-dialog', tone === 'danger' && 'fk-dialog--danger')}>
        <div className="fk-dialog__icon"><Icon name={icon || (tone === 'danger' ? 'trash' : 'help')} size={26} /></div>
        <h2 className="fk-t-title" style={{ margin: '0 0 6px' }}>{title}</h2>
        <p className="fk-t-body fk-muted" style={{ margin: 0 }}>{message}</p>
        <div className="fk-dialog__actions">
          <Button variant="secondary" onClick={onCancel}>{cancelLabel}</Button>
          <Button variant={tone === 'danger' ? 'destructive' : 'primary'} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}

/* 10 · Bottom navigation */
export function BottomNav({ items, active, onChange, badges = {} }) {
  return (
    <nav className="fk-nav" aria-label="Main">
      {items.map((t) => (
        <button key={t.id} type="button" className="fk-nav__item" aria-current={active === t.id ? 'page' : undefined} onClick={() => onChange(t.id)}>
          <span className="fk-nav__icon">
            <Icon name={t.icon} size={22} strokeWidth={active === t.id ? 2.1 : 1.75} />
            {badges[t.id] > 0 && <span className="fk-nav__badge" aria-label={`${badges[t.id]} items`}>{badges[t.id]}</span>}
          </span>
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
