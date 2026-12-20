import React, { useState, useEffect, useRef } from 'react';
import { Icon } from './Icon.jsx';
import { Sheet, Chip, Switch, TextField, cx } from './primitives.jsx';
import { Button } from './commerce.jsx';
import { SORT_OPTIONS } from '../models/product.js';

/* 12 · Filter bottom sheet */
export const DEFAULT_FILTERS = { category: 'all', organic: false, inStock: false, minDiscount: 0, maxPrice: 200, sort: 'popular' };
export function countFilters(f) {
  return (f.category !== 'all') + !!f.organic + !!f.inStock + (f.minDiscount > 0) + (f.maxPrice < 200);
}
export function FilterSheet({ open, onClose, value = DEFAULT_FILTERS, onApply, categories = [], resultCount }) {
  const [f, setF] = useState(value);
  useEffect(() => { if (open) setF(value); }, [open]);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  return (
    <Sheet open={open} onClose={onClose} title="Filters"
      footer={<>
        <Button variant="secondary" onClick={() => setF({ ...DEFAULT_FILTERS, sort: f.sort })} style={{ flex: 1 }}>Reset</Button>
        <Button onClick={() => { onApply(f); onClose(); }} style={{ flex: 2 }}>Show results{resultCount != null ? ` (${resultCount(f)})` : ''}</Button>
      </>}>
      <div className="fk-filter__group">
        <div className="fk-filter__title">Sort by</div>
        <div className="fk-filter__chips">{SORT_OPTIONS.map((o) => <Chip key={o.value} soft active={f.sort === o.value} onClick={() => set('sort', o.value)}>{o.label}</Chip>)}</div>
      </div>
      <div className="fk-filter__group">
        <div className="fk-filter__title">Category</div>
        <div className="fk-filter__chips">
          <Chip soft active={f.category === 'all'} onClick={() => set('category', 'all')}>All</Chip>
          {categories.map((c) => <Chip key={c.id} soft active={f.category === c.id} onClick={() => set('category', c.id)}>{c.label}</Chip>)}
        </div>
      </div>
      <div className="fk-filter__group">
        <div className="fk-filter__title"><span>Max price</span><span className="fk-brand fk-num">{f.maxPrice >= 200 ? 'Any' : `Up to ₹${f.maxPrice}`}</span></div>
        <input className="fk-range" type="range" min="20" max="200" step="10" value={f.maxPrice} aria-label="Maximum price" onChange={(e) => set('maxPrice', +e.target.value)} />
      </div>
      <div className="fk-filter__group">
        <div className="fk-filter__title">Discount</div>
        <div className="fk-filter__chips">{[0, 10, 20, 25].map((d) => <Chip key={d} soft active={f.minDiscount === d} onClick={() => set('minDiscount', d)}>{d ? `${d}% or more` : 'Any'}</Chip>)}</div>
      </div>
      <div className="fk-filter__group">
        <div className="fk-check"><span><b style={{ fontWeight: 600 }}>Organic only</b><br /><span className="fk-t-body-sm fk-muted">Certified organic produce</span></span><Switch checked={f.organic} onChange={(v) => set('organic', v)} label="Organic only" /></div>
        <div className="fk-check"><span style={{ fontWeight: 600 }}>In stock</span><Switch checked={f.inStock} onChange={(v) => set('inStock', v)} label="In stock only" /></div>
      </div>
    </Sheet>
  );
}

