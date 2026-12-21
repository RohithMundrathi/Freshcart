import { useEffect, useState } from 'react';
import { SERVICE } from '../data/catalog';
import { HOME } from '../data/home';
import { clock12, deliveryEta } from '../models/delivery';
import { useUIStore } from '../state';

/** The delivery time customers see (Home header, product page, cart header, share text), from the one rule in `deliveryEta`. Re-checked every minute so it turns at the cut-off. */
export function useDeliveryEta(): string {
  const mode = useUIStore((s) => s.service);
  const instant = useUIStore((s) => s.instant);
  const hours = useUIStore((s) => s.hours);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);
  const eta = deliveryEta({ mode, instant, hours }, now);
  switch (eta.kind) {
    case 'rain': return `${SERVICE.rain.eta} · Rain`;
    case 'opens': return HOME.opensEta(eta.at ? clock12(eta.at) : SERVICE.closed.reopens);
    case 'tomorrow': return HOME.tomorrowEta(eta.slot);
    case 'instant': return HOME.instantEta(eta.min, eta.max);
    default: return HOME.eta;
  }
}
