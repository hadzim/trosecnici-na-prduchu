import { demolitionRefund, ITEMS, type Building } from './definitions';
import { itemIcon } from './icons';

/** Shared across all building inspectors, including towers and factories. */
export function demolitionControls(building: Building) {
  const refund = demolitionRefund(building);
  return `<div class="demolition-controls"><p class="section-hint">Z bourání získáš:</p><div class="demolition-refund">${refund.map((item) => `<span class="item-label">${itemIcon(item.kind)}${ITEMS[item.kind]} ${item.quantity}</span>`).join('') || '<span>Žádné suroviny.</span>'}</div>${building.kind === 'warehouse' && building.progress >= 1 ? '<p class="section-hint">Zásoby ze skladu zůstanou na zemi.</p>' : ''}<button id="demolish-building" class="person-stop demolish-button" data-building-id="${building.id}">Zbourat stavbu</button></div>`;
}