/* 13 · Sort dropdown */
export function SortDropdown({ value, onChange, options = SORT_OPTIONS }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  const cur = options.find((o) => o.value === value) || options[0];
  return (
    <div className="fk-sort" ref={ref}>
      <button type="button" className="fk-sort__btn" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="sliders" size={16} />{cur.label}<Icon name={open ? 'chev-up' : 'chev-down'} size={16} />
      </button>
      {open && (
        <div className="fk-sort__menu" role="listbox" aria-label="Sort by">
          {options.map((o) => (
            <button key={o.value} type="button" role="option" aria-selected={o.value === value} className="fk-sort__opt" onClick={() => { onChange(o.value); setOpen(false); }}>
              {o.label}{o.value === value && <Icon name="check" size={18} strokeWidth={2.2} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* 14 · Coupon */
export function CouponInput({ applied, onApply, onRemove, offers = [], loading, error, savings }) {
  const [code, setCode] = useState('');
  if (applied) {
    return (
      <div className="fk-coupon-applied" role="status">
        <Icon name="percent" size={22} />
        <div style={{ flex: 1 }}>
          <div><strong>{applied.code}</strong> applied</div>
          <div className="fk-t-body-sm">{savings ? `You save ₹${savings}` : applied.title}</div>
        </div>
        <Button variant="ghost" size="sm" onClick={onRemove}>Remove</Button>
      </div>
    );
  }
  return (
    <div>
      <div className="fk-coupon">
        <div className={cx('fk-field', error && 'fk-field--error')} style={{ flex: 1 }}>
          <div className="fk-field__control">
            <Icon name="tag" size={20} style={{ color: 'var(--ink-muted)' }} />
            <input value={code} placeholder="Enter coupon code" aria-label="Coupon code" aria-invalid={!!error} autoCapitalize="characters" enterKeyHint="done"
              onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && code && onApply(code)} />
          </div>
        </div>
        <Button variant="tonal" onClick={() => onApply(code)} disabled={!code} loading={loading}>Apply</Button>
      </div>
      {error && <div className="fk-field__help" style={{ color: 'var(--error-ink)', marginTop: 6, display: 'flex', gap: 4, alignItems: 'center' }}><Icon name="alert" size={14} />{error}</div>}
      {offers.length > 0 && (
        <div className="fk-coupon-offers">
          {offers.map((o) => <button key={o.code} type="button" className="fk-coupon-offer" onClick={() => { setCode(o.code); onApply(o.code); }}><b>{o.code}</b>{o.title}</button>)}
        </div>
      )}
    </div>
  );
}

/* 15 · Delivery slot selector */
export function DeliverySlotSelector({ dates, date, onDate, slots, slot, onSlot, nowHour = 10 }) {
  return (
    <div>
      <div className="fk-dates" role="radiogroup" aria-label="Delivery date">
        {dates.map((d, i) => (
          <button key={d.id} type="button" className="fk-date" role="radio" aria-checked={date === d.id} aria-pressed={date === d.id} onClick={() => onDate(d.id)}>
            <span>{d.dow}</span><b className="fk-num">{d.day}</b><span>{i === 0 ? 'Today' : d.mon}</span>
          </button>
        ))}
      </div>
      <div className="fk-slots" role="radiogroup" aria-label="Time slot">
        {slots.map((s) => {
          const past = date === dates[0].id && s.cutoff <= nowHour;
          return (
            <button key={s.id} type="button" className="fk-slot" role="radio" aria-checked={slot === s.id} aria-pressed={slot === s.id} disabled={past} onClick={() => onSlot(s.id)}>
              <b>{s.label}</b><span>{past ? 'Unavailable' : s.note}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* 16 · Payment selection card */
const MONO_TONE = { brand: ['var(--brand-subtle)', 'var(--brand-ink)'], info: ['var(--info-subtle)', 'var(--info)'], neutral: ['var(--surface-sunken)', 'var(--ink)'] };
export function PaymentOption({ method: m, selected, onSelect }) {
  const tone = MONO_TONE[m.tone];
  return (
    <button type="button" role="radio" aria-checked={!!selected} className="fk-option" onClick={() => onSelect(m.id)}>
      <span className="fk-option__logo" style={tone ? { background: tone[0], color: tone[1] } : undefined}>
        {m.icon ? <Icon name={m.icon} size={22} /> : m.mono}
      </span>
      <span className="fk-option__main">
        <span className="fk-t-subtitle" style={{ display: 'block' }}>{m.label}</span>
        <span className="fk-t-body-sm fk-muted">{m.detail}</span>
      </span>
      <span className="fk-radio" />
    </button>
  );
}

/* 24 · Address card */
export function AddressCard({ address: a, selected, onSelect, onEdit, compact }) {
  return (
    <div role={onSelect ? 'radio' : undefined} aria-checked={onSelect ? !!selected : undefined} tabIndex={onSelect ? 0 : undefined}
      className="fk-option fk-addr" onClick={() => onSelect && onSelect(a.id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect && onSelect(a.id)} style={{ cursor: onSelect ? 'pointer' : 'default' }}>
      <span className="fk-option__logo" style={{ background: selected ? 'var(--brand-subtle)' : undefined, color: selected ? 'var(--brand-ink)' : undefined }}>
        <Icon name={a.tag === 'Work' ? 'briefcase' : 'home2'} size={22} />
      </span>
      <span className="fk-option__main">
        <span className="fk-addr__tag fk-t-subtitle">{a.tag}{selected && <span className="fk-badge fk-badge--organic fk-badge--sm" style={{ marginLeft: 6 }}>Default</span>}</span>
        <span className="fk-t-body-sm fk-muted" style={{ display: 'block', marginTop: 2 }}>{a.line1}, {a.line2}{compact ? '' : `, ${a.city}`}</span>
        {!compact && <span className="fk-t-caption fk-muted" style={{ display: 'block', marginTop: 4 }}>{a.name} · {a.phone}</span>}
      </span>
      {onEdit ? <button type="button" className="fk-link" onClick={(e) => { e.stopPropagation(); onEdit(a); }}>Edit</button> : onSelect && <span className="fk-radio" />}
    </div>
  );
}

/* 17 · Order status timeline */
export function OrderTimeline({ steps, current, times = [], horizontal, cancelled }) {
  return (
    <ol className={cx('fk-timeline', horizontal && 'fk-timeline--h')} style={{ listStyle: 'none', margin: 0, padding: 0 }} aria-label="Order progress">
      {steps.map((s, i) => {
        const state = cancelled ? (i === 0 ? 'done' : 'pending') : i < current || (i === current && current === steps.length - 1) ? 'done' : i === current ? 'current' : 'pending';
        return (
          <li key={s} className={cx('fk-tl', `fk-tl--${state}`)} aria-current={state === 'current' ? 'step' : undefined}>
            {i < steps.length - 1 && <span className="fk-tl__line" />}
            <span className="fk-tl__rail"><span className="fk-tl__dot">{state === 'done' ? <Icon name="check" size={16} strokeWidth={2.6} /> : state === 'current' ? <span style={{ width: 10, height: 10, borderRadius: 5, background: 'var(--brand)' }} /> : null}</span></span>
            <span className="fk-tl__body">
              <span className="fk-tl__title" style={{ display: 'block' }}>{s}</span>
              {!horizontal && <span className="fk-tl__time">{times[i] || (state === 'pending' ? 'Pending' : '')}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
