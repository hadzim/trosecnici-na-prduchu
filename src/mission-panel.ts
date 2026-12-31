import { BUILDING_NAMES, ITEMS, type Building } from './definitions';
import { demolitionControls } from './demolition-controls';
import type { IslandScene } from './game';
import { buildingIcon, itemIcon } from './icons';
import { mineProducts } from './missions';
import { actorMaxHealth, isCarrier } from './settlers';

export const missionBlurb: Record<string, string> = {
  mine: 'Těží kámen a jeden druh rudy podle místa.',
  herbalist: 'Vyléčí dva trosečníky během jednoho dne.',
  armory: 'Z dělníka vycvičí bojovníka za jeden meč.',
};
export function missionPanel(scene: IslandScene, b: Building) {
  const { kind } = b;
  const store = scene.settlement.storages.find((s) => s.id === b.id);
  const blades = store?.items.sword ?? 0;
  const products = mineProducts(b);
  const busy = [...scene.settlement.jobs.values()].filter(
    (j) => j.target === b.id && j.kind === 'train',
  ).length;
  const intro =
    kind === 'armory'
      ? `<p>Meče ve zbrojírně <b>${blades} / 5</b></p><p>Meč sem přinese nosič. Výcvik trvá den. Bojovník způsobí dvojnásobné zranění a sám utrpí polovinu.</p>`
      : kind === 'mine'
        ? '<p>Vyber horníka a surovinu. Každý den vytěží jeden kus před vchod. Skončí, když mu zadáš jinou práci.</p>'
        : '<p>Po uzdravení vyjde postava sama ven.</p>';
  const people = scene.people
    .filter((p) => !isCarrier(p) && p.health > 0)
    .map((person) => {
      const job = scene.settlement.jobs.get(person.id);
      const here =
        person.sheltered === b.id ||
        (job?.target === b.id && ['extract', 'train', 'shelter'].includes(job.kind));
      const label = kind === 'armory' ? (person.warrior ? 'Bojovník' : 'Vycvičit') : 'Léčit';
      const blocked =
        kind === 'armory'
          ? person.warrior || blades <= busy
          : person.health >= actorMaxHealth(person) || scene.settlement.entryBlockReason(person, b);
      const button = (name: string, product = '', disabled = false) =>
        `<button class="person-stop" data-mission-work="${person.id}" data-site="${b.id}" data-product="${product}" ${disabled ? 'disabled' : ''}>${name}</button>`;
      return `<div class="mission-worker"><strong>${person.name}</strong> · ${Math.ceil(person.health)} / ${actorMaxHealth(person)}<div>${here ? button('Zastavit' + (job?.item ? ' · ' + ITEMS[job.item] : ''), 'stop') : kind === 'mine' ? products.map((item) => button(itemIcon(item) + ITEMS[item], item)).join('') : button(label, '', !!blocked)}</div></div>`;
    })
    .join('');
  const html = `<section id="building-detail"><h2 class="building-heading">${buildingIcon(kind)}${BUILDING_NAMES[kind]}</h2><p>${missionBlurb[kind]}</p>${intro}${people}${demolitionControls(b, true)}</section>`;
  const content = document.querySelector<HTMLElement>('#context-content')!;
  const previous = content.querySelector<HTMLElement>('#building-detail');
  if (previous?.dataset.stamp === html) return;
  content.innerHTML = html;
  content.querySelector<HTMLElement>('#building-detail')!.dataset.stamp = html;
}
