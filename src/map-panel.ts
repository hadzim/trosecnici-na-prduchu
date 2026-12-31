import { MISSIONS } from './missions';
import type { IslandScene } from './game';
import { datedDisasterSummary } from './island-disasters';
import type { View } from './panel-state';
import { isCarrier } from './settlers';
import { isJuvenile } from './wildlife';
import { MAP_SIZE, type World } from './world';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
export function createMapPanel(context: {
  scene: IslandScene;
  view: View;
  world: World;
  seed: number;
  icons: Record<string, string>;
}) {
  function renderMapInfo() {
    context.view = { kind: 'map' };
    const land = context.world.tiles.filter(
      (t) => t.terrain === 'grass' || t.terrain === 'sand',
    ).length;
    const mission = context.scene.settlement.campaign?.mission;
    const buildings = context.scene.settlement.buildings;
    const lastDisaster = context.scene.lastDisaster;
    const rows = [
      ...(context.world.highlands
        ? [['Ostrov na výpravě', String(context.scene.islandNumber)]]
        : []),
      ['Rozměry', `${MAP_SIZE} × ${MAP_SIZE} políček`],
      ['Souš', `${land} políček`],
      [
        'Trosečníci',
        String(context.scene.people.filter((p) => p.health > 0 && !isCarrier(p)).length),
      ],
      [
        'Oslíci nosiči',
        String(context.scene.people.filter((p) => p.health > 0 && isCarrier(p)).length),
      ],
      ['Zvířata', String(context.world.objects.filter((o) => o.category === 'animals').length)],
      ['Šelmy', String(context.world.objects.filter((o) => o.category === 'predators').length)],
      ['Mláďata', String(context.world.objects.filter(isJuvenile).length)],
      ['Hotové budovy', String(buildings.filter((b) => b.progress >= 1).length)],
      ['Parcely', String(buildings.filter((b) => b.progress < 1).length)],
      [
        'Kapacita skladů',
        String(context.scene.settlement.storages.reduce((n, s) => n + s.capacity, 0)),
      ],
    ];
    const stamp = JSON.stringify([rows, lastDisaster]);
    if (document.querySelector<HTMLElement>('#map-detail')?.dataset.stamp === stamp) return;
    $('#context-content').innerHTML =
      `<section id="map-detail"><h2>${mission ? MISSIONS[mission].name : context.world.highlands ? 'Hornatý ostrov' : 'Ostrov Prduch'}</h2><p class="section-hint">Přehled tohoto ostrova</p>${lastDisaster ? `<p class="section-hint">${datedDisasterSummary(lastDisaster)}</p>` : ''}<div class="storage-items">${rows.map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join('')}</div></section>`;
    $('#map-detail').dataset.stamp = stamp;
    $('#map-detail').insertAdjacentHTML(
      'beforeend',
      '<div class="save-actions"><button id="save-game" type="button" class="new-island-button">Uložit hru</button><button id="export-game" type="button" class="new-island-button">Stáhnout do souboru</button></div>',
    );
  }
  return { renderMapInfo };
}
