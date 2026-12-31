import { BUILDING_NAMES } from './definitions';
import type { IslandScene } from './game';
import { markComplete } from './mission-menu';
import { MISSIONS, missionId, type MissionId } from './missions';

export function renderMission(objective: HTMLElement, scene: IslandScene, id: MissionId) {
  const settlement = scene.settlement;
  const campaign = settlement.campaign!;
  const goals = id === 1 ? campaign.goals(settlement) : [];
  const guards = id === 4 ? settlement.cobraCount : 0;
  const stamp = JSON.stringify([id, goals, campaign.complete, guards]);
  if (objective.dataset.stamp === stamp) return;
  objective.dataset.stamp = stamp;
  const next = missionId(id + 1);
  const title = MISSIONS[id].name;
  if (!objective.dataset.mission) {
    document.querySelector('#map-info-button h1')!.textContent = title.toLocaleUpperCase('cs');
    document.querySelector('#map-info-button p')!.textContent = 'Kampaň · ' + id + '. mise';
    document
      .querySelector('#map-info-button')!
      .setAttribute('aria-label', 'Informace o mapě ' + title);
    const help = document.querySelector('#help-dialog p')!;
    help.textContent =
      MISSIONS[id].story +
      ' ' +
      MISSIONS[id].task +
      ' Na ostrově máš čtyři postavy. Luk i kuš potřebují do druhé ruky jeden šíp. Další vyrobíš v kovárně. Hru můžeš uložit přes informace o mapě.';
    objective.dataset.mission = String(id);
    objective.hidden = false;
  }
  if (campaign.complete) {
    markComplete(id);
    objective.innerHTML = `<small>✓ ${id}. MISE · ${title}</small><h2>${id === 1 ? 'Vesnice stojí!' : id === 3 ? 'Kuš je hotová!' : 'Kobra se stala vaší kamarádkou!'}</h2><a href="?vyprava=${next ?? ''}">${next ? 'Další mise · ' + MISSIONS[next].name : 'Zpět na mapu výpravy'} →</a>`;
    return;
  }
  const expanded = objective.querySelector('details')?.open ?? window.innerWidth > 680;
  const list = goals
    .map(
      ({ kind, needed, built }) =>
        `<li class="${built >= needed ? 'done' : ''}">${built >= needed ? '✓' : '○'} ${BUILDING_NAMES[kind]} ${Math.min(needed, built)}/${needed}</li>`,
    )
    .join('');
  const hint =
    id === 1
      ? 'Vyznač stavby na trávě a přístav u břehu ve vodě. V seznamu postav zapni Automatiku.'
      : id === 3
        ? 'Stav na trávě u oázy. Slévárna vyrobí ocel ze železa a uhlí. Do kovárny pošli 2 dřeva, lano a ocel. Objednej kuš tlačítkem +.'
        : guards
          ? `Na mýtině uprostřed džungle hledej korunku. Zbývají strážkyně (${guards}). Vyber strážkyni a pošli střelce. První tři postavy mají kuš a jeden šíp. Další šípy jsou ve vraku.`
          : 'Vyber královnu a pošli k ní trosečníka. Sám si dojde pro lano. Stáj nepotřebuješ.';
  objective.innerHTML = `<details ${expanded ? 'open' : ''}><summary>${id}. ${title} · ${id === 1 ? 'Vesnice ' + goals.reduce((n, g) => n + Math.min(g.built, g.needed), 0) + '/7' : MISSIONS[id].task}</summary>${list ? '<ul>' + list + '</ul>' : ''}<p>${hint}</p></details>`;
}
