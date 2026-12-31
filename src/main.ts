import { createGame, type MapHooks } from './game';
import './disaster-effects.css';
import { missionAnimalActions, hasMissionAction } from './mission-panel';
import { renderMission } from './mission-objective';
import { parseGameOptions, parseSeed } from './game-options';
import { launch, SAVE_KEY } from './game-save';
import { actionIcon, buildingIcon, itemIcon } from './icons';
import { disasterSummary } from './island-disasters';
import { RESOURCE_KINDS } from './item-types';
import { MINERAL_MAX, mineralRemaining } from './minerals';
import { FOUNDRY_ORDER_BATCH } from './production';
import {
  BUILDING_NAMES,
  CORRAL_COST,
  ITEMS,
  type Building,
  type Livestock,
  type Settlement,
} from './settlement';
import { type Settler, type WorkAction } from './settlers';
import { BERRY_MAX, objectName, type World, type WorldObject } from './world';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
$('#resource-stock').innerHTML = RESOURCE_KINDS.map(
  (kind) =>
    `<span title="${ITEMS[kind]}">${itemIcon(kind)}<output aria-live="off" aria-label="${ITEMS[kind]}" data-stock-count="${kind}">0</output></span>`,
).join('');
function renderStockBar(settlement: Settlement) {
  const stock = settlement.warehouseStock;
  for (const label of $('#resource-stock').querySelectorAll<HTMLElement>('[data-stock-count]')) {
    const quantity = String(stock[label.dataset.stockCount!] ?? 0);
    if (label.textContent !== quantity) label.textContent = quantity;
  }
}
const icon = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
const icons = {
  search: icon('<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>'),
  release: icon('<path d="M10 4H4v16h6M9 12h12m-5-5 5 5-5 5"/>'),
  inventory: icon('<path d="m3 7 9-4 9 4-9 4ZM3 7v10l9 4 9-4V7M12 11v10"/>'),
  menu: icon('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  help: icon(
    '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .5c0 2-2.5 2-2.5 4M12 17h.01"/>',
  ),
  plus: icon('<path d="M12 5v14M5 12h14"/>'),
  minus: icon('<path d="M5 12h14"/>'),
  home: icon('<path d="m3 11 9-8 9 8M6 9v11h12V9M10 20v-6h4v6"/>'),
  grid: icon('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16"/>'),
  pause: icon('<path d="M8 5v14M16 5v14"/>'),
  play: icon('<path d="m8 5 11 7-11 7Z"/>'),
  copy: icon('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M15 8V4H4v11h4"/>'),
  refresh: icon('<path d="M19 8a8 8 0 1 0 1 8M19 3v5h-5"/>'),
  check: icon('<path d="m5 12 4 4 10-10"/>'),
  close: icon('<path d="m6 6 12 12M6 18 18 6"/>'),
  people: icon(
    '<circle cx="9" cy="8" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v1"/>',
  ),
  mouse: icon('<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 6v4"/>'),
};

$('#brand-icon').innerHTML =
  '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="m5 25 14-8 16 8-16 9z" fill="#718d50"/><path d="m5 25 14 9v4L5 29z" fill="#547747"/><path d="m19 34 16-9v4l-16 9z" fill="#365f42"/><path d="M18 25V10h4v15" fill="#7d6340"/><path d="m11 18 9-14 10 14z" fill="#426f47"/><path d="m13 12 7-11 8 11z" fill="#5a8550"/></svg>';
$('#menu-toggle').innerHTML = icons.menu;
$('#sidebar-map-button').innerHTML = icons.grid;
$('#build-menu-button').innerHTML = actionIcon('build');
$('#people-menu-button').innerHTML = icons.people;
$('#inventory-button').innerHTML = icons.inventory;
$('#help-button').innerHTML = `${icons.help}<span>Jak hrát</span>`;
$('#zoom-in').innerHTML = icons.plus;
$('#zoom-out').innerHTML = icons.minus;
$('#fit-map').innerHTML = icons.home;
$('#toggle-grid').innerHTML = icons.grid;
$('#toggle-motion').innerHTML = icons.pause;
$('#copy-seed').innerHTML = icons.copy;
$('#new-island').innerHTML = `${icons.refresh}Objevit jiný ostrov`;
$('#close-help').innerHTML = icons.close;
$('#controls-hint').innerHTML =
  `${icons.mouse}<span>${navigator.maxTouchPoints > 0 ? 'Posun dvěma prsty · roztažením přibližuj' : 'Pravým táhni · levým vybírej · kolečkem přibližuj'}</span>`;

