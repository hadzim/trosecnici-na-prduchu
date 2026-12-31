import { COSTS, ITEMS, type Building } from './definitions';
import { demolitionControls } from './demolition-controls';
import { SHIP_COST, VOYAGE_SUPPLIES } from './harbor';
import { buildingIcon, itemIcon } from './icons';
import type { Settlement } from './settlement';

function cargoRows(required: Readonly<Record<string, number>>, stock: Record<string, number>) {
  return `<div class="harbor-cargo">${Object.entries(required)
    .map(([kind, needed]) => {
      const current = stock[kind] ?? 0;
      return `<div data-harbor-item="${kind}" data-loaded="${current >= needed}"><span class="item-label">${itemIcon(kind)}${ITEMS[kind]}</span><strong>${current} / ${needed}</strong></div>`;
    })
    .join('')}</div>`;
}

export function harborPanel(building: Building, settlement: Settlement) {
  const ship = building.ship;
  const summary =
    building.progress < 1
      ? `<h3>Stavba přístaviště · ${Math.round(building.progress * 100)} %</h3>${cargoRows(COSTS.harbor, building.materials)}`
      : settlement.campaign?.mission
        ? '<p>Přístav je připravený. Po dokončení vesnice vyplujete za dalším dobrodružstvím.</p>'
        : !ship
          ? `<h3>Velká loď</h3>${cargoRows(SHIP_COST, {})}<button type="button" class="person-stop" data-start-ship="${building.id}">Založit stavbu lodi</button>`
          : ship.progress < 1
            ? `<h3>Stavba lodi · ${Math.round(ship.progress * 100)} %</h3>${cargoRows(SHIP_COST, ship.materials)}<p class="section-hint">Po dodání materiálu se do stavby pustí postava s kladivem.</p>`
            : `<h3>Zásoby na cestu</h3>${cargoRows(VOYAGE_SUPPLIES, building.shipCargo ?? {})}<p class="section-hint">Loď zásobují postavy v režimu Automatika nebo Nosit předměty.</p><button type="button" class="person-stop" data-depart="${building.id}" ${settlement.canDepart(building) ? '' : 'disabled'}>Opustit ostrov</button>`;
  return `<section id="building-detail" class="harbor-detail"><h2 class="building-heading">${buildingIcon('harbor')}Přístaviště</h2>${summary}${demolitionControls(building, true)}</section>`;
}
