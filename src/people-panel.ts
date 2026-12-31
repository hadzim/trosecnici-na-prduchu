import { EQUIPMENT_KINDS, isArrow, quiverSpace } from './equipment';
import type { IslandScene } from './game';
import { DAYS_PER_YEAR } from './game-time';
import { actionIcon, itemIcon } from './icons';
import type { View } from './panel-state';
import { ACTIONS, ITEMS } from './settlement';
import { toolName } from './settlement-helpers';
import {
  CARRY_CAPACITY,
  actorMaxHealth,
  inventoryCount,
  isCarrier,
  type Settler,
  type WorkAction,
} from './settlers';
import { inTowerZone, towerZones } from './tower-defense';
import {
  MAX_SKILL_LEVEL,
  skillBonus,
  skillLevel,
  skillProgress,
  SKILL_NAMES,
  SKILLS,
} from './skills';
import { isProtected } from './wildlife';
import { type World } from './world';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
export function createPeoplePanel(context: {
  scene: IslandScene;
  view: View;
  world: World;
  seed: number;
  icons: Record<string, string>;
  emptyPanel: () => void;
}) {
  let peoplePage = 0;

  function personActivity(person: Settler) {
    return person.health <= 0
      ? isCarrier(person)
        ? 'Uhynul'
        : 'Vrací se k lodi'
      : (person.workStatus ??
          (person.path.length
            ? `Na cestě · zbývá ${person.path.length} políček`
            : 'Čeká na tvůj pokyn'));
  }
  function renderPeopleList(people: Settler[]) {
    const menu = document.querySelector<HTMLElement>('#people-menu');
    const pageSize = people.length <= 10 ? 10 : 8;
    const pageCount = Math.max(1, Math.ceil(people.length / pageSize));
    peoplePage = menu ? Math.min(peoplePage, pageCount - 1) : 0;
    const visible = people.slice(peoplePage * pageSize, (peoplePage + 1) * pageSize);
    const ids = JSON.stringify([visible.map((person) => person.id), peoplePage, pageCount]);
    if (menu?.dataset.ids !== ids) {
      $('#context-content').innerHTML =
        `<section id="people-menu"><h2>Postavičky</h2><p class="section-hint">Kliknutím vybereš postavu.</p><div class="people-list" role="group" aria-label="Postavičky na ostrově"></div>${pageCount > 1 ? `<nav class="people-pages" aria-label="Stránky seznamu postav"><button type="button" class="people-find" id="people-prev" aria-label="Předchozí postavy" ${peoplePage === 0 ? 'disabled' : ''}>‹</button><span>Strana ${peoplePage + 1} / ${pageCount}</span><button type="button" class="people-find" id="people-next" aria-label="Další postavy" ${peoplePage === pageCount - 1 ? 'disabled' : ''}>›</button></nav>` : ''}</section>`;
      $('#people-menu').dataset.ids = ids;
      if (pageCount > 1)
        for (const [selector, direction] of [
          ['#people-prev', -1],
          ['#people-next', 1],
        ] as const)
          $(selector).addEventListener('click', () => {
            peoplePage += direction;
            renderPeopleList(people);
            const button = $<HTMLButtonElement>(selector);
            (button.disabled ? $('.people-pages button:enabled') : button).focus();
          });
      for (const person of visible) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'people-choice';
        row.dataset.selectPerson = person.id;
        row.innerHTML =
          '<span class="people-summary"><strong></strong><span class="people-health"></span></span><span class="people-work"><small class="people-activity"></small><span class="people-cargo"></span></span>';
        const entry = document.createElement('div');
        entry.className = 'people-list-entry';
        const find = document.createElement('button');
        find.type = 'button';
        find.className = 'person-find people-find';
        find.dataset.findPerson = person.id;
        find.title = `Najít ${person.name} na mapě`;
        find.setAttribute('aria-label', find.title);
        find.innerHTML = context.icons.search;
        entry.append(row, find);
        $('#people-menu .people-list').append(entry);
      }
    }
    for (const [index, person] of visible.entries()) {
      const row = $('#people-menu .people-list').children[index].querySelector<HTMLButtonElement>(
        '.people-choice',
      )!;
      const health = `${Math.round(person.health)} / ${actorMaxHealth(person)}`;
      const activity = personActivity(person);
      row.querySelector('strong')!.textContent = person.name;
      row.querySelector('.people-health')!.textContent = health;
      row.querySelector('.people-activity')!.textContent = activity;
      row.dataset.health =
        person.health <= actorMaxHealth(person) * 0.35
          ? 'low'
          : person.health <= actorMaxHealth(person) * 0.7
            ? 'medium'
            : 'high';
      const carried = person.inventory.filter((item) => item.quantity > 0);
      const cargoLabel =
        carried.map((item) => `${ITEMS[item.kind] ?? item.kind} ×${item.quantity}`).join(', ') ||
        (isCarrier(person) ? 'prázdné brašny' : 'prázdné ruce');
      const cargoStamp = JSON.stringify(carried);
      if (row.dataset.cargo !== cargoStamp) {
        row.querySelector('.people-cargo')!.innerHTML = carried
          .map(
            (item) =>
              `<span class="people-held" title="${ITEMS[item.kind] ?? item.kind} ×${item.quantity}">${itemIcon(item.kind)}<span>${item.quantity}</span></span>`,
          )
          .join('');
        row.dataset.cargo = cargoStamp;
      }
      row.querySelector('.people-cargo')!.setAttribute('aria-label', `V rukou: ${cargoLabel}`);
      row.title = `${activity} · V rukou: ${cargoLabel}`;
      row.setAttribute(
        'aria-label',
        `${person.name}, zdraví ${health}, ${activity}, v rukou: ${cargoLabel}`,
      );
    }
  }
  function renderPeople(people: Settler[], selected: string | null) {
    if (context.view.kind === 'people') {
      renderPeopleList(people);
      return;
    }
    if (context.view.kind !== 'person') return;
    const person = people.find((p) => p.id === selected);
    if (!person) {
      context.emptyPanel();
      return;
    }
    const host = $('#context-content');
    if (!host.querySelector('#person-detail'))
      host.innerHTML = '<section id="person-detail"></section>';
    const detail = $('#person-detail');
    const step = String(context.scene.settlement.campaign?.step ?? '');
    if (detail.dataset.person !== person.id || detail.dataset.campaignStep !== step) {
      const lastSection =
        detail.querySelector<HTMLElement>('#person-skills')?.hidden === false
          ? 'skills'
          : 'overview';
      detail.dataset.person = person.id;
      detail.dataset.campaignStep = step;
      detail.innerHTML = `
        <div class="person-card-header">
          <div class="person-heading"><h3>${person.name}</h3><button id="find-person" class="person-find" title="Najít postavičku na mapě">${context.icons.search}<span>Najít</span></button></div>
          <p id="person-state"></p>
          <p class="health-status"><span id="person-health"></span><span id="person-lives"></span></p>
          <meter id="health-meter" min="0" max="100" low="35" high="70" optimum="100" aria-label="Zdraví"></meter>
          <div class="person-sections" role="group" aria-label="Detail postavy">
            <button type="button" aria-controls="person-overview" data-person-section="overview">Přehled</button>
            <button type="button" aria-controls="person-skills" data-person-section="skills">Dovednosti</button>
          </div>
        </div>
        <div id="person-overview">
          ${isCarrier(person) ? '' : '<p id="person-skill-summary" class="section-hint"></p>'}
          <p id="person-role" hidden>⚔ Bojovník · dvojnásobný zásah a poloviční zranění</p><div id="person-armor"></div>
          <div id="person-actions" role="group" aria-label="${isCarrier(person) ? 'Činnost nosiče' : 'Akce trosečníka'}">${Object.entries(
            ACTIONS,
          )
            .filter(
              ([id]) =>
                (!isCarrier(person) || id === 'carry') &&
                context.scene.settlement.allowsAction(id as WorkAction),
            )
            .map(
              ([id, label]) =>
                `<button data-action="${id}" aria-pressed="false">${actionIcon(id)}<span>${label}</span></button>`,
            )
            .join('')}</div>
          <p id="person-cargo" class="section-hint"></p>
          <div id="person-equipment"></div>
          <button id="leave-house" class="person-stop" hidden>Vyjít z domu</button>
          <p class="selection-description">${person.description}</p>
          <p id="person-protection" class="section-hint"></p>
          <p id="person-location" class="section-hint"></p>
          <button id="give-move" class="new-island-button">Vybrat cíl na mapě</button>
          <button id="stop-person" class="person-stop">Zastavit na nejbližším políčku</button>
        </div>
        <section id="person-skills" aria-label="Dovednosti postavy" tabindex="0" hidden>
          <dl>${SKILLS.filter((skill) => !isCarrier(person) || skill === 'carry')
            .map(
              (skill) =>
                `<div data-skill="${skill}"><dt>${actionIcon(skill)}${SKILL_NAMES[skill]}</dt><dd><strong></strong><progress max="${DAYS_PER_YEAR}" aria-label="Praxe · ${SKILL_NAMES[skill]}" title="Každých ${DAYS_PER_YEAR} dní praxe přidá jednu úroveň a 20 % k rychlosti."></progress><small></small></dd></div>`,
            )
            .join('')}</dl>
        </section>`;
      const sectionButtons = detail.querySelectorAll<HTMLButtonElement>('[data-person-section]');
      const skills = $<HTMLElement>('#person-skills');
      skills.addEventListener('keydown', (event) => {
        if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key))
          event.stopPropagation();
      });
      function showSection(section: string) {
        const wasShowingSkills = !skills.hidden;
        const showSkills = section === 'skills';
        $<HTMLElement>('#person-overview').hidden = section !== 'overview';
        skills.hidden = !showSkills;
        if (wasShowingSkills !== showSkills) host.scrollTop = 0;
        for (const button of sectionButtons)
          button.setAttribute('aria-pressed', String(button.dataset.personSection === section));
      }
      for (const button of sectionButtons)
        button.addEventListener('click', () => showSection(button.dataset.personSection!));
      showSection(lastSection);
    }
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-action]'))
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.action === (person.action ?? 'move')),
      );
    const role = $('#person-role');
    role.hidden = !person.warrior;
    const armor = $('#person-armor'),
      worn = person.equipment?.some((i) => i.kind === 'armor' && i.quantity > 0) ?? false;
    const dressing = context.scene.settlement.jobs.get(person.id)?.kind === 'equip',
      canDress = context.scene.settlement.canWearArmor(person);
    const armorStamp = JSON.stringify([isCarrier(person), worn, dressing, canDress]);
    if (armor.dataset.stamp !== armorStamp) {
      armor.dataset.stamp = armorStamp;
      armor.innerHTML = isCarrier(person)
        ? ''
        : `<button class="armor-toggle" ${worn ? 'data-unequip="armor"' : 'data-wear-armor="true"'} ${!worn && (!canDress || dressing) ? 'disabled' : ''} title="${worn ? 'Sundat brnění. Při plných rukou zůstane na zemi.' : canDress ? 'Obléct brnění z ruky, ze země nebo ze skladu. 300 zdraví, poloviční rychlost.' : 'Brnění není k dispozici.'}">${itemIcon('armor')}<span>${worn ? 'Sundat brnění' : dressing ? 'Jde si obléct brnění' : 'Obléct brnění'}</span></button>`;
    }
    $('#person-cargo').innerHTML =
      `${isCarrier(person) ? 'Brašny' : 'Náklad'} ${inventoryCount(person)}/${CARRY_CAPACITY}: ` +
      (person.inventory
        .map(
          (item) =>
            `<span class="cargo-item">${itemIcon(item.kind)}${ITEMS[item.kind] ?? item.kind} ${item.quantity}</span>`,
        )
        .join(', ') || 'prázdný');
    const gear = $('#person-equipment');
    const availableGear = EQUIPMENT_KINDS.filter(
      (kind) => kind !== 'armor' && context.scene.settlement.hasEquipmentSource(kind),
    );
    const gearStamp = JSON.stringify([
      person.inventory,
      person.equipment,
      person.health > 0,
      availableGear,
    ]);
    if (gear.dataset.stamp !== gearStamp) {
      gear.dataset.stamp = gearStamp;
      if (isCarrier(person))
        gear.innerHTML = `<div class="equipment-controls">${person.inventory.map((item) => `<button data-drop-held="${item.kind}">${itemIcon(item.kind)}Položit</button>`).join('')}</div>`;
      else
        gear.innerHTML = `<p class="section-hint">Ruce ${inventoryCount(person)}/2 · Tělo ${(person.equipment ?? []).map((i) => (isArrow(i.kind) ? i.quantity + '× ' + ITEMS[i.kind] : ITEMS[i.kind])).join(', ') || 'volné'}</p><div class="equipment-controls">${(
          person.equipment ?? []
        )
          .filter((i) => i.kind !== 'armor' && !isArrow(i.kind))
          .map(
            (i) =>
              `<button data-unequip="${i.kind}">${itemIcon(i.kind)}Sundat ${ITEMS[i.kind]}</button>`,
          )
          .join(
            '',
          )}${!person.equipment?.length && person.inventory.some((i) => i.kind === 'quiver') ? '<button data-equip="quiver">' + itemIcon('quiver') + 'Nasadit toulec</button>' : ''}${person.inventory.map((i) => `<button data-drop-held="${i.kind}">${itemIcon(i.kind)}Položit</button>`).join('')}${availableGear
          .map(
            (k) =>
              `<button data-take-gear="${k}" ${(inventoryCount(person) >= CARRY_CAPACITY && !quiverSpace(person, k)) || person.health <= 0 ? 'disabled' : ''} title="Vyzvednout ze země nebo ze skladu">${itemIcon(k)}Vyzvednout ${toolName(k)}</button>`,
          )
          .join('')}</div>`;
    }
    $('#leave-house').hidden = !person.sheltered && !person.tower && !person.study;
    $('#leave-house').textContent = person.study
      ? 'Ukončit studium'
      : person.tower
        ? 'Sestoupit z věže'
        : 'Vyjít z domu';
    $('#person-state').textContent = personActivity(person);
    $('#person-health').textContent =
      `Zdraví ${Math.round(person.health)} / ${actorMaxHealth(person)}`;
    $('#person-lives').textContent = isCarrier(person) ? '' : ` · Životy ${person.lives ?? '∞'}`;
    (document.querySelector('#health-meter') as HTMLMeterElement).max = actorMaxHealth(person);
    (document.querySelector('#health-meter') as HTMLMeterElement).low =
      actorMaxHealth(person) * 0.35;
    (document.querySelector('#health-meter') as HTMLMeterElement).high =
      actorMaxHealth(person) * 0.7;
    (document.querySelector('#health-meter') as HTMLMeterElement).optimum = actorMaxHealth(person);
    (document.querySelector('#health-meter') as HTMLMeterElement).value = person.health;
    $('#person-protection').textContent =
      context.scene.secretModes.hostileAnimals && !person.sheltered && person.health > 0
        ? 'Zvířata útočí i ve skupině a u věží'
        : person.tower
          ? 'Na strážní věži'
          : person.sheltered
            ? person.study
              ? 'V bezpečí při studiu'
              : 'V bezpečí uvnitř domu'
            : person.health <= 0
              ? 'Za chvíli bude opět u lodi.'
              : inTowerZone(person, towerZones(context.scene.settlement.buildings, people))
                ? 'Pod ochranou strážní věže'
                : isProtected(person, people)
                  ? 'Ve skupince · chráněn před šelmami'
                  : 'Sám · pozor na šelmy!';
    $('#person-location').textContent =
      `Políčko [${Math.round(person.x) + 1}, ${Math.round(person.y) + 1}]`;
    let bestSkill = SKILLS[0];
    for (const skill of SKILLS) {
      const row = detail.querySelector(`[data-skill="${skill}"]`);
      if (!row) continue;
      if ((person.skills?.[skill] ?? 0) > (person.skills?.[bestSkill] ?? 0)) bestSkill = skill;
      const { level, days: inLevel } = skillProgress(person, skill);
      const summary = `Úroveň ${level} · +${skillBonus(person, skill)} %`;
      const training =
        level === MAX_SKILL_LEVEL ? 'Nejvyšší úroveň' : `${inLevel} / ${DAYS_PER_YEAR} dní`;
      const label = row.querySelector('strong')!;
      const count = row.querySelector('small')!;
      if (label.textContent !== summary) label.textContent = summary;
      if (count.textContent !== training) {
        count.textContent = training;
        row.querySelector('progress')!.value = inLevel;
      }
    }
    const skillSummary = detail.querySelector('#person-skill-summary');
    if (skillSummary) {
      const level = skillLevel(person, bestSkill);
      const text = person.skills?.[bestSkill]
        ? `${SKILL_NAMES[bestSkill]} · úroveň ${level} · +${skillBonus(person, bestSkill)} %`
        : 'Všechny dovednosti na úrovni 1';
      if (skillSummary.textContent !== text) skillSummary.textContent = text;
    }
    $<HTMLButtonElement>('#give-move').disabled = person.health <= 0;
    $<HTMLButtonElement>('#stop-person').disabled = !person.path.length || person.health <= 0;
  }
  return { personActivity, renderPeopleList, renderPeople };
}
