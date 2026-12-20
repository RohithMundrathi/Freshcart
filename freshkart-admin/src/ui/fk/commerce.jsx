import React, { useState, useRef, useEffect } from 'react';
import { Icon } from './Icon.jsx';
import { ProduceArt, cx } from './primitives.jsx';
import { formatINR, discountPct, unitLabel, stockState, stockText } from '../models/product.js';

/* 1–2 · Buttons */
export function Button({ variant = 'primary', size, block, loading, icon, iconRight, children, disabled, onClick, type = 'button', style, ariaLabel }) {
  return (
    <button type={type} className={cx('fk-btn', `fk-btn--${variant}`, size && `fk-btn--${size}`, block && 'fk-btn--block')}
      disabled={disabled || loading} onClick={onClick} style={style} aria-busy={loading || undefined} aria-label={ariaLabel}>
      {loading ? <span className="fk-btn__spinner" aria-hidden="true" /> : icon && <Icon name={icon} size={size === 'sm' ? 18 : 20} />}
      {children}
      {!loading && iconRight && <Icon name={iconRight} size={18} />}
    </button>
  );
}
export const PrimaryButton = (p) => <Button {...p} variant="primary" />;
export const SecondaryButton = (p) => <Button {...p} variant="secondary" />;

/* 6 · Price */
export function PriceTag({ price, mrp, unit, size, stacked }) {
  return (
    <span className={cx('fk-price', size === 'lg' && 'fk-price--lg')} style={stacked ? { flexDirection: 'column', gap: 0, alignItems: 'flex-start' } : undefined}>
      <span><span className="fk-price__now">{formatINR(price)}</span>{unit && <span className="fk-price__unit">/{unit}</span>}</span>
      {mrp > price && <span className="fk-price__mrp" aria-label={`Original price ${formatINR(mrp)}`}>{formatINR(mrp)}</span>}
    </span>
  );
}

/* 7 · Discount badge */
export function DiscountBadge({ percent, size }) {
  if (!percent) return null;
  return <span className={cx('fk-badge fk-badge--discount', size === 'sm' && 'fk-badge--sm')}>{percent}% OFF</span>;
}

/* 8 · Organic / Fresh badge */
export function OrganicBadge({ kind = 'organic', size }) {
  return (
    <span className={cx('fk-badge', kind === 'organic' ? 'fk-badge--organic' : 'fk-badge--fresh', size === 'sm' && 'fk-badge--sm')}>
      <Icon name={kind === 'organic' ? 'leaf' : 'sparkle'} size={size === 'sm' ? 11 : 12} strokeWidth={2.2} />
      {kind === 'organic' ? 'Organic' : 'Fresh'}
    </span>
  );
}

