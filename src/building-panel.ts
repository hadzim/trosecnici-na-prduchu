import { missionPanel, missionBlurb } from './mission-panel';
import { isMissionBuilding } from './missions';
import { demolitionControls } from './demolition-controls';
import { corralCapacity } from './corral-layout';
import { buildingCapacity, CAPACITY_UPGRADES, isUpgradeable } from './definitions';
import type { IslandScene } from './game';
import { days, formatDuration, HOUSE_RECOVERY_SECONDS } from './game-time';
import { harborPanel } from './harbor-panel';
import { buildingIcon, itemIcon } from './icons';
import { createMarketPanel } from './market-panel';
import type { View } from './panel-state';
import { isFactory } from './production';
import { createSchoolPanel } from './school-panel';
import { studySpeed } from './skills';
import {
  BUILDING_NAMES,
  CORRAL_COST,
  COSTS,
  FOOTPRINTS,
  ITEMS,
  type Building,
  type Livestock,
  type Settlement,
} from './settlement';
import { hasBow, towerZones } from './tower-defense';
import { actorMaxHealth, type Settler } from './settlers';
import { SPECIES, objectName, type World, type WorldObject } from './world';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
export function createBuildingPanel(context: {
  scene: IslandScene;
  view: View;
  world: World;
  seed: number;
  icons: Record<string, string>;
  stableNeeds: (animal: Livestock) => string;
  donkeyTrainingPanel: (building: Building) => string;
  renderFactory: (building: Building) => void;
}) {
  const renderMarket = createMarketPanel();
  const renderSchool = createSchoolPanel();
  function renderStorage(
    settlement: Settlement,
    id: string,
    title: string,
    building?: Building,
    upgrade = '',
  ) {
    const storage = settlement.storages.find((s) => s.id === id);
    if (!storage) return;
    const used = Object.values(storage.items).reduce((a, b) => a + b, 0);
    $('#context-content').innerHTML =
      `<section id="storage-detail"><h2 class="building-heading">${building ? buildingIcon(building.kind) : ''}${title}</h2><p class="capacity">Obsazeno ${used} / ${storage.capacity}</p>${upgrade}<h3>${storage.pantry ? 'Maso a bobule' : 'Obsah skladiště'}</h3><div class="storage-items">${
        Object.entries(storage.items)
          .filter(([, n]) => n > 0)
          .map(
            ([k, n]) =>
              `<div><span class="item-label">${itemIcon(k)}${ITEMS[k] ?? k}</span><strong>${n}</strong></div>`,
          )
          .join('') || '<p>Skladiště je prázdné.</p>'
      }</div></section>`;
  }
  function renderTower(building: Building) {
    const guards = context.scene.people.filter((p) => p.tower === building.id),
      zone = towerZones([building], context.scene.people)[0];
    $('#context-content').innerHTML =
      `<section id="building-detail"><h2>${buildingIcon('tower')}Strážní věž</h2><p>Obsazeno ${guards.length} / 1</p><p id="tower-range">${zone ? `Ochrana okolí: ${zone.radius} políček` : 'Bez lučištníka okolí nechrání.'}</p><p class="section-hint">Jeden lučištník chrání okolí 12 políček. Postava musí mít luk v ruce.</p>${guards.map((p) => `<button class="person-stop" data-descend="${p.id}">${p.name} · sestoupit</button>`).join('')}<h3>Poslat lučištníka</h3>${
        context.scene.people
          .filter((p) => guards.length < 1 && p.health > 0 && !p.tower && !p.sheltered && hasBow(p))
          .map(
            (p) =>
              `<button class="person-stop" data-station="${p.id}" data-tower="${building.id}" ${guards.length >= 1 ? 'disabled' : ''}>${p.name} · na věž</button>`,
          )
          .join('') ||
        (guards.length >= 1
          ? '<p>Věž je plně obsazená.</p>'
          : '<p>Nejprve dej postavě do ruky luk. Pak ji pošli sem tlačítkem nebo pravým kliknutím na věž.</p>')
      }${demolitionControls(building)}</section>`;
  }
  function renderUpgrade(building: Building) {
    if (building.progress < 1 || building.upgraded || !isUpgradeable(building.kind)) return '';
    const { cost, base, upgraded } = CAPACITY_UPGRADES[building.kind];
    const work = building.upgrade;
    const label =
      building.kind === 'house'
        ? 'Vylepšit dům'
        : building.kind === 'pantry'
          ? 'Vylepšit spižírnu'
          : building.kind === 'school'
            ? 'Vylepšit na akademii'
            : 'Vylepšit skladiště';
    const isSchool = building.kind === 'school';
    const units = building.kind === 'house' || isSchool ? 'osoby' : 'předmětů';
    return `<div class="building-upgrade">${work ? `<p class="upgrade-progress">Vylepšení · ${Math.round(work.progress * 100)} %</p>` : `<button class="person-stop" data-upgrade-building="${building.id}">${label}</button>`}<p class="section-hint">Kapacita ${base} → ${upgraded} ${units}${isSchool ? ` · praxe ${studySpeed()}× → ${studySpeed(true)}×` : ''}</p><p class="section-hint">${work ? 'Dodáno / potřeba' : 'Cena vylepšení'}</p><div class="build-cost">${Object.entries(
      cost,
    )
      .map(
        ([kind, needed]) =>
          `<span>${itemIcon(kind)}${ITEMS[kind]} ${work ? `${work.materials[kind] ?? 0} / ` : ''}${needed}</span>`,
      )
      .join(
        '',
      )}</div>${work ? '<p class="section-hint">Suroviny musí donést postavy. Vylepšení dokončí trosečník s akcí Stavět.</p>' : ''}</div>`;
  }
  function renderBuilding(building: Building) {
    if (isMissionBuilding(building.kind) && building.kind !== 'tailor' && building.progress >= 1) {
      context.view = { kind: 'building', id: building.id };
      missionPanel(context.scene, building);
      return;
    }
    if (building.kind === 'school' && building.progress >= 1) {
      context.view = { kind: 'building', id: building.id };
      renderSchool(
        context.scene.settlement,
        context.scene.people,
        building,
        renderUpgrade(building),
      );
      return;
    }
    if (building.kind === 'market' && building.progress >= 1) {
      context.view = { kind: 'building', id: building.id };
      renderMarket(context.scene.settlement, building);
      return;
    }
    const occupants = context.scene.people.filter((p) => p.sheltered === building.id);
    const structural =
      building.kind === 'stable'
        ? {
            id: building.id,
            progress: building.progress,
            materials: building.materials,
            corral: building.corral?.length ?? 0,
            animals: building.animals?.map((animal) => animal.id) ?? [],
            expand: context.scene.settlement.canExpandCorral(building),
            wood: context.scene.settlement.corralWood,
            training: building.donkeyTraining?.animalId,
          }
        : building;
    const stamp = JSON.stringify([
      structural,
      occupants.map((p) => p.id),
      context.scene.settlement.storages.find((s) => s.id === building.id),
      building.kind === 'harbor' && context.scene.settlement.canDepart(building),
    ]);
    const previous = document.querySelector<HTMLElement>('#building-detail, #storage-detail');
    if (
      context.view.kind === 'building' &&
      context.view.id === building.id &&
      previous?.dataset.stamp === stamp
    ) {
      if (building.kind === 'house' && building.progress >= 1) refreshHouseRecovery(occupants);
      return;
    }
    context.view = { kind: 'building', id: building.id };
    const title = BUILDING_NAMES[building.kind];
    if (building.progress >= 1 && isFactory(building.kind)) {
      context.renderFactory(building);
      return;
    }
    if (building.kind === 'tower' && building.progress >= 1) {
      renderTower(building);
      return;
    }
    if (building.kind === 'harbor') {
      $('#context-content').innerHTML = harborPanel(building, context.scene.settlement);
      $('#building-detail').dataset.stamp = stamp;
      return;
    }
    const upgrade = renderUpgrade(building);
    if (building.progress >= 1 && (building.kind === 'warehouse' || building.kind === 'pantry'))
      renderStorage(context.scene.settlement, building.id, title, building, upgrade);
    else
      $('#context-content').innerHTML =
        `<section id="building-detail"><h2 class="building-heading">${buildingIcon(building.kind)}${title}</h2>${
          building.progress < 1
            ? `<p>Rozestavěno · ${Math.round(building.progress * 100)} %</p><p>Dřevo ${building.materials.wood ?? 0}/${COSTS[building.kind].wood}<br>Kámen ${building.materials.stone ?? 0}/${COSTS[building.kind].stone}</p><p class="section-hint">Dokončí trosečník s akcí Stavět.</p>`
            : building.kind === 'tower'
              ? '<p>Dřevěná strážní věž s vyvýšeným ochozem, zábradlím a žlutou vlajkou.</p>'
              : building.kind === 'stable'
                ? (() => {
                    const capacity = corralCapacity(building),
                      animals = building.animals ?? [],
                      canExpand = context.scene.settlement.canExpandCorral(building),
                      wood = context.scene.settlement.corralWood;
                    return `<div class="stable-actions"><button id="expand-corral" class="person-stop" data-building-id="${building.id}" ${canExpand && wood >= CORRAL_COST ? '' : 'disabled'}>Zvětšit ohradu o 2 × 2 · ${CORRAL_COST} dřeva</button>${context.donkeyTrainingPanel(building)}${!canExpand ? '<p class="section-hint">Ani ve větších spirálách není volný blok 2 × 2, který by navazoval celou stranou na ohradu.</p>' : wood < CORRAL_COST ? '<p class="section-hint">Ve skladech chybí dřevo.</p>' : ''}</div><h3>Ohrada</h3><p id="stable-count">Obsazeno ${animals.length} / ${capacity} zvířat</p><div class="storage-items stable-animals">${animals.map((a) => `<div><span class="item-label animal-label"><span class="animal-icon" aria-hidden="true">${SPECIES[a.kind].icon}</span><span data-animal-name="${a.id}">${objectName({ kind: a.kind, sex: a.sex, age: a.age } as WorldObject)}</span></span><strong data-animal-health="${a.id}">zdraví ${Math.round(a.health)}</strong><button class="release-animal" data-release-animal="${a.id}" data-stable="${building.id}" aria-label="Vypustit ${objectName({ kind: a.kind, sex: a.sex, age: a.age } as WorldObject)} na svobodu" title="Vypustit na svobodu">${context.icons.release}</button><small class="animal-needs" data-animal-needs="${a.id}">${context.stableNeeds(a)}</small></div>`).join('') || '<p>Ohrada je prázdná. Vyber trosečníka, zvol akci Chytit zvíře a klikni pravým tlačítkem na ovci, koně nebo oslíka.</p>'}</div><p class="section-hint">Zvířata v ohradě jsou v bezpečí před šelmami. Každé zvětšení o 2 × 2 stojí ${CORRAL_COST} dřeva a pojme jedno zvíře navíc. Zvířata se pasou, chodí k napajedlu a mohou mít mláďata, pokud je volné místo.</p>`;
                  })()
                : `${upgrade}<h3>Schovaní obyvatelé</h3><p>Obsazeno ${occupants.length} / ${buildingCapacity('house', building.upgraded)}</p><p class="section-hint">Uvnitř se každý den obnoví čtvrtina zdraví.</p><div class="storage-items">${occupants.map((person) => `<div><span>${person.name}</span><strong data-house-recovery="${person.id}"></strong></div>`).join('') || '<p>Dům je prázdný.</p>'}</div>`
        }</section>`;

    if (building.kind === 'house' && building.progress >= 1) {
      refreshHouseRecovery(occupants);
      for (const person of occupants)
        $('#context-content').insertAdjacentHTML(
          'beforeend',
          `<button class="person-stop" data-leave-id="${person.id}">${person.name} · vyjít ven</button>`,
        );
    }
    $('#context-content').insertAdjacentHTML('beforeend', demolitionControls(building));
    const detail = document.querySelector<HTMLElement>('#building-detail, #storage-detail');
    if (detail) detail.dataset.stamp = stamp;
  }
  function refreshHouseRecovery(occupants: Settler[]) {
    for (const person of occupants) {
      const label = $(`[data-house-recovery="${person.id}"]`);
      const max = actorMaxHealth(person);
      const remaining = (1 - person.health / max) * HOUSE_RECOVERY_SECONDS;
      const recovery =
        remaining <= 0
          ? 'Plné zdraví'
          : remaining < days(1)
            ? 'Zotavení za méně než den'
            : `Zotavení za ${formatDuration(remaining)}`;
      const status = `${Math.floor(person.health)} / ${max} · ${recovery}`;
      if (label.textContent !== status) label.textContent = status;
    }
  }
  function renderBuildMenu() {
    const available = (Object.keys(BUILDING_NAMES) as Building['kind'][]).filter((kind) =>
      context.scene.settlement.allowsBuilding(kind),
    );
    const stamp = JSON.stringify([
      available,
      context.scene.settlement.buildings.map((b) => [b.kind, b.progress >= 1]),
    ]);
    if (
      context.view.kind === 'build-menu' &&
      document.querySelector<HTMLElement>('#build-menu')?.dataset.stamp === stamp
    )
      return;
    context.view = { kind: 'build-menu' };
    $('#context-content').innerHTML =
      `<section id="build-menu"><h2>Stavby</h2><p>Stavby patří na trávu, přístaviště do vody u pobřeží. Červená políčka označují překážku.</p><div class="build-grid">${available
        .map((kind) => {
          const size =
            kind === 'stable' ? '3 × 2 + 2 × 2' : `${FOOTPRINTS[kind]} × ${FOOTPRINTS[kind]}`;
          const stone =
            COSTS[kind].stone === 1 ? 'kámen' : COSTS[kind].stone < 5 ? 'kameny' : 'kamenů';
          const blurb = isMissionBuilding(kind)
            ? missionBlurb[kind]
            : kind === 'house'
              ? `Úkryt pro ${buildingCapacity('house')} trosečníky`
              : kind === 'warehouse'
                ? `Kapacita ${buildingCapacity('warehouse')} předmětů`
                : kind === 'pantry'
                  ? `Místo pro ${buildingCapacity('pantry')} kusů jídla`
                  : kind === 'market'
                    ? 'Směna surovin 10 : 1'
                    : kind === 'school'
                      ? 'Studium dovedností pro dva trosečníky'
                      : kind === 'harbor'
                        ? context.scene.settlement.campaign?.mission
                          ? 'Přístav pro další výpravu'
                          : 'Stavba velké lodi u moře'
                        : kind === 'tower'
                          ? 'Strážní ochoz se žlutou vlajkou'
                          : isFactory(kind)
                            ? 'Výroba · 5 míst pro každou vstupní surovinu'
                            : 'Ohrada 2 × 2 pro 1 zvíře s napajedlem (lze rozšířit)';
          return `<button class="build-choice" title="${blurb}" data-build-kind="${kind}" aria-pressed="${context.scene.placementKind === kind}"><strong>${buildingIcon(kind)}<span class="build-name">${BUILDING_NAMES[kind]}</span></strong><span class="build-size">${size}</span><span class="build-cost" aria-label="${COSTS[kind].wood} dřeva, ${COSTS[kind].stone} ${stone}"><span>${itemIcon('wood')}${COSTS[kind].wood}</span><span>${itemIcon('stone')}${COSTS[kind].stone}</span></span><small>${blurb} · postaveno ${context.scene.settlement.buildings.filter((b) => b.kind === kind && b.progress >= 1).length} / rozestavěno ${context.scene.settlement.buildings.filter((b) => b.kind === kind && b.progress < 1).length}</small></button>`;
        })
        .join(
          '',
        )}</div><p class="section-hint">Umístění zrušíš pravým tlačítkem nebo Escape.</p><button id="cancel-placement" class="person-stop">Zrušit umisťování</button></section>`;
    $('#build-menu').dataset.stamp = stamp;
  }
  return { renderStorage, renderTower, renderBuilding, renderBuildMenu };
}
