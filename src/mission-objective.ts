import { BUILDING_NAMES } from './definitions';
import type { IslandScene } from './game';
import { markComplete } from './mission-menu';
import { MISSIONS, missionNumber, nextMission, type MissionId } from './missions';

export function renderMission(objective: HTMLElement, scene: IslandScene, id: MissionId) {
  const settlement = scene.settlement;
  const campaign = settlement.campaign!;
  const goals = id === 1 ? campaign.goals(settlement) : [];
  const guards = id === 4 ? settlement.cobraCount : 0;
  const enemies = id === 7 ? settlement.iceEnemies : [];
  const stamp = JSON.stringify([id, goals, campaign.complete, guards, enemies.map((o) => o.id)]);
  if (objective.dataset.stamp === stamp) return;
  objective.dataset.stamp = stamp;
  const next = nextMission(id);
  const number = missionNumber(id);
  const title = MISSIONS[id].name;
  if (!objective.dataset.mission) {
    document.querySelector('#map-info-button h1')!.textContent = title.toLocaleUpperCase('cs');
    document.querySelector('#map-info-button p')!.textContent = 'Kampaň · ' + number + '. mise';
    document
      .querySelector('#map-info-button')!
      .setAttribute('aria-label', 'Informace o mapě ' + title);
    const help = document.querySelector('#help-dialog p')!;
    help.textContent =
      MISSIONS[id].story +
      ' ' +
      MISSIONS[id].task +
      ' Na ostrově máš čtyři postavy. K luku nebo kuši patří jeden šíp do ruky nebo až pět do toulce na zádech. Další vyrobíš v kovárně. Hru můžeš uložit přes informace o mapě.';
    objective.addEventListener('click', (event) => {
      const target = (event.target as Element).closest<HTMLElement>('[data-find-kind]')?.dataset
        .findKind;
      if (!target) return;
      const origin = scene.people[0];
      const claimed = new Set(
        [...settlement.jobs.values()].filter((job) => job.kind === 'hunt').map((job) => job.target),
      );
      const distance = (o: { x: number; y: number }) => Math.hypot(o.x - origin.x, o.y - origin.y);
      const object = scene.world.objects
        .filter((o) => o.kind === target && !o.tamedBy)
        .sort(
          (a, b) =>
            Number(claimed.has(a.id)) - Number(claimed.has(b.id)) || distance(a) - distance(b),
        )[0];
      if (object) scene.focusObject(object);
      else
        (event.target as HTMLButtonElement).textContent =
          target === 'snake' ? 'Čekej na dalšího hada' : 'Ložiska jsou vytěžená';
    });
    objective.dataset.mission = String(id);
    objective.hidden = false;
  }
  if (campaign.complete) {
    markComplete(id);
    const victories: Record<number, string> = {
      1: 'Vesnice stojí!',
      3: 'Kuš je hotová!',
      4: 'Kobra se stala vaší kamarádkou!',
      5: 'První otrávený šíp je hotový!',
      6: 'Toulec je ušitý!',
      7: 'Kouzlo je zlomené. Ostrovy jsou v bezpečí!',
    };
    objective.innerHTML = `<small>✓ ${number}. MISE · ${title}</small><h2>${victories[id]}</h2><a href="?vyprava=${next ?? ''}">${next ? 'Další mise · ' + MISSIONS[next].name : 'Zpět na mapu výpravy'} →</a>`;
    return;
  }
  const expanded = objective.querySelector('details')?.open ?? window.innerWidth > 680;
  const list = goals
    .map(
      ({ kind, needed, built }) =>
        `<li class="${built >= needed ? 'done' : ''}">${built >= needed ? '✓' : '○'} ${BUILDING_NAMES[kind]} ${Math.min(needed, built)}/${needed}</li>`,
    )
    .join('');
  function find(kind: string, title: string) {
    return `<button data-find-kind="${kind}">${title}</button>`;
  }
  const iceTargets = [
    ['bandit', 'Loupežníci'],
    ['polarBear', 'Medvěd'],
    ['wizard', 'Čaroděj'],
  ].map(([kind, label]) => {
    const left = enemies.filter((o) => o.kind === kind).length;
    return left
      ? find(kind, label + (left > 1 ? ' · ' + left : ''))
      : '<span class="done">✓ ' + label + '</span>';
  });
  const hint =
    id === 5
      ? 'Najdi fialovou skálu a pošli k ní horníka. Postav kovárnu a tlačítkem + objednej otrávený šíp za 1 jed a 1 dřevo. Pomůže ti Automatika.<br>' +
        find('poison', 'Ukázat krystaly')
      : id === 6
        ? 'První postava má kuš a šíp. Klikni na hada a vyber střelce. V krejčovně objednej toulec za 1 hadí kůži. Nosič přinese kůži z místa lovu.<br>' +
          find('snake', 'Ukázat hada')
        : id === 7
          ? 'Klikni na protivníka a vyber střelce. Na čaroděje a medvěda platí jen otrávené šípy. Každý začíná s pěti v toulci. Zkus poslat víc střelců najednou.<br>' +
            iceTargets.join(' ')
          : id === 1
            ? 'Vyznač stavby na trávě a přístav u břehu ve vodě. U každé postavy zapni Automatiku.'
            : id === 3
              ? 'Stav na trávě u oázy. Slévárna vyrobí ocel ze železa a uhlí. Do kovárny pošli 2 dřeva, lano a ocel. Objednej kuš tlačítkem +.'
              : guards
                ? `Na mýtině uprostřed džungle hledej korunku. Zbývají strážkyně (${guards}). Vyber strážkyni a pošli střelce. První tři postavy mají kuš a jeden šíp. Další šípy jsou ve vraku.`
                : 'Vyber královnu a pošli k ní trosečníka. Sám si dojde pro lano. Stáj nepotřebuješ.';
  objective.innerHTML = `<details ${expanded ? 'open' : ''}><summary>${number}. ${title} · ${id === 1 ? 'Vesnice ' + goals.reduce((n, g) => n + Math.min(g.built, g.needed), 0) + '/7' : MISSIONS[id].task}</summary>${list ? '<ul>' + list + '</ul>' : ''}<p>${hint}</p></details>`;
}