/* 23 · Rating */
export function Rating({ value, count, stars, size = 14, onChange, label }) {
  if (onChange) {
    return (
      <div className="fk-rating fk-rating--input" role="radiogroup" aria-label={label || 'Rating'}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`}
            className={cx('fk-rating__star', n > value && 'fk-rating__star--off')} onClick={() => onChange(n)}>
            <Icon name="star-fill" size={size} />
          </button>
        ))}
      </div>
    );
  }
  return (
    <span className="fk-rating" aria-label={`Rated ${value} out of 5${count ? `, ${count} reviews` : ''}`}>
      {stars ? (
        <span className="fk-rating__stars">{[1, 2, 3, 4, 5].map((n) => <Icon key={n} name="star-fill" size={size} className={cx('fk-rating__star', n > Math.round(value) && 'fk-rating__star--off')} />)}</span>
      ) : <Icon name="star-fill" size={size} className="fk-rating__star" />}
      <span className="fk-num">{value.toFixed(1)}</span>
      {count != null && <span className="fk-rating__count">({count >= 1000 ? (count / 1000).toFixed(1) + 'k' : count})</span>}
    </span>
  );
}

/* 9 · Quantity stepper */
export function QuantityStepper({ value, onChange, min = 0, max = 20, size, variant, label = 'Quantity' }) {
  const [pop, setPop] = useState(0);
  const set = (v) => { onChange(Math.max(min, Math.min(max, v))); setPop((p) => p + 1); };
  return (
    <div className={cx('fk-stepper', variant === 'outline' && 'fk-stepper--outline', size === 'lg' && 'fk-stepper--lg')} role="group" aria-label={label}>
      <button type="button" aria-label={value - 1 <= 0 && min === 0 ? 'Remove' : 'Decrease'} onClick={() => set(value - 1)} disabled={value <= min}>
        <Icon name={value === 1 && min === 0 ? 'trash' : 'minus'} size={size === 'lg' ? 20 : 16} strokeWidth={2.2} />
      </button>
      <span key={pop} className={cx('fk-stepper__value', pop && 'fk-pop')} aria-live="polite">{value}</span>
      <button type="button" aria-label="Increase" onClick={() => set(value + 1)} disabled={value >= max}>
        <Icon name="plus" size={size === 'lg' ? 20 : 16} strokeWidth={2.2} />
      </button>
    </div>
  );
}

/* 3 · Product card */
export function ProductCard({ product: p, qty = 0, onQtyChange, onOpen, wished, onWish, width }) {
  const off = discountPct(p);
  const stock = stockState(p);
  return (
    <article className={cx('fk-pcard', stock === 'out' && 'fk-pcard--out')} style={width ? { width, flexShrink: 0 } : undefined} aria-label={p.name}>
      <div className="fk-pcard__media" onClick={() => onOpen && onOpen(p)}>
        <ProduceArt art={p.art} tint={p.tint} label={p.name} />
        <div className="fk-pcard__badges">
          {off > 0 && <DiscountBadge percent={off} size="sm" />}
          {p.organic ? <OrganicBadge size="sm" /> : p.fresh && <OrganicBadge kind="fresh" size="sm" />}
        </div>
      </div>
      {onWish && (
        <button type="button" className="fk-pcard__wish" aria-pressed={!!wished} aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'} onClick={() => onWish(p)}>
          <Icon name={wished ? 'heart-fill' : 'heart'} size={20} />
        </button>
      )}
      <div className="fk-pcard__body">
        <button type="button" className="fk-pcard__name" onClick={() => onOpen && onOpen(p)}>{p.name}</button>
        <div className="fk-pcard__meta">
          <Rating value={p.rating} count={p.reviews} size={12} />
          <span className={cx(stock === 'low' && 'fk-pcard__stock--low', stock === 'out' && 'fk-pcard__stock--out')}>{stock === 'in' ? unitLabel(p) : stockText(p)}</span>
        </div>
        <div className="fk-pcard__foot">
          <PriceTag price={p.price} mrp={p.mrp} unit={unitLabel(p)} stacked />
          {qty > 0 ? (
            <QuantityStepper value={qty} onChange={(v) => onQtyChange(p, v)} max={Math.max(1, p.stock)} label={`${p.name} quantity`} />
          ) : (
            <button type="button" className="fk-addbtn" disabled={stock === 'out'} onClick={() => onQtyChange && onQtyChange(p, 1)} aria-label={`Add ${p.name} to cart`}>
              {stock === 'out' ? 'Sold out' : <><Icon name="plus" size={16} strokeWidth={2.4} />Add</>}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

/** Horizontal product row (cart, wishlist, related). */
export function ProductRow({ product: p, qty, onQtyChange, onOpen, children, meta }) {
  return (
    <div className="fk-prow">
      <button type="button" onClick={() => onOpen && onOpen(p)} aria-label={`Open ${p.name}`}><ProduceArt art={p.art} tint={p.tint} /></button>
      <div className="fk-prow__body">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <span className="fk-t-subtitle" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
          {meta}
        </div>
        <PriceTag price={p.price} mrp={p.mrp} unit={unitLabel(p)} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 2 }}>
          {children}
          {qty != null && <QuantityStepper value={qty} onChange={(v) => onQtyChange(p, v)} variant="outline" label={`${p.name} quantity`} />}
        </div>
      </div>
    </div>
  );
}

/* 4 · Category card */
export function CategoryCard({ label, art, tint, active, onClick }) {
  return (
    <button type="button" className="fk-cat" aria-pressed={!!active} onClick={onClick}>
      <span className="fk-cat__img"><ProduceArt art={art} tint={tint} round /></span>
      <span className="fk-cat__label">{label}</span>
    </button>
  );
}

/* 5 · Search */
export function SearchBar({ value, onChange, placeholder = 'Search vegetables, fruits, groceries', onFilter, filterCount, suggestions, onPick, onSubmit, autoFocus, onFocus }) {
  const [focus, setFocus] = useState(false);
  const show = focus && suggestions && suggestions.length > 0 && value;
  return (
    <div className="fk-search__wrap">
      <div className="fk-search">
        <label className="fk-search__box">
          <Icon name="search" size={20} />
          <input type="search" value={value} placeholder={placeholder} aria-label="Search products" autoFocus={autoFocus} enterKeyHint="search"
            onChange={(e) => onChange(e.target.value)} onFocus={() => { setFocus(true); onFocus && onFocus(); }} onBlur={() => setTimeout(() => setFocus(false), 150)}
            onKeyDown={(e) => e.key === 'Enter' && onSubmit && onSubmit(value)} />
          {value ? <button type="button" className="fk-iconbtn fk-iconbtn--sm" aria-label="Clear search" onClick={() => onChange('')}><Icon name="x" size={18} /></button>
            : <span className="fk-iconbtn fk-iconbtn--sm" aria-hidden="true"><Icon name="mic" size={18} /></span>}
        </label>
        {onFilter && (
          <button type="button" className="fk-search__filter" aria-label="Filters" onClick={onFilter}>
            <Icon name="sliders" size={20} />
            {filterCount > 0 && <span className="fk-nav__badge" style={{ top: -4, right: -4, boxShadow: '0 0 0 2px var(--bg)' }}>{filterCount}</span>}
          </button>
        )}
      </div>
      {show && (
        <div className="fk-suggest" role="listbox">
          {suggestions.map((s) => (
            <button key={s.id} type="button" role="option" className="fk-suggest__item" onMouseDown={(e) => e.preventDefault()} onClick={() => onPick && onPick(s)}>
              <ProduceArt art={s.art} tint={s.tint} />
              <span style={{ flex: 1 }}>{s.name}</span>
              <span className="fk-t-caption fk-muted">{formatINR(s.price)}/{unitLabel(s)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* 11 · Location selector */
export function LocationSelector({ label = 'Deliver to', address, eta, tone, onClick }) {
  return (
    <button type="button" className={cx('fk-loc', tone && `fk-loc--${tone}`)} onClick={onClick} aria-label={`${label} ${address}. Change address`}>
      <span className="fk-loc__pin"><Icon name="pin" size={18} /></span>
      <span className="fk-loc__text">
        <span className="fk-loc__label">{label}{eta && <> · <b style={{ color: 'var(--brand)' }}>{eta}</b></>}</span>
        <span className="fk-loc__addr"><span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{address}</span><Icon name="chev-down" size={16} /></span>
      </span>
    </button>
  );
}

/* 22 · Image carousel */
export function ImageCarousel({ slides, onIndex }) {
  const ref = useRef(null);
  const [i, setI] = useState(0);
  const onScroll = () => {
    const el = ref.current; if (!el) return;
    const n = Math.round(el.scrollLeft / el.clientWidth);
    if (n !== i) { setI(n); onIndex && onIndex(n); }
  };
  const go = (n) => ref.current && ref.current.scrollTo({ left: n * ref.current.clientWidth, behavior: 'smooth' });
  return (
    <div className="fk-carousel">
      <div className="fk-carousel__track" ref={ref} onScroll={onScroll} aria-roledescription="carousel">
        {slides.map((s, n) => (
          <div className="fk-carousel__slide" key={n} aria-label={`Image ${n + 1} of ${slides.length}`}>
            <ProduceArt art={s.art} tint={s.tint} style={s.scale ? { '--s': s.scale } : undefined} label={s.label} />
          </div>
        ))}
      </div>
      <div className="fk-dots">{slides.map((_, n) => <button key={n} type="button" aria-label={`Show image ${n + 1}`} aria-current={n === i} onClick={() => go(n)} />)}</div>
    </div>
  );
}

/* 25 · Floating cart summary */
export function FloatingCartSummary({ count, total, items = [], onClick, cta = 'View cart' }) {
  if (!count) return null;
  return (
    <button type="button" className="fk-fcart" onClick={onClick} aria-label={`${count} items, ${formatINR(total)}. ${cta}`}>
      <span className="fk-fcart__thumbs">{items.slice(0, 3).map((p) => <ProduceArt key={p.id} art={p.art} tint={p.tint} />)}</span>
      <span className="fk-fcart__info"><small>{count} item{count > 1 ? 's' : ''}</small><b className="fk-num">{formatINR(total)}</b></span>
      <span className="fk-fcart__cta">{cta}<Icon name="chev-right" size={16} strokeWidth={2.2} /></span>
    </button>
  );
}
