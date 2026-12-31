import { demolitionControls } from './demolition-controls';
import type { IslandScene } from './game';
import { formatDuration } from './game-time';
import { buildingIcon, itemIcon } from './icons';
import type { View } from './panel-state';
import { FOUNDRY_ORDER_BATCH, RECIPES, factoryInputs, isFactory } from './production';
import { BUILDING_NAMES, ITEMS, type Building } from './settlement';
import { type World } from './world';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
export function createFactoryPanel(context: {
  scene: IslandScene;
  view: View;
  world: World;
  seed: number;
  icons: Record<string, string>;
}) {
  function productionQueueText(building: Building) {
    const jobs = building.production ?? [];
    if (!jobs.length) return 'Čeká na suroviny nebo zadání výroby.';
    const active = jobs.find((job) => !job.waiting),
      parts: string[] = [];
    if (active) parts.push(`${ITEMS[active.item]} · ${formatDuration(active.remaining)}`);
    const queued = new Map<string, number>();
    for (const job of jobs)
      if (job !== active) queued.set(job.item, (queued.get(job.item) ?? 0) + 1);
    if (queued.size)
      parts.push(`Ve frontě: ${[...queued].map(([item, n]) => `${n}× ${ITEMS[item]}`).join(', ')}`);
    if (jobs.some((job) => job.waiting)) parts.push('Čeká na suroviny.');
    return parts.join(' · ');
  }
  function productionControls(building: Building, item: string) {
    const count = building.production?.filter((job) => job.item === item).length ?? 0;
    const ready = context.scene.settlement.canProduce(building.id, item);
    const tooltip = ready ? 'Vyrobit' : 'Vyrobit až to půjde. Čeká na suroviny.';
    const batch = building.kind === 'foundry';
    const batchReady =
      batch && context.scene.settlement.canProduce(building.id, item, FOUNDRY_ORDER_BATCH);
    const batchButton = batch
      ? `<button class="production-button production-plus production-batch${batchReady ? '' : ' is-waiting'}" data-produce-batch="${item}" data-factory="${building.id}" aria-label="Přidat ${FOUNDRY_ORDER_BATCH} objednávek: ${ITEMS[item]}" title="Objednat ${FOUNDRY_ORDER_BATCH} kusů${batchReady ? '.' : '. Kusy bez surovin počkají ve frontě.'}">+${FOUNDRY_ORDER_BATCH}</button>`
      : '';
    return `<div class="production-stepper${batch ? ' has-batch' : ''}" role="group" aria-label="Objednávky: ${ITEMS[item]}"><button class="production-button production-minus" data-cancel-produce="${item}" data-factory="${building.id}" aria-label="Odebrat objednávku: ${ITEMS[item]}" title="Odebrat jednu objednávku" ${count ? '' : 'disabled'}>−</button><output data-production-count="${item}" aria-label="Objednáno: ${ITEMS[item]}" aria-live="polite">${count}</output><button class="production-button production-plus${ready ? '' : ' is-waiting'}" data-produce="${item}" data-factory="${building.id}" aria-label="Přidat objednávku: ${ITEMS[item]}" title="${tooltip}">+</button>${batchButton}</div>`;
  }
  function renderFactory(building: Building) {
    if (!isFactory(building.kind)) return;
    const settlement = context.scene.settlement;
    const store = settlement.storages.find((s) => s.id === building.id);
    const recipes = Object.entries(RECIPES).filter(
      ([item, r]) =>
        r.building === building.kind && settlement.canQueueProduction(building.id, item),
    );
    const stamp = JSON.stringify([
      building.id,
      store?.items,
      building.production?.map((job) => [job.item, job.waiting, formatDuration(job.remaining)]),
      recipes.map(([item]) => context.scene.settlement.canProduce(building.id, item)),
    ]);
    if (document.querySelector<HTMLElement>('.factory-detail')?.dataset.factoryStamp === stamp) {
      refreshWarehouseStock();
      return;
    }
    $('#context-content').innerHTML =
      `<section id="building-detail" class="factory-detail"><h2 class="building-heading">${buildingIcon(building.kind)}${BUILDING_NAMES[building.kind]}</h2><p class="section-hint">Výrobky čekají na políčku před vchodem.</p><div class="storage-items"><table class="factory-stock"><thead><tr><th scope="col">Surovina</th><th scope="col">Ve výrobně</th><th scope="col">Ve skladech</th></tr></thead><tbody>${factoryInputs(
        building.kind,
      )
        .filter((kind) => settlement.allowsItem(kind))
        .map(
          (kind) =>
            `<tr><th scope="row"><span class="item-label">${itemIcon(kind)}${ITEMS[kind]}</span></th><td>${store?.items[kind] ?? 0} / 5</td><td data-warehouse-stock="${kind}"></td></tr>`,
        )
        .join('')}</tbody></table></div><h3>Výroba</h3>${recipes
        .map(
          ([item, r]) =>
            `<div class="production-row"><div class="production-description"><span class="item-label">${itemIcon(item)}<span>${ITEMS[item]}</span><small class="production-duration">${formatDuration(r.seconds)}</small></span><small class="production-cost">${Object.entries(
              r.inputs,
            )
              .map(([k, n]) => `${n}× ${ITEMS[k]}`)
              .join(
                ' + ',
              )}</small><small class="production-warehouse">Ve skladech <strong data-warehouse-stock="${item}"></strong></small></div>${productionControls(building, item)}</div>`,
        )
        .join(
          '',
        )}<p class="section-hint">${productionQueueText(building)}</p>${demolitionControls(building, true)}</section>`;
    $('#building-detail').dataset.factoryStamp = stamp;
    refreshWarehouseStock();
  }
  function refreshWarehouseStock() {
    const stock = context.scene.settlement.warehouseStock;
    for (const label of document.querySelectorAll<HTMLElement>(
      '.factory-detail [data-warehouse-stock]',
    )) {
      const count = String(stock[label.dataset.warehouseStock!] ?? 0);
      if (label.textContent !== count) label.textContent = count;
    }
  }
  return { productionQueueText, productionControls, renderFactory };
}