const params = new URLSearchParams(location.search);
const initialSave = launch.save;
launch.save = undefined;
const options = initialSave?.options ?? parseGameOptions(params);
let seed = parseSeed(params.get('mapa')) ?? 2406;
let highlands = initialSave ? !!initialSave.disasters : !!options.highlands;
let world: World;
let gridVisible = false;

function saveSeed(push = false) {
  const url = new URL(location.href);
  url.searchParams.set('mapa', String(seed));
  if (highlands) url.searchParams.set('vysocina', '1');
  else url.searchParams.delete('vysocina');
  if (push) history.pushState({}, '', url);
  else history.replaceState({}, '', url);
  try {
    localStorage.setItem('prduch-seed', String(seed));
  } catch {
    /* The map also lives in the URL when storage is disabled. */
  }
}
saveSeed();

function setSidebar(open: boolean, nonModal = false) {
  $('#sidebar').classList.toggle('open', open);
  $('#sidebar-scrim').hidden = !open || nonModal;
  $('#menu-toggle').setAttribute('aria-expanded', String(open));
  $('#menu-toggle').setAttribute(
    'aria-label',
    open ? 'Zavřít průzkumnický deník' : 'Otevřít průzkumnický deník',
  );
}
$('#menu-toggle').addEventListener('click', () =>
  setSidebar(!$('#sidebar').classList.contains('open')),
);
$('#sidebar-scrim').addEventListener('click', () => setSidebar(false));

import type { View } from './panel-state';
let view: View = { kind: 'none' };
function setView(value: View) {
  if (JSON.stringify(view) !== JSON.stringify(value)) $('#context-content').scrollTop = 0;
  view = value;
}
function renderLayers() {} // Population is inspected on the map.
function emptyPanel() {
  setView({ kind: 'none' });
  $('#context-content').innerHTML =
    `<div class="empty-inspector">🏝<h2>Prozkoumej ostrov</h2><p>Klikni na postavu, zvíře, strom nebo budovu. Tady se zobrazí jen to, co právě vybereš.</p><p>${highlands ? 'Dovezené zásoby najdeš u lodi.' : 'Vrak slouží jako první skladiště.'}</p></div>`;
}

function renderInventory() {
  return inventoryPanel.renderInventory();
}

function renderPeopleList(people: Settler[]) {
  return peoplePanel.renderPeopleList(people);
}
function renderMapInfo() {
  return mapPanel.renderMapInfo();
}
function renderSelection(object: WorldObject | null) {
  return objectPanel.renderSelection(object);
}
function renderStorage(settlement: Settlement, id: string, title: string) {
  return buildingPanel.renderStorage(settlement, id, title);
}

function renderDrop(index: number) {
  return groundPanel.renderDrop(index);
}
function stableNeeds(animal: Livestock) {
  return stablePanel.stableNeeds(animal);
}

function donkeyTrainingPanel(building: Building) {
  return stablePanel.donkeyTrainingPanel(building);
}
function refreshStablePanel(building: Building) {
  return stablePanel.refreshStablePanel(building);
}

function renderFactory(building: Building) {
  return factoryPanel.renderFactory(building);
}
function renderTower(building: Building) {
  return buildingPanel.renderTower(building);
}
function renderBuilding(building: Building) {
  return buildingPanel.renderBuilding(building);
}

function renderTile(x: number, y: number) {
  return groundPanel.renderTile(x, y);
}
function renderBuildMenu() {
  return buildingPanel.renderBuildMenu();
}

