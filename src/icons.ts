// Small toy-like pictograms shared by storage, cargo, and action buttons.
const axe =
  '<path d="m7 21 9-17" stroke="#b58a54" stroke-width="3"/><path d="m12 6 3-3 7 4-5 6-5-3Z" fill="#b7d2d6" stroke="#526f79"/>';
const pickaxe =
  '<path d="m7 21 8-16" stroke="#b58a54" stroke-width="3"/><path d="M4 8Q14 0 22 12L14 7Z" fill="#c6dadd" stroke="#607e88"/>';
const hammer =
  '<path d="m5 21 10-14" stroke="#b58a54" stroke-width="3"/><path d="m9 5 4-4 10 7-4 5Z" fill="#b7d2d6" stroke="#526f79"/>';
const spade =
  '<path d="m7 4 3-2 2 3-3 2Zm3 3 6 8" fill="none" stroke="#c49b5c" stroke-width="2.5"/><path d="m11 16 7-5 4 6q0 4-4 5Z" fill="#afc7cc" stroke="#56747d"/>';
const ore = (color: string) =>
  `<path d="m4 18 2-9 7-5 7 6 1 9-10 3Z" fill="${color}" stroke="#344e52"/><path d="m6 9 7 4 7-3m-7 3-2 9" fill="none" stroke="#ffffff" opacity=".4"/>`;
const itemPaths: Record<string, string> = {
  axe,
  pickaxe,
  hammer,
  spade,
  steel:
    '<path d="m3 9 14-4 5 5-14 5Z" fill="#d3dfe0"/><path d="m3 9 5 6 14-5v5L8 20l-5-6Z" fill="#829eac"/>',
  sword:
    '<path d="m8 17 10-14 2 5-9 12Z" fill="#cddde1"/><path d="m5 15 9 6m-9 2 5-7" stroke="#b58a54" stroke-width="3"/>',
  shield: '<path d="m4 5 8-3 8 3-2 12-6 5-6-5Z" fill="#5086aa" stroke="#c5d7dc" stroke-width="2"/>',
  armor:
    '<path d="m2 6 6-4 4 4 4-4 6 4-3 6-3-2 1 11H7l1-11-3 2Z" fill="#abc0cc" stroke="#e1e9e5"/>',
  poison:
    '<path d="M5 8 12 1 19 8 16 21 9 23Z" fill="#c459eb"/><path d="m5 8 8 3-4 12M5 8l7-7 1 10" fill="#faaeff"/>',
  poisonArrow:
    '<path d="M4 20 18 6" stroke="#e5b477" stroke-width="2"/><path d="M10 5 22 2 19 14z" fill="#e277ff"/><path d="M2 22v-6l6-6v6h6l-6 6z" fill="#a2d662"/>',
  snakeSkin:
    '<path d="M6 4 19 8 5 16 18 20" fill="none" stroke="#8eb861" stroke-linecap="round" stroke-linejoin="round" stroke-width="6"/><path d="M6 4 19 8 5 16 18 20" fill="none" stroke="#ffe0a2" stroke-dasharray="2 3" stroke-width="3"/>',
  quiver:
    '<path d="M7 2v10m5-11v10m5-9v10" stroke="#e08a5e" stroke-width="3"/><path d="M5 8H19l-2 14H7z" fill="#a55e3c" stroke="#ffda88" stroke-width="2"/>',
  arrow:
    '<path d="M4 20 18 6" stroke="#e5b477" stroke-width="2"/><path d="M11 5 22 2 19 13z" fill="#d8e3f0"/><path d="M2 22v-6l6-6v6h6l-6 6z" fill="#ef8556"/>',
  crossbow:
    '<path d="M12 23V4M2 12Q12 3 22 12" fill="none" stroke="#cf9562" stroke-width="3"/><path d="M2 12 12 18 22 12" fill="none" stroke="#ffdead"/><path d="M8 6 12 0 16 6" fill="#bfd1e5"/>',
  bow: '<path d="M7 2q20 10 0 20V2" fill="none" stroke="#b58a54" stroke-width="2"/>',

  rope: '<circle cx="12" cy="12" r="7" fill="none" stroke="#c9a46a" stroke-width="3"/><circle cx="12" cy="12" r="3" fill="none" stroke="#8b6a43" stroke-width="2"/><path d="M18 8c2 1 3 3 3 5" fill="none" stroke="#b08a55" stroke-width="2.5"/>',
  wood: '<path d="m3 15 11-9 7 5-11 10Z" fill="#a37542"/><ellipse cx="7" cy="18" rx="4" ry="3" fill="#dfb978" transform="rotate(35 7 18)"/><path d="m9 13 7-5m-4 9 7-5" stroke="#624b34"/>',
  stone: ore('#a8b7ac'),
  iron: ore('#be8966'),
  coal: ore('#45565b'),
  gold: ore('#e8c34f'),
  goldBrick:
    '<path d="m3 9 14-4 5 5-14 5Z" fill="#ffe696"/><path d="m3 9 5 6 14-5v5L8 20l-5-6Z" fill="#ca9234"/>',
  berries:
    '<path d="M12 9c-1-5 2-7 7-6-1 4-3 6-7 6Z" fill="#86a55f"/><g fill="#ce698e" stroke="#74354f"><circle cx="7" cy="12" r="4"/><circle cx="16" cy="12" r="4"/><circle cx="11" cy="18" r="4"/></g>',
  meat: '<path d="m5 17 11-10m-13 12 3 2m10-16 3 2" stroke="#eee3bb" stroke-width="4" stroke-linecap="round"/><path d="M7 15C1 8 10 1 16 6s5 12-1 13Z" fill="#c6756b" stroke="#efb29b" stroke-width="2"/>',
};
const actionPaths: Record<string, string> = {
  move: '<path d="M4 19h6V6m-5 5 5-5 5 5M14 19h6" fill="none" stroke="#d8eaaa" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
  chop: axe,
  gather: itemPaths.berries,
  stone: pickaxe,
  mine: ore('#e8c34f'),
  hunt: '<path d="M6 4Q22 12 6 21L10 12Z" fill="none" stroke="#d3aa6c" stroke-width="2"/><path d="M3 12h18m-4-3 4 3-4 3" fill="none" stroke="#e8eccc" stroke-width="2"/>',
  catch:
    '<path d="M8 19c-4-3-2-10 3-12s10 2 9 7-8 7-11 4" fill="none" stroke="#d3aa6c" stroke-width="2.2"/><path d="m17 11 4-6" stroke="#e8eccc" stroke-width="2" stroke-linecap="round"/>',
  build: hammer,
  terrain: spade,
  carry:
    '<path d="m6 8 6-3 6 3-6 3Z" fill="#e3bd78"/><path d="m6 8 6 3v9l-6-3Z" fill="#ae8051"/><path d="m12 11 6-3v9l-6 3Z" fill="#c79c60"/><path d="M3 11v7l5 4m13-11v7l-5 4" fill="none" stroke="#e9d999" stroke-width="2.5"/>',
  auto: '<path d="m12 2 2.5 6 6.5 1-5 4 1.5 7-5.5-3.5L6 20l1-7-5-4 7-1Z" fill="#e8cb68" stroke="#fff0ad"/>',
};
function svg(path: string) {
  return `<svg class="game-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${path}</svg>`;
}
export const itemIcon = (kind: string) => svg(itemPaths[kind] ?? ore('#a8b7ac'));
export const actionIcon = (action: string) => svg(actionPaths[action] ?? actionPaths.auto);

