import type { IslandScene } from './game';
import { formatDuration } from './game-time';
import { buildingIcon, itemIcon } from './icons';
import type { View } from './panel-state';
import { RECIPES, factoryInputs } from './production';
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
    return `<div class="production-stepper" role="group" aria-label="Objednávky: ${ITEMS[item]}"><button class="production-button production-minus" data-cancel-produce="${item}" data-factory="${building.id}" aria-label="Odebrat objednávku: ${ITEMS[item]}" title="Odebrat jednu objednávku" ${count ? '' : 'disabled'}>−</button><output data-production-count="${item}" aria-label="Objednáno: ${ITEMS[item]}" aria-live="polite">${count}</output><button class="production-button production-plus${ready ? '' : ' is-waiting'}" data-produce="${item}" data-factory="${building.id}" aria-label="Přidat objednávku: ${ITEMS[item]}" title="${tooltip}">+</button></div>`;
  }
  function renderFactory(building: Building) {
    const store = context.scene.settlement.storages.find((s) => s.id === building.id);
    const recipes = Object.entries(RECIPES).filter(([, r]) => r.building === building.kind);
    const stamp = JSON.stringify([
      building.id,
      store?.items,
      building.production?.map((job) => [job.item, job.waiting, formatDuration(job.remaining)]),
      recipes.map(([item]) => context.scene.settlement.canProduce(building.id, item)),
    ]);
    if (document.querySelector<HTMLElement>('.factory-detail')?.dataset.factoryStamp === stamp)
      return;
    $('#context-content').innerHTML =
      `<section id="building-detail" class="factory-detail"><h2 class="building-heading">${buildingIcon(building.kind)}${BUILDING_NAMES[building.kind]}</h2><p class="section-hint">Nosiči sem přinášejí suroviny. Každá surovina má 5 míst. Výrobky čekají na políčku před vchodem.</p><div class="storage-items">${factoryInputs(
        building.kind,
      )
        .map(
          (kind) =>
            `<div><span class="item-label">${itemIcon(kind)}${ITEMS[kind]}</span><strong>${store?.items[kind] ?? 0} / 5</strong></div>`,
        )
        .join('')}</div><h3>Výroba</h3>${recipes
        .map(
          ([item, r]) =>
            `<div class="production-row"><div class="production-description"><span class="item-label">${itemIcon(item)}<span>${ITEMS[item]}</span><small class="production-duration">${formatDuration(r.seconds)}</small></span><small class="production-cost">${Object.entries(
              r.inputs,
            )
              .map(([k, n]) => `${n}× ${ITEMS[k]}`)
              .join(' + ')}</small></div>${productionControls(building, item)}</div>`,
        )
        .join(
          '',
        )}<p class="section-hint">${productionQueueText(building)}</p><button id="demolish-building" class="person-stop demolish-button" data-building-id="${building.id}">Zbourat stavbu</button></section>`;
    $('#building-detail').dataset.factoryStamp = stamp;
  }
  return { productionQueueText, productionControls, renderFactory };
}