import { createBuildingPanel } from './building-panel';
import { createFactoryPanel } from './factory-panel';
import { createGroundPanel } from './ground-panel';
import { createInventoryPanel } from './inventory-panel';
import { createMapPanel } from './map-panel';
import { createObjectPanel } from './object-panel';
import { createPeoplePanel } from './people-panel';
import { createStablePanel } from './stable-panel';
const panelContext = {
  get scene() {
    return scene;
  },
  get view() {
    return view;
  },
  set view(value: View) {
    setView(value);
  },
  get world() {
    return world;
  },
  get seed() {
    return seed;
  },
  icons,
  emptyPanel,
  stableNeeds,
  donkeyTrainingPanel,
  renderFactory,
  setSidebar,
  renderStorage,
};
const factoryPanel = createFactoryPanel(panelContext);
const stablePanel = createStablePanel(panelContext);
const peoplePanel = createPeoplePanel(panelContext);
const inventoryPanel = createInventoryPanel(panelContext);
const mapPanel = createMapPanel(panelContext);
const buildingPanel = createBuildingPanel(panelContext);
const groundPanel = createGroundPanel(panelContext);
const objectPanel = createObjectPanel(panelContext);
const hooks: MapHooks = {
  ready: (loaded) => {
    $('#map-area').querySelector('.disaster-effect')?.remove();
    world = loaded;
    highlands = !!loaded.highlands;
    $('.map-heading h2').textContent = highlands ? 'Hornatý ostrov' : 'Vítej na Prduchu.';
    $('.map-heading p').textContent = highlands
      ? 'Bohatá ložiska a neklidné živly.'
      : options.predators
        ? 'Pozor na šelmy. Ve dvojici je bezpečněji!'
        : 'Na tomto ostrově nejsou šelmy.';
    $('#seed-label').textContent = `#${world.seed}`;
    emptyPanel();
    $('#loading').hidden = true;
    $('#map-area').setAttribute('data-ready', 'true');
    renderCampaign();
    const previousDeparture = scene.settlement.departureHarbor;
    if (previousDeparture) queueMicrotask(() => sailToNewIsland(previousDeparture));
  },
  select: renderSelection,
  position: (x, y) => {
    const el = document.querySelector('#selection-coordinate');
    if (el) el.textContent = `[${x + 1}, ${y + 1}]`;
  },
  people: renderPeople,
  personSelected: () => {
    if (scene.selectedPerson) {
      setView({ kind: 'person', id: scene.selectedPerson.id });
      renderPeople(scene.people, scene.selectedPerson.id);
    }
    if (window.innerWidth <= 760) setSidebar(true);
  },
  building: (building) => {
    renderBuilding(building);
    if (window.innerWidth <= 760) setSidebar(true);
  },
  drop: (index) => {
    renderDrop(index);
    if (window.innerWidth <= 760) setSidebar(true, true);
  },
  placement: (kind) => {
    for (const button of document.querySelectorAll<HTMLElement>('[data-build-kind]'))
      button.setAttribute('aria-pressed', String(button.dataset.buildKind === kind));
  },
  message: (message) => toast(message),
  disaster: (report) => {
    toast(disasterSummary(report));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const map = $('#map-area');
    map.querySelector('.disaster-effect')?.remove();
    const effect = document.createElement('div');
    effect.className = 'disaster-effect';
    effect.dataset.kind = report.kind;
    effect.setAttribute('aria-hidden', 'true');
    effect.append(document.createElement('span'));
    effect.addEventListener('animationend', (event) => {
      if (event.target === effect) effect.remove();
    });
    map.append(effect);
  },
  population: () => renderLayers(),
  activity: (status) => {
    if (view.kind === 'object') {
      const object = world.objects.find((o) => view.kind === 'object' && o.id === view.id),
        label = document.querySelector('#ore-count');
      if (object && label) {
        if (object.category === 'minerals')
          label.textContent = `Zbývá ${mineralRemaining(object)} / ${MINERAL_MAX} kusů · neobnovuje se`;
        else renderSelection(object);
      }
    }
    if (view.kind === 'object') {
      const object = world.objects.find((o) => view.kind === 'object' && o.id === view.id),
        title = document.querySelector('#object-detail h2');
      if (object && title) title.textContent = objectName(object);
      if (object?.category === 'berries') {
        const count = Math.floor(object.berries ?? 0);
        const label = document.querySelector('#berry-count');
        if (label) label.textContent = `${count} / ${BERRY_MAX}`;
        const meter = document.querySelector<HTMLMeterElement>('#berry-meter');
        if (meter) meter.value = count;
      }
    }
    const state = document.querySelector('#wildlife-state');
    if (status) {
      if (state)
        state.textContent = `${status.age} · ${status.state}${status.sleep}${status.pregnancy}`;
      const set = (id: string, value: string) => {
        const el = document.querySelector('#' + id);
        if (el) el.textContent = value;
      };
      set('wildlife-health', `${Math.round(status.health)} / ${status.maxHealth}`);
      const meter = document.querySelector<HTMLMeterElement>('#wildlife-health-meter');
      if (meter) {
        meter.max = status.maxHealth;
        meter.value = status.health;
      }
      set('wildlife-hunger', `${Math.round(status.hunger)} %`);
      set('wildlife-thirst', `${Math.round(status.thirst)} %`);
      set('wildlife-fear', `${Math.round(status.fear)} %`);
      set('wildlife-fatigue', `${Math.round(status.fatigue)} / ${Math.round(status.endurance)}`);
      set('wildlife-strength', `${Math.round(status.strength)}`);
    } else if (state) state.textContent = '';
  },
  site: (x, y) => {
    renderTile(x, y);
    if (window.innerWidth <= 760) setSidebar(true, true);
  },
  settlement: (settlement) => {
    renderStockBar(settlement);
    renderCampaign();
    if (view.kind === 'person') renderPeople(scene.people, scene.selectedPerson?.id ?? null);
    if (view.kind === 'inventory') renderInventory();
    if (view.kind === 'reserves') inventoryPanel.renderReserves();
    if (view.kind === 'drop') renderDrop(view.index);
    if (view.kind === 'build-menu') renderBuildMenu();
    if (view.kind === 'map') renderMapInfo();
    if (view.kind === 'tile') renderTile(view.x, view.y);
    if (view.kind === 'building') {
      const b = settlement.buildings.find((b) => view.kind === 'building' && b.id === view.id);
      if (b) {
        renderBuilding(b);
        refreshStablePanel(b);
      } else emptyPanel();
    } else if (view.kind === 'object') {
      const object = world.objects.find((o) => view.kind === 'object' && o.id === view.id);
      if (object && hasMissionAction(object, settlement.campaign?.mission))
        missionAnimalActions(scene, object);
      if (object?.kind === 'wreck')
        renderStorage(
          settlement,
          'wreck-store',
          highlands ? 'Loď · skladiště' : 'Vrak · skladiště',
        );
    }
  },
  zoom: (percent) => {
    $('#zoom-label').textContent = `${percent} %`;
  },
  hover: (name, x = 0, y = 0, command) => {
    const label = $('#hover-label');
    label.hidden = !name && !command;
    if (name || command) {
      const signature = JSON.stringify([name, command]);
      if (label.dataset.signature !== signature) {
        label.dataset.signature = signature;
        label.replaceChildren();
        label.classList.toggle('command-hint', !!command);
        label.classList.toggle('is-unavailable', !!command && !command.available);
        label.dataset.command = command?.icon ?? '';
        label.dataset.available = String(command?.available ?? true);
        if (command) {
          const picture = document.createElement('span');
          picture.className = 'cursor-action-icon';
          picture.innerHTML =
            command.icon in BUILDING_NAMES
              ? buildingIcon(command.icon as Building['kind'])
              : actionIcon(command.icon);
          const content = document.createElement('span'),
            title = document.createElement('strong'),
            detail = document.createElement('small');
          title.textContent = command.label;
          detail.textContent = `${command.available ? 'Pravé tlačítko' : 'Nedostupné'}${command.detail ? ` · ${command.detail}` : ''}`;
          content.append(title, detail);
          label.append(picture, content);
        } else label.textContent = name;
      }
      label.setAttribute('role', 'tooltip');
      label.style.left = `${Math.max(4, Math.min(x + 18, $('#map-area').clientWidth - label.offsetWidth - 6))}px`;
      label.style.top = `${Math.max(4, Math.min(y - label.offsetHeight - 12, $('#map-area').clientHeight - label.offsetHeight - 4))}px`;
    }
  },
};
const { scene } = createGame(seed, hooks, options, initialSave);

