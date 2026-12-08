import type { IslandScene } from './game';
import { itemIcon } from './icons';
import { inventoryTotals } from './inventory';
import type { View } from './panel-state';
import { ITEMS } from './settlement';
import { type World } from './world';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
export function createInventoryPanel(context: {
  scene: IslandScene;
  view: View;
  world: World;
  seed: number;
  icons: Record<string, string>;
}) {
  function renderInventory() {
    const totals = inventoryTotals(
      context.scene.people,
      context.scene.settlement.storages,
      context.scene.deathSites,
      context.scene.settlement.buildings,
    );
    const stamp = JSON.stringify(totals);
    if (
      context.view.kind === 'inventory' &&
      document.querySelector<HTMLElement>('#inventory-panel')?.dataset.stamp === stamp
    )
      return;
    context.view = { kind: 'inventory' };
    const kinds = [...new Set([...Object.keys(ITEMS), ...Object.keys(totals)])];
    const count = Object.values(totals).reduce((sum, item) => sum + item.total, 0);
    $('#context-content').innerHTML =
      `<section id="inventory-panel"><h2>Inventář</h2><p class="section-hint">Předměty v rukou a brašnách, na těle, ve skladech a na zemi včetně rozestavěných staveb.</p><p class="inventory-total">Celkem <strong id="inventory-total">${count}</strong> ks</p><div class="inventory-grid">${kinds
        .map((kind) => {
          const item = totals[kind] ?? { hands: 0, equipped: 0, storage: 0, ground: 0, total: 0 };
          const detail = `V rukou a brašnách: ${item.hands} · Na těle: ${item.equipped} · Ve skladech: ${item.storage} · Na zemi: ${item.ground}`;
          return `<div class="inventory-entry${item.total ? '' : ' is-empty'}" data-item="${kind}" title="${detail}">${itemIcon(kind)}<span>${ITEMS[kind] ?? kind}</span><strong aria-label="${ITEMS[kind] ?? kind}: ${item.total}">${item.total}</strong></div>`;
        })
        .join('')}</div></section>`;
    $('#inventory-panel').dataset.stamp = stamp;
  }
  return { renderInventory };
}
