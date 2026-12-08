import type { IslandScene } from './game';
import { itemIcon } from './icons';
import type { View } from './panel-state';
import { ITEMS } from './settlement';
import { type World } from './world';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
export function createGroundPanel(context: {
  scene: IslandScene;
  view: View;
  world: World;
  seed: number;
  icons: Record<string, string>;
  emptyPanel: () => void;
}) {
  function groundItemsAt(x: number, y: number) {
    const items: Record<string, number> = {};
    for (const pile of context.scene.deathSites)
      if (Math.round(pile.x) === x && Math.round(pile.y) === y) {
        for (const item of pile.items)
          if (item.quantity > 0) items[item.kind] = (items[item.kind] ?? 0) + item.quantity;
      }
    return items;
  }
  function groundItemRows(items: Record<string, number>) {
    return Object.entries(items)
      .map(
        ([kind, quantity]) =>
          `<div><span class="item-label">${itemIcon(kind)}${ITEMS[kind] ?? kind}</span><strong>${quantity}</strong></div>`,
      )
      .join('');
  }
  function renderDrop(index: number) {
    context.view = { kind: 'drop', index };
    const pile = context.scene.deathSites[index];
    if (!pile) {
      context.emptyPanel();
      return;
    }
    const x = Math.round(pile.x),
      y = Math.round(pile.y);
    $('#context-content').innerHTML =
      `<section id="ground-detail"><h2>Předměty na zemi</h2><p class="section-hint">[${x + 1}, ${y + 1}]</p><div class="storage-items">${groundItemRows(groundItemsAt(x, y)) || '<p>Všechny předměty už jsou přenesené.</p>'}</div><p>Vyber postavu a pravým tlačítkem na předmět zadej přenášení. Bez nástrojů unese dva kusy.</p></section>`;
  }
  function renderTile(x: number, y: number) {
    const tile = context.world.tileAt(x, y);
    const items = groundItemsAt(x, y);
    const stamp = JSON.stringify([x, y, tile?.terrain, items]);
    if (
      context.view.kind === 'tile' &&
      document.querySelector<HTMLElement>('#tile-detail')?.dataset.stamp === stamp
    )
      return;
    context.view = { kind: 'tile', x, y };
    $('#context-content').innerHTML =
      `<section id="tile-detail"><h2>Políčko [${x + 1}, ${y + 1}]</h2><p>${tile?.terrain === 'grass' ? 'Travnatá plocha' : tile?.terrain === 'sand' ? 'Písečná pláž' : tile?.terrain === 'shallows' ? 'Mělká voda' : tile?.terrain === 'pond' ? 'Jezírko' : 'Moře'}</p><section id="ground-detail"><h3>Předměty na zemi</h3><div class="storage-items">${groundItemRows(items) || '<p>Na zemi nic neleží.</p>'}</div></section><p class="section-hint">Stavby vybereš ikonou kladiva nad levým menu.</p></section>`;
    $('#tile-detail').dataset.stamp = stamp;
  }
  return { groundItemsAt, groundItemRows, renderDrop, renderTile };
}