function renderCampaign() {
  const campaign = scene.settlement.campaign;
  if (!campaign) return;
  const objective = $('#campaign-objective');
  if (campaign.mission) {
    $('#new-island').hidden = true;
    renderMission(objective, scene, campaign.mission);
    return;
  }
  if (objective.dataset.step === String(campaign.step)) return;
  objective.dataset.step = String(campaign.step);
  objective.querySelector('h2')!.textContent = campaign.objective.title;
  objective.querySelector('p')!.textContent = campaign.objective.task;
  objective.hidden = false;
  $<HTMLButtonElement>('#build-menu-button').disabled = !campaign.allowsBuilding('house');
  $('#new-island').hidden = true;
  renderPeople(scene.people, scene.selectedPerson?.id ?? null);
}

function openMapInfo() {
  if (!world) return;
  scene.startPlacement(null);
  scene.selectPerson(null);
  scene.selectObject(null);
  renderMapInfo();
  if (window.innerWidth <= 760) setSidebar(true);
}
$('#map-info-button').addEventListener('click', openMapInfo);
$('#sidebar-map-button').addEventListener('click', openMapInfo);
function openReserves() {
  if (!world) return;
  scene.startPlacement(null);
  scene.selectPerson(null);
  scene.selectObject(null);
  inventoryPanel.renderReserves();
  if (window.innerWidth <= 760) setSidebar(true);
}
$('#resource-stock').addEventListener('click', openReserves);
$('#inventory-button').addEventListener('click', () => {
  if (!world) return;
  scene.startPlacement(null);
  scene.selectPerson(null);
  scene.selectObject(null);
  renderInventory();
  if (window.innerWidth <= 760) setSidebar(true);
});
$('#people-menu-button').addEventListener('click', () => {
  if (!world) return;
  scene.startPlacement(null);
  scene.selectPerson(null);
  scene.selectObject(null);
  setView({ kind: 'people' });
  renderPeopleList(scene.people);
  if (window.innerWidth <= 760) setSidebar(true);
});
$('#build-menu-button').addEventListener('click', () => {
  scene.startPlacement(null);
  renderBuildMenu();
  if (window.innerWidth <= 760) setSidebar(true, true);
});

