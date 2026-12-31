import type { IslandScene } from './game';
import { MAX_RESERVE_TARGET } from './economy';
import { itemIcon } from './icons';
import { inventoryTotals } from './inventory';
import type { View } from './panel-state';
import { ITEMS } from './settlement';
import { RESOURCE_KINDS } from './item-types';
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
    const available = Object.keys(ITEMS).filter((kind) =>
      context.scene.settlement.allowsItem(kind),
    );
    const kinds = [...new Set([...available, ...Object.keys(totals)])];
    const count = Object.values(totals).reduce((sum, item) => sum + item.total, 0);
    $('#context-content').innerHTML =
      `<section id="inventory-panel"><div class="inventory-heading"><h2>Inventář</h2><button type="button" id="open-reserves">Cíle zásob</button></div><p class="section-hint">Předměty v rukou a brašnách, na těle, ve skladech a na zemi včetně rozestavěných staveb.</p><p class="inventory-total">Celkem <strong id="inventory-total">${count}</strong> ks</p><div class="inventory-grid">${kinds
        .map((kind) => {
          const item = totals[kind] ?? { hands: 0, equipped: 0, storage: 0, ground: 0, total: 0 };
          const detail = `V rukou a brašnách: ${item.hands} · Na těle: ${item.equipped} · Ve skladech: ${item.storage} · Na zemi: ${item.ground}`;
          return `<div class="inventory-entry${item.total ? '' : ' is-empty'}" data-item="${kind}" title="${detail}">${itemIcon(kind)}<span>${ITEMS[kind] ?? kind}</span><strong aria-label="${ITEMS[kind] ?? kind}: ${item.total}">${item.total}</strong></div>`;
        })
        .join('')}</div></section>`;
    $('#inventory-panel').dataset.stamp = stamp;
  }
  function renderReserves() {
    context.view = { kind: 'reserves' };
    if (!document.querySelector('#reserve-panel')) {
      $('#context-content').innerHTML = `<section id="reserve-panel"><h2>Zásoby</h2>
        <p class="section-hint">Automatika doplňuje zásoby po stavbách a výrobnách. Nula vypne doplňování dané suroviny.</p>
        <table class="reserve-table"><thead><tr><th scope="col">Surovina</th><th scope="col">Ve skladech</th><th scope="col">Cíl</th></tr></thead><tbody>${RESOURCE_KINDS.map(
          (kind) =>
            `<tr><th scope="row"><span class="item-label">${itemIcon(kind)}${ITEMS[kind]}</span></th><td><output aria-live="off" data-reserve-stock="${kind}"></output></td><td><input data-reserve-target="${kind}" type="number" min="0" max="${MAX_RESERVE_TARGET}" step="1" aria-label="Cíl zásob · ${ITEMS[kind]}"></td></tr>`,
        ).join('')}</tbody></table>
        <button id="open-inventory" type="button" class="person-stop">Celkový inventář</button>
        </section>`;
    }
    const settlement = context.scene.settlement;
    const stock = settlement.warehouseStock;
    for (const kind of RESOURCE_KINDS) {
      const amount = String(stock[kind] ?? 0);
      const output = $(`[data-reserve-stock="${kind}"]`);
      if (output.textContent !== amount) output.textContent = amount;
      const input = $<HTMLInputElement>(`[data-reserve-target="${kind}"]`);
      if (input !== document.activeElement)
        input.value = String(settlement.reserveTargets[kind] ?? 0);
    }
  }
  return { renderInventory, renderReserves };
}
