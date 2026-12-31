import { animalTraits as rawAnimalTraits, iceGuard } from './animal-rules';
import { missionAnimalActions, hasMissionAction } from './mission-panel';
import type { IslandScene } from './game';
import { calendarLifeCycle, formatDuration } from './game-time';
import { MINERAL_MAX, mineralRemaining } from './minerals';
import type { View } from './panel-state';
import { type Building, type Settlement } from './settlement';
import { BERRY_MAX, SPECIES, objectName, type World, type WorldObject } from './world';

const animalTraits = (kind: Parameters<typeof rawAnimalTraits>[0]) =>
  calendarLifeCycle(rawAnimalTraits(kind));
const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
export function createObjectPanel(context: {
  scene: IslandScene;
  view: View;
  world: World;
  seed: number;
  icons: Record<string, string>;
  setSidebar: (open: boolean, nonModal?: boolean) => void;
  emptyPanel: () => void;
  renderStorage: (
    settlement: Settlement,
    id: string,
    title: string,
    kind?: Building['kind'],
  ) => void;
}) {
  function renderSelection(object: WorldObject | null) {
    if (!object) {
      if (context.view.kind === 'object') context.emptyPanel();
      return;
    }
    context.view = { kind: 'object', id: object.id };
    const info = SPECIES[object.kind];
    const clock = formatDuration;
    const traits =
      object.category === 'animals' || object.category === 'predators'
        ? animalTraits(object.kind)
        : null;
    if (iceGuard(object.kind)) {
      $('#context-content').innerHTML =
        `<section id="object-detail"><div class="selection-title"><span>${info.icon}</span><h2>${objectName(object)}</h2></div><p id="selection-coordinate" class="section-hint">[${Math.round(object.x) + 1}, ${Math.round(object.y) + 1}]</p><p class="selection-description">${object.tamedBy ? '' : info.description}</p><p class="health-status">Zdraví <strong id="wildlife-health"></strong></p><meter id="wildlife-health-meter" min="0" max="100" aria-label="Zdraví"></meter><div id="tab-stav"></div></section>`;
    } else if (traits) {
      $('#context-content').innerHTML =
        `<section id="object-detail"><div class="selection-title"><span>${info.icon}</span><h2>${objectName(object)}</h2></div><p id="selection-coordinate" class="section-hint">[${Math.round(object.x) + 1}, ${Math.round(object.y) + 1}]</p><div class="detail-tabs" role="tablist" aria-label="Informace o zvířeti"><button class="detail-tab" role="tab" aria-selected="true" aria-controls="tab-stav" data-tab="stav">Stav</button><button class="detail-tab" role="tab" aria-selected="false" aria-controls="tab-vlastnosti" data-tab="vlastnosti">Vlastnosti</button></div><div id="tab-stav" class="detail-pane" role="tabpanel"><p id="wildlife-state" class="section-hint"></p><p class="health-status">Zdraví <strong id="wildlife-health"></strong></p><meter id="wildlife-health-meter" min="0" max="100" low="35" high="70" optimum="100" aria-label="Zdraví zvířete"></meter><div class="storage-items wildlife-needs"><div><span>Hlad</span><strong id="wildlife-hunger"></strong></div><div><span>Žízeň</span><strong id="wildlife-thirst"></strong></div><div><span>Strach</span><strong id="wildlife-fear"></strong></div><div><span>Únava</span><strong id="wildlife-fatigue"></strong></div><div><span>Síla</span><strong id="wildlife-strength"></strong></div></div></div><div id="tab-vlastnosti" class="detail-pane" role="tabpanel" hidden><p class="selection-description">${info.description}</p><div class="storage-items wildlife-traits"><div><span>Březost</span><strong>${clock(traits.gestation)}</strong></div><div><span>Mládě</span><strong>${clock(traits.juvenile)}</strong></div><div><span>Další březost</span><strong>${clock(traits.breedRecovery)}</strong></div><div><span>Max. rychlost</span><strong>${traits.speed.toFixed(1)}</strong></div><div><span>Plachost</span><strong>${traits.shyness}</strong></div><div><span>Vytrvalost</span><strong>${traits.endurance}</strong></div><div><span>Síla</span><strong>${traits.strength}</strong></div></div><span class="resource-tag">${info.resource}</span></div></section>`;
    } else {
      $('#context-content').innerHTML =
        `<section id="object-detail"><div class="selection-title"><span>${info.icon}</span><h2>${objectName(object)}</h2></div><p id="selection-coordinate" class="section-hint">[${Math.round(object.x) + 1}, ${Math.round(object.y) + 1}]</p><p class="selection-description">${info.description}</p>${object.category === 'berries' ? `<p class="health-status">Bobule <strong id="berry-count"></strong></p><meter id="berry-meter" min="0" max="${BERRY_MAX}" low="3" high="7" optimum="10" aria-label="Počet bobulí"></meter>` : ''}<span class="resource-tag">${info.resource}</span></section>`;
    }
    if (hasMissionAction(object, context.scene.settlement.campaign?.mission)) {
      $(traits ? '#tab-stav' : '#object-detail').insertAdjacentHTML(
        'afterbegin',
        '<div id="mission-animal-actions"></div>',
      );
      missionAnimalActions(context.scene, object);
    }
    if (object.category === 'minerals')
      $('#object-detail').insertAdjacentHTML(
        'beforeend',
        `<p id="ore-count" class="health-status">Zbývá ${mineralRemaining(object)} / ${MINERAL_MAX} kusů · neobnovuje se</p>`,
      );
    if (object.kind === 'wreck')
      context.renderStorage(
        context.scene.settlement,
        'wreck-store',
        context.world.highlands ? 'Loď · skladiště' : 'Vrak · skladiště',
      );
    if (window.innerWidth <= 760) context.setSidebar(true);
  }
  return { renderSelection };
}