function renderPeople(people: Settler[], selected: string | null) {
  return peoplePanel.renderPeople(people, selected);
}
$('#context-content').addEventListener('change', (event) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || !input.dataset.reserveTarget) return;
  const kind = input.dataset.reserveTarget;
  scene.settlement.setReserveTarget(kind, input.valueAsNumber);
  input.value = String(scene.settlement.reserveTargets[kind] ?? 0);
});
document.addEventListener('click', (event) => {
  const order = (event.target as Element).closest<HTMLElement>('[data-guardian]');
  if (order) {
    const hero = scene.people.find((p) => p.id === order.dataset.hero);
    const animal = world.objects.find((o) => o.id === order.dataset.guardian);
    if (hero && animal) {
      if (animal.kind === 'queen' || animal.kind === 'poison') {
        scene.settlement.setAction(hero, animal.kind === 'queen' ? 'catch' : 'mine');
        scene.settlement.target(hero, animal);
      } else if (!scene.settlement.hunt(hero, animal)) toast('Vezmi si kuš nebo luk a jeden šíp.');
      if (scene.settlement.campaign?.mission === 7) {
        missionAnimalActions(scene, animal);
      } else scene.selectPerson(hero.id);
      if (window.innerWidth <= 760) setSidebar(false);
    }
    return;
  }
  const work = (event.target as Element).closest<HTMLElement>('[data-mission-work]');
  if (work) {
    const person = scene.people.find((p) => p.id === work.dataset.missionWork);
    const building = scene.settlement.buildings.find((b) => b.id === work.dataset.site);
    if (person && building) {
      if (work.dataset.product === 'stop') scene.settlement.setAction(person, 'move');
      else if (!scene.settlement.missionWork(person, building, work.dataset.product))
        toast('Zkontroluj cestu k budově a volná místa.');
      renderBuilding(building);
    }
    return;
  }
  if ((event.target as Element).closest('#save-game, #export-game')) {
    const saved = scene.snapshot();
    const json = JSON.stringify(saved);
    if ((event.target as Element).closest('#save-game')) {
      try {
        localStorage.setItem(SAVE_KEY, json);
        toast('Hra uložena. V úvodním menu můžeš zvolit Pokračovat.');
      } catch {
        toast('Hru se nepodařilo uložit v prohlížeči. Zkus ji stáhnout do souboru.');
      }
    } else {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `prduch-${saved.seed}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    return;
  }
  const target = event.target as HTMLElement;
  const ship = target.closest<HTMLElement>('[data-start-ship]');
  if (ship) {
    const harbor = scene.settlement.buildings.find((b) => b.id === ship.dataset.startShip);
    if (harbor && scene.settlement.startShip(harbor.id)) renderBuilding(harbor);
  }
  const departure = target.closest<HTMLElement>('[data-depart]');
  if (departure?.dataset.depart) sailToNewIsland(departure.dataset.depart);
  if (target.closest('#open-reserves')) openReserves();
  if (target.closest('#open-inventory')) renderInventory();
  const station = target.closest<HTMLElement>('[data-station]'),
    descend = target.closest<HTMLElement>('[data-descend]');
  if (station) {
    const p = scene.people.find((p) => p.id === station.dataset.station),
      b = scene.settlement.buildings.find((b) => b.id === station.dataset.tower);
    if (p && b) {
      if (!scene.settlement.enter(p, b)) toast('Věž je plná nebo k ní není cesta.');
      renderTower(b);
    }
  }
  if (descend) {
    const p = scene.people.find((p) => p.id === descend.dataset.descend);
    if (p) {
      const b = scene.settlement.buildings.find((b) => b.id === p.tower);
      scene.settlement.setAction(p, 'move');
      if (b) renderTower(b);
    }
  }

  const train = target.closest<HTMLElement>('[data-train-donkey]');
  const release = target.closest<HTMLElement>('[data-release-animal]');
  if (release) {
    const success = scene.releaseAnimal(release.dataset.stable!, release.dataset.releaseAnimal!);
    toast(
      success
        ? 'Zvíře bylo vypuštěno na svobodu.'
        : 'Zvíře nelze vypustit: kolem stáje není volné místo.',
    );
    const building = scene.settlement.buildings.find((b) => b.id === release.dataset.stable);
    if (building) renderBuilding(building);
  }
  if (train) {
    scene.settlement.trainDonkey(train.dataset.trainDonkey!);
    const building = scene.settlement.buildings.find((b) => b.id === train.dataset.trainDonkey);
    if (building) renderBuilding(building);
  }
  const production = target.closest<HTMLElement>('[data-produce], [data-produce-batch]');
  if (production) {
    const { factory, produce, produceBatch } = production.dataset;
    scene.settlement.queueProduction(
      factory!,
      (produceBatch ?? produce)!,
      produceBatch ? FOUNDRY_ORDER_BATCH : 1,
    );
    const b = scene.settlement.buildings.find((b) => b.id === production.dataset.factory);
    if (b) renderFactory(b);
  }
  const cancelProduction = target.closest<HTMLElement>('[data-cancel-produce]');
  if (cancelProduction) {
    scene.settlement.cancelProduction(
      cancelProduction.dataset.factory!,
      cancelProduction.dataset.cancelProduce!,
    );
    const b = scene.settlement.buildings.find((b) => b.id === cancelProduction.dataset.factory);
    if (b) renderFactory(b);
  }
  const equipment = target.closest<HTMLElement>(
    '[data-equip], [data-unequip], [data-drop-held], [data-take-gear], [data-wear-armor]',
  );
  if (equipment && scene.selectedPerson) {
    const p = scene.selectedPerson;
    if (equipment.dataset.wearArmor && !scene.settlement.requestArmor(p))
      toast('K brnění se nelze dostat.');
    if (equipment.dataset.equip) scene.settlement.equip(p, equipment.dataset.equip);
    if (equipment.dataset.unequip) scene.settlement.unequip(p, equipment.dataset.unequip);
    if (equipment.dataset.dropHeld) scene.settlement.dropHeld(p, equipment.dataset.dropHeld);
    if (
      equipment.dataset.takeGear &&
      !scene.settlement.takeEquipment(p, equipment.dataset.takeGear)
    )
      toast('K výzbroji se nelze dostat.');
    renderPeople(scene.people, p.id);
  }
  const person = target.closest<HTMLElement>('[data-select-person]');
  if (person) scene.selectPerson(person.dataset.selectPerson!);
  const findPerson = target.closest<HTMLElement>('[data-find-person]');
  if (findPerson) {
    scene.selectPerson(findPerson.dataset.findPerson!, true);
    if (window.innerWidth <= 760) setSidebar(false);
  }
  const action = target.closest<HTMLElement>('[data-action]');
  if (action) scene.setAction(action.dataset.action as WorkAction);
  const tab = target.closest<HTMLElement>('.detail-tab');
  if (tab?.dataset.tab) {
    for (const button of document.querySelectorAll<HTMLElement>('.detail-tab'))
      button.setAttribute('aria-selected', String(button === tab));
    for (const pane of document.querySelectorAll<HTMLElement>('.detail-pane'))
      pane.hidden = pane.id !== `tab-${tab.dataset.tab}`;
  }
  const build = target.closest<HTMLElement>('[data-build-kind]');
  if (build) {
    scene.startPlacement(build.dataset.buildKind as Building['kind']);
    setSidebar(false);
  }
  if (target.closest('#cancel-placement')) scene.startPlacement(null);
  const demolition = target.closest<HTMLElement>('#demolish-building');
  if (demolition?.dataset.buildingId) scene.demolishBuilding(demolition.dataset.buildingId);
  const upgrade = target.closest<HTMLElement>('[data-upgrade-building]');
  if (upgrade) {
    const id = upgrade.dataset.upgradeBuilding!;
    if (scene.settlement.upgradeBuilding(id))
      toast('Vylepšení je připravené. Postavy mohou začít nosit suroviny.');
    const building = scene.settlement.buildings.find((b) => b.id === id);
    if (building) renderBuilding(building);
  }
  const expand = target.closest<HTMLElement>('#expand-corral');
  if (expand?.dataset.buildingId) {
    if (scene.expandCorral(expand.dataset.buildingId))
      toast(`Ohrada se zvětšila · −${CORRAL_COST} dřeva.`);
    else toast(`Ohradu nelze zvětšit: chybí ${CORRAL_COST} dřeva nebo volné místo.`);
  }
  const leave = target.closest<HTMLElement>('[data-leave-id]');
  if (leave) {
    const person = scene.people.find((p) => p.id === leave.dataset.leaveId);
    if (person) {
      scene.settlement.setAction(person, 'move');
      scene.selectPerson(person.id);
    }
  }

  if (target.closest('#give-move')) {
    setSidebar(false);
    toast('Klikni na volnou zem, kam má panáček dojít.');
  }
  if (target.closest('#find-person') && scene.selectedPerson) {
    scene.selectPerson(scene.selectedPerson.id, true);
    if (window.innerWidth <= 760) setSidebar(false);
  }
  if (target.closest('#stop-person')) scene.stopPerson();
  if (target.closest('#leave-house')) scene.setAction('move');
});
$('#zoom-in').addEventListener('click', () => scene.zoomBy(1.25));
$('#zoom-out').addEventListener('click', () => scene.zoomBy(0.8));
$('#fit-map').addEventListener('click', () => scene.fit());
$('#toggle-grid').addEventListener('click', () => {
  gridVisible = !gridVisible;
  scene.setGrid(gridVisible);
  $('#toggle-grid').setAttribute('aria-pressed', String(gridVisible));
  $('#toggle-grid').setAttribute('aria-label', gridVisible ? 'Skrýt mřížku' : 'Zobrazit mřížku');
});
function updatePauseButton() {
  $('#toggle-motion').setAttribute('aria-pressed', String(scene.paused));
  $('#toggle-motion').setAttribute(
    'aria-label',
    scene.paused ? 'Pokračovat ve hře' : 'Pozastavit hru',
  );
  $('#toggle-motion').innerHTML = scene.paused ? icons.play : icons.pause;
}
updatePauseButton();
$('#toggle-motion').addEventListener('click', () => {
  scene.setPaused(!scene.paused);
  updatePauseButton();
});
const speedButton = $<HTMLButtonElement>('#game-speed');
speedButton.addEventListener('click', () => {
  const speed = scene.cycleSpeed();
  speedButton.textContent = `${speed}×`;
  speedButton.setAttribute('aria-label', `Přepnout rychlost hry. Aktuálně ${speed}×.`);
});
function randomIslandSeed(previous: number) {
  let next: number;
  do {
    next = (crypto.getRandomValues(new Uint32Array(1))[0] % 999999) + 1;
  } while (next === previous);
  return next;
}
$('#new-island').addEventListener('click', () => {
  seed = randomIslandSeed(seed);
  highlands = false;
  saveSeed(true);
  scene.loadIsland(seed, undefined, undefined, false);
  toast(`Objevili jsme ostrov #${seed}.`);
});
window.addEventListener('popstate', () => {
  const url = new URL(location.href);
  const nextSeed = parseSeed(url.searchParams.get('mapa'));
  if (nextSeed === null) {
    location.reload();
    return;
  }
  seed = nextSeed;
  scene.loadIsland(seed, undefined, undefined, url.searchParams.get('vysocina') === '1');
  saveSeed();
});

let toastTimer: ReturnType<typeof setTimeout>;
function toast(message: string) {
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    $('#toast').hidden = true;
  }, 3500);
}
$('#copy-seed').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    toast('Odkaz na tento ostrov je zkopírovaný.');
  } catch {
    toast(`Tahle mapa má číslo #${seed}. Najdeš ho také v adrese stránky.`);
  }
});
function sailToNewIsland(harbor: string) {
  const next = randomIslandSeed(seed);
  if (!scene.sailToIsland(harbor, next)) {
    toast('Loď ještě nemůže vyplout.');
    return;
  }
  seed = next;
  saveSeed();
  toast(`Posádka přistála na hornatém ostrově #${seed}.`);
}
const dialog = $<HTMLDialogElement>('#help-dialog');
$('#help-button').addEventListener('click', () => dialog.showModal());
$('#close-help').addEventListener('click', () => dialog.close());
$('#start-exploring').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) {
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close();
  }
});
$('#clear-selection').addEventListener('click', () => {
  scene.startPlacement(null);
  scene.selectPerson(null);
  scene.selectObject(null);
  emptyPanel();
});
let typedCode = '';
document.addEventListener('keydown', (event) => {
  if (
    event.target instanceof Element &&
    (event.target.closest('input, textarea, select, [contenteditable]') ||
      document.querySelector('dialog[open]'))
  ) {
    typedCode = '';
  } else if (
    event.key.length === 1 &&
    !event.repeat &&
    !event.isComposing &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.metaKey
  ) {
    typedCode = (typedCode + event.key.toLowerCase()).slice(-5);
    const mode =
      typedCode === 'iddqd' ? 'hostileAnimals' : typedCode === 'idkfa' ? 'autoHunt' : null;
    if (mode && $('#map-area').dataset.ready === 'true') {
      typedCode = '';
      const active = scene.toggleSecretMode(mode);
      const name = mode === 'hostileAnimals' ? 'Útok zvířat' : 'Hromadný lov';
      toast(`${name} · ${active ? 'zapnuto' : 'vypnuto'}`);
    }
  }
  if (event.key === 'Escape') {
    typedCode = '';
    scene.startPlacement(null);
    setSidebar(false);
    scene.selectPerson(null);
    scene.selectObject(null);
    emptyPanel();
  }
});

// Available only in the development server for testing real map interactions.
if (import.meta.env.DEV) Object.assign(window, { prduch: scene });