const buildingPaths = {
  harbor:
    '<path d="m3 36 14-7 11 5-15 9Z" fill="#c6a472"/><path d="m3 36 10 7 15-9v4l-15 9L3 40Z" fill="#876444"/><path d="M5 41v5m8-1v3m14-11v7" stroke="#58422e" stroke-width="2"/><path d="m12 29 18-9 13-1-3 10-19 10-8-4Z" fill="#8c563c"/><path d="m12 29 18-9 13-1-9 8-15 7Z" fill="#d2a772"/><path d="M25 29V5" stroke="#684631" stroke-width="2"/><path d="M27 6 39 17l-12 6Z" fill="#f3e8c1"/><path d="m23 9-8 17 8-1Z" fill="#d8caa6"/>',
  charcoal:
    '<path d="m3 34 21-10 21 10-21 11Z" fill="#a49275"/><path d="m7 30 3-13 9-7 12 1 8 8 3 12-10 8H16Z" fill="#866d56"/><path d="m10 17 9-7 12 1 8 8-14 5Z" fill="#b79b7c"/><path d="M20 14V8h10v7l-4 3Z" fill="#655246"/><path d="M20 38V28l8-4 7 3v10Z" fill="#3e2e29"/><path d="m23 35 6-5 3 4-4 3Z" fill="#dc7648"/>',
  herbalist:
    '<path d="M5 22h38v20H5" fill="#f3d9a1"/><path d="M1 22 24 3 47 22" fill="#6ba358"/><path d="M24 24v16m-8-8h16" stroke="#589449" stroke-width="5"/>',
  tailor:
    '<path d="M7 19h34v22H7z" fill="#f3cf95"/><path d="M2 20 14 6h20l12 14Z" fill="#a85184"/><path d="M7 20h34v5H7z" fill="#fff1cd"/><path d="M8 20h32" stroke="#b74054" stroke-width="7" stroke-dasharray="5 6"/><path d="M12 41V27h11v14" fill="#774535"/><path d="M28 29l8 9m-8 0 8-9" stroke="#594074" stroke-width="3"/>',
  armory:
    '<path d="M5 42V7h9v8h6V7h8v8h6V7h9v35" fill="#879ca0"/><path d="M15 20h18v10l-9 9-9-9" fill="#bf5134"/><path d="M24 22v12m-5-8h10" stroke="#ffe0a6" stroke-width="2"/>',
  mine: '<path d="M2 42 8 15 24 4 41 16 46 42" fill="#808b91"/><path d="M12 42V20h24v22" stroke="#ae7444" stroke-width="4" fill="#29262c"/><path d="M21 25l-4 18m10-18 4 18" stroke="#e0bc79" stroke-width="2"/>',
  school:
    '<path d="m6 22 18 9v14L6 36Z" fill="#c6a575"/><path d="m24 31 18-9v14l-18 9Z" fill="#ead7ad"/><path d="m4 20 18-13 22 12-20 11Z" fill="#618775"/><path d="m4 20 20 10 20-11v4L24 34 4 24Z" fill="#446b60"/><path d="m9 29 7 4v5l-7-4Zm25 2 5-3v5l-5 3Z" fill="#8caeac"/><path d="m26 35 6-3v9l-6 3Z" fill="#84573c"/>',
  academy:
    '<path d="m5 21 19 9v16L5 37Z" fill="#b8af97"/><path d="m24 30 19-9v16l-19 9Z" fill="#e1d8bd"/><path d="m3 20 19-14 23 13-21 11Z" fill="#537b97"/><path d="m3 20 21 10 21-11v4L24 34 3 24Z" fill="#365775"/><path d="M32 14V5l6-3v9Z" fill="#d9b866"/><path d="m8 29 6 3v5l-6-3Zm27 0 5-3v5l-5 3Z" fill="#7fa6ae"/><path d="m26 35 7-4v9l-7 4Z" fill="#6c5346"/>',
  house:
    '<path d="m7 20 17 8v17L7 37Z" fill="#d1cdb5"/><path d="m24 28 17-8v17l-17 8Z" fill="#e4e6d9"/><path d="m4 15 20-10 20 10-20 10Z" fill="#218c9b"/><path d="m4 15 20 10 20-10v5L24 30 4 20Z" fill="#f1e7c7"/><path d="m4 15 20 10v3L4 18Z" fill="#17616f"/><path d="m24 25 20-10v3L24 28Z" fill="#1b7482"/><path d="m11 25 8 4v13l-8-4Z" fill="#705238"/><path d="m12 27 6 3v5l-6-3Z" fill="#a7beb8"/><path d="m15 29 0 5m-3-4 6 3" stroke="#493a2b" stroke-width="1"/><circle cx="17" cy="37" r="1" fill="#d6b46f"/><path d="m29 30 7-3v7l-7 3Z" fill="#719ea6" stroke="#f8f2d6"/><g fill="#53acb4"><ellipse cx="16" cy="14" rx="2.4" ry="1.3"/><ellipse cx="24" cy="10" rx="2.4" ry="1.3"/><ellipse cx="24" cy="18" rx="2.4" ry="1.3"/><ellipse cx="32" cy="14" rx="2.4" ry="1.3"/></g>',
  warehouse:
    '<path d="m6 22 18 9v14L6 36Z" fill="#c3ac7f"/><path d="m24 31 18-9v14l-18 9Z" fill="#e1c897"/><path d="m6 22 11-17 18 9-11 17Z" fill="#81613e"/><path d="m17 5 18 9 10 9-10-2Z" fill="#b38a5b"/><path d="m24 31 11-17 10 9Z" fill="#f0dfb8"/><path d="m29 32 9-4v12l-9 4Z" fill="#72583b"/><path d="m7 30 7-3 7 3-7 4Z" fill="#e0bc80"/><path d="m7 30 7 4v9l-7-4Z" fill="#a37e49"/><path d="m14 34 7-4v9l-7 4Z" fill="#bd9359"/><path d="m8 34 5 3m-5 1 5 3m3-4 4-2" stroke="#795b3e" stroke-width="1.2"/><path d="m7 22 17 9m-17-2 17 9" fill="none" stroke="#9b835b" stroke-width="1"/>',
  pantry:
    '<path d="m7 22 17 9v14L7 36Z" fill="#ad9b7c"/><path d="m24 31 17-9v14l-17 9Z" fill="#d5c4a4"/><path d="m4 22 12-15 17 9-12 15Z" fill="#577a66"/><path d="m16 7 17 9 11 6-17-9Z" fill="#78947b"/><path d="m21 31 12-15 11 6Z" fill="#aeba91"/><path d="m30 30 7-4v12l-7 4Z" fill="#526557"/><g fill="#a34b6c"><circle cx="11" cy="30" r="2"/><circle cx="16" cy="32" r="2"/><circle cx="13" cy="34" r="2"/></g>',
  market:
    '<path d="m3 32 21-10 21 10-21 11Z" fill="#cbb591"/><path d="m3 32 21 11 21-11v4L24 47 3 36Z" fill="#947656"/><path d="M7 32V18m17 23V25m16 7V17" stroke="#815333" stroke-width="2.5"/><path d="m3 17 21-8 21 10-21 8Z" fill="#f1dfae"/><path d="m8 19 21-8 5 2-21 9Zm10 5 21-8 6 3-21 8Z" fill="#b85b43"/><path d="m3 17 21 10 21-8v4l-21 8L3 21Z" fill="#a45b40"/><path d="m28 32 8-4 5 3-8 4Z" fill="#d0a367"/><path d="m28 32 5 3 8-4v5l-8 4-5-3Z" fill="#95633b"/>',
  tower:
    '<path d="m10 22 8 3v18l-8-4Zm21 3 8-4v18l-8 4Z" fill="#815333"/><path d="m14 26 4-1v18l-4 2Zm17-1 4 2v18l-4-2Z" fill="#54382a"/><path d="m17 35 7-4 8 4-8 4Z" fill="#9eca3e"/><path d="m6 18 18-9 18 9-18 9Z" fill="#c1965d"/><path d="m6 18 18 9 18-9v5l-18 9-18-9Z" fill="#947044"/><path d="M8 18v-8m8 12v-8m8 13v-9m9 4v-8m7 4v-8M8 10l16 8 16-8" fill="none" stroke="#e1b976" stroke-width="2.5"/><path d="M31 17V2" stroke="#302d28" stroke-width="2"/><path d="m32 2 13 3-3 3 3 3-13-3Z" fill="#f3cb31"/><path d="M15 12V6m9 10V9" stroke="#d7a2c6" stroke-width="3"/><path d="m8 41 16 6 16-6-16-5Z" fill="#775139"/>',
  stable:
    '<path d="m4 22 20-11 20 11-20 11Z" fill="#b65f45"/><path d="m4 22 20 11 20-11v5L24 38 4 27Z" fill="#8f4a37"/><path d="m8 24 16 9 16-9v11l-16 9-16-9Z" fill="#e8d7ad"/><path d="m8 24 16 9v11l-16-9Z" fill="#cbb98f"/><path d="m18 30 6 3v11l-6-3Z" fill="#775434"/><path d="m19 31 4 2v4l-4-2Z" fill="#b19166"/><path d="m30 32 6-3v6l-6 3Z" fill="#7e99a0" stroke="#f2e6c4"/><path d="m8 38 8 5m-8-1 8 5m20-9-8 5m8-1-8 5" fill="none" stroke="#b28b55" stroke-width="2"/><path d="m4 22 20-11 20 11" fill="none" stroke="#7d3f2e" stroke-width="2"/>',
};
export const buildingIcon = (kind: string) =>
  `<svg class="game-icon building-icon" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${buildingPaths[kind as keyof typeof buildingPaths] ?? buildingPaths.warehouse}${['foundry', 'smithy', 'toolshop'].includes(kind) ? '<path d="M35 17V3h7v19" fill="#817566"/>' + (kind === 'toolshop' ? '<path d="m15 35 12-17m-3 0 9 6" stroke="#cddde1" stroke-width="3"/>' : '<path d="M14 37q-7-8 4-17-1 8 5 10 5 8-9 7" fill="#efaa47"/>') : ''}</svg>`;
