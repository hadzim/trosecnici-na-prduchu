import { demolitionRefund, ITEMS, type Building } from './definitions';
import { itemIcon } from './icons';

/** Shared across all building inspectors, including towers and factories. */
export function demolitionControls(building: Building, compact = false) {
  const refund = demolitionRefund(building);
  if (compact) {
    const summary = refund.map((item) => `${ITEMS[item.kind]} ${item.quantity}`).join(', ');
    return `<button id="demolish-building" class="person-stop demolish-button" data-building-id="${building.id}" title="Z bourání získáš: ${summary}">Zbourat stavbu</button>`;
  }
  return `<div class="demolition-controls"><p class="section-hint">Z bourání získáš:</p><div class="demolition-refund">${refund.map((item) => `<span class="item-label">${itemIcon(item.kind)}${ITEMS[item.kind]} ${item.quantity}</span>`).join('') || '<span>Žádné suroviny.</span>'}</div>${(building.kind === 'warehouse' || building.kind === 'pantry') && building.progress >= 1 ? '<p class="section-hint">Zásoby ze skladu zůstanou na zemi.</p>' : ''}<button id="demolish-building" class="person-stop demolish-button" data-building-id="${building.id}">Zbourat stavbu</button></div>`;
}
