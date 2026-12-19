import { demolitionControls } from './demolition-controls';
import { ITEMS, type Building } from './definitions';
import { TRADE_RATE } from './economy';
import { buildingIcon, itemIcon } from './icons';
import { RESOURCE_KINDS, type ResourceKind } from './item-types';
import type { Settlement } from './settlement';

const resourceButtons = (side: 'offer' | 'receive') =>
  RESOURCE_KINDS.map(
    (kind) =>
      `<button type="button" class="trade-choice" data-side="${side}" data-resource="${kind}" title="${ITEMS[kind]}" aria-label="${ITEMS[kind]}" aria-pressed="false">${itemIcon(kind)}<span>${ITEMS[kind]}</span></button>`,
  ).join('');

export function createMarketPanel() {
  let offer: ResourceKind = 'wood';
  let receive: ResourceKind = 'coal';

  function renderMarket(settlement: Settlement, building: Building) {
    let panel = document.querySelector<HTMLElement>('#market-detail');
    if (panel?.dataset.building !== building.id) {
      offer = 'wood';
      receive = 'coal';
      const host = document.querySelector('#context-content')!;
      host.innerHTML = `<section id="building-detail"><h2 class="building-heading">${buildingIcon('market')}Obchodní centrum</h2><div id="market-detail" data-building="${building.id}">
        <h3>Dáš ${TRADE_RATE} kusů ze skladu</h3><div class="trade-grid" role="group" aria-label="Nabízená surovina">${resourceButtons('offer')}</div>
        <h3>Dostaneš 1 kus</h3><div class="trade-grid" role="group" aria-label="Požadovaná surovina">${resourceButtons('receive')}</div>
        <p class="section-hint" id="trade-condition"></p><button class="person-stop" id="confirm-trade" type="button">Vyměnit</button><p class="section-hint" id="trade-result" role="status"></p>
        ${demolitionControls(building, true)}</div></section>`;
      panel = host.querySelector<HTMLElement>('#market-detail')!;
      panel.addEventListener('click', (event) => {
        const target = event.target as Element;
        const button = target.closest<HTMLButtonElement>('[data-resource]');
        if (button) {
          if (button.dataset.side === 'offer') offer = button.dataset.resource as ResourceKind;
          else receive = button.dataset.resource as ResourceKind;
          panel!.querySelector('#trade-result')!.textContent = '';
        }
        if (target.closest('#confirm-trade')) {
          const exchanged = settlement.trade(building.id, offer, receive);
          panel!.querySelector('#trade-result')!.textContent = exchanged
            ? `Před vchodem čeká 1× ${ITEMS[receive]}.`
            : 'Směnu se nepodařilo provést.';
        }
        refreshMarket(panel!, settlement, building);
      });
    }
    refreshMarket(panel, settlement, building);
  }

  function refreshMarket(panel: HTMLElement, settlement: Settlement, building: Building) {
    for (const button of panel.querySelectorAll<HTMLButtonElement>('[data-resource]')) {
      const selected = button.dataset.side === 'offer' ? offer : receive;
      button.setAttribute('aria-pressed', String(button.dataset.resource === selected));
    }
    const stored = settlement.warehouseStock[offer] ?? 0;
    const hasExit = !!settlement.tradeExit(building);
    panel.querySelector('#trade-condition')!.textContent =
      offer === receive
        ? 'Pro směnu vyber dvě různé suroviny.'
        : !hasExit
          ? 'Před centrem chybí průchozí místo pro výsledek směny.'
          : `Ve skladech máš ${stored}× ${ITEMS[offer]}.`;
    const confirm = panel.querySelector<HTMLButtonElement>('#confirm-trade')!;
    confirm.textContent = `Vyměnit ${TRADE_RATE}× ${ITEMS[offer]} za 1× ${ITEMS[receive]}`;
    confirm.disabled = offer === receive || stored < TRADE_RATE || !hasExit;
  }
  return renderMarket;
}
