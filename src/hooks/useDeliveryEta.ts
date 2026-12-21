import { SERVICE } from '../data/catalog';
import { HOME } from '../data/home';
import { useUI } from '../state';

/** The delivery time customers see (Home header, product page, share text): rain, closed, the admin's instant window, or the default. */
export function useDeliveryEta(): string {
  const ui = useUI();
  if (ui.raining) return `${SERVICE.rain.eta} · Rain`;
  if (ui.closed) return `Opens ${SERVICE.closed.reopens}`;
  return ui.instant ? HOME.instantEta(ui.instant.min, ui.instant.max) : HOME.eta;
}
