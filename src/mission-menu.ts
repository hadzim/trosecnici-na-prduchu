import './mission-menu.css';
import {
  CANNON_MISSION,
  MISSIONS,
  missionUrl,
  missionNumber,
  VOYAGE as route,
  type MissionId,
} from './missions';
import { drawPortrait } from './person-art';
import { SETTLER_PROFILES, createSettler } from './settlers';

const finishedKey = (id: MissionId) => 'prduch-mise-' + id;
export function markComplete(id: MissionId) {
  try {
    localStorage.setItem(finishedKey(id), '1');
  } catch {
    /* The next mission stays accessible offline. */
  }
}
function finished(id: MissionId) {
  try {
    return localStorage.getItem(finishedKey(id)) === '1';
  } catch {
    return false;
  }
}
export function openChart(initial?: MissionId) {
  const dialog = document.querySelector<HTMLDialogElement>('#voyage-chart')!;
  let selected: MissionId = initial ?? route.find((id) => !finished(id)) ?? 1;
  const crew = new Set<number>();
  dialog.innerHTML = `
    <div class="chart-heading"><h2 id="chart-title">Plavba mezi ostrovy</h2><button id="chart-back">Zpět</button></div>
    <div class="chart-map">${route.map((id) => `<button data-mission="${id}" aria-pressed="false">${finished(id) ? '✓ ' : ''}${missionNumber(id)}. ${id === CANNON_MISSION ? 'Děla<span> na obzoru</span>' : MISSIONS[id].name.replace(/ostrov/i, (word) => '<span>' + word + '</span>')}</button>`).join('')}
    </div>
    <section class="mission-intro"><h3></h3><p></p><strong></strong></section>
    <div class="chart-heading"><h3>Vyber posádku <output></output></h3><button id="embark" disabled>Vyplout</button></div>
    <div class="crew-grid">${SETTLER_PROFILES.map((person, i) => `<button data-crew="${i}" title="${person.description}" aria-pressed="false"><canvas aria-hidden="true"></canvas>${person.name}</button>`).join('')}</div>`;
  const embark = dialog.querySelector<HTMLButtonElement>('#embark')!;
  const portraits = dialog.querySelectorAll<HTMLButtonElement>('[data-crew]');
  function refresh() {
    const mission = MISSIONS[selected];
    dialog.querySelector('.mission-intro h3')!.textContent =
      missionNumber(selected) + '. ' + mission.name;
    dialog.querySelector('.mission-intro p')!.textContent = mission.story;
    dialog.querySelector('.mission-intro strong')!.textContent = mission.task;
    dialog.querySelector('output')!.textContent = crew.size + ' / ' + mission.crew;
    embark.disabled = crew.size !== mission.crew;
    for (const node of dialog.querySelectorAll<HTMLElement>('[data-mission]'))
      node.setAttribute('aria-pressed', String(Number(node.dataset.mission) === selected));
    portraits.forEach((node, i) => {
      node.setAttribute('aria-pressed', String(crew.has(i)));
      node.disabled = crew.size >= mission.crew && !crew.has(i);
    });
  }
  for (const id of route)
    dialog.querySelector<HTMLButtonElement>('[data-mission="' + id + '"]')!.onclick = () => {
      selected = id;
      refresh();
    };
  portraits.forEach((node, i) => {
    drawPortrait(node.querySelector('canvas')!, createSettler(i, { x: 0, y: 0 }));
    node.onclick = () => {
      if (crew.has(i)) crew.delete(i);
      else crew.add(i);
      refresh();
    };
  });
  embark.onclick = () => location.assign(missionUrl(selected, [...crew]));
  dialog.querySelector<HTMLButtonElement>('#chart-back')!.onclick = () => dialog.close();
  refresh();
  dialog.showModal();
  dialog.scrollTop = 0;
}
