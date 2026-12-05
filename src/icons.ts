// Small toy-like pictograms shared by storage, cargo, and action buttons.
const axe='<path d="m7 21 9-17" stroke="#b58a54" stroke-width="3"/><path d="m12 6 3-3 7 4-5 6-5-3Z" fill="#b7d2d6" stroke="#526f79"/>';
const pickaxe='<path d="m7 21 8-16" stroke="#b58a54" stroke-width="3"/><path d="M4 8Q14 0 22 12L14 7Z" fill="#c6dadd" stroke="#607e88"/>';
const hammer='<path d="m5 21 10-14" stroke="#b58a54" stroke-width="3"/><path d="m9 5 4-4 10 7-4 5Z" fill="#b7d2d6" stroke="#526f79"/>';
const ore=(color:string)=>`<path d="m4 18 2-9 7-5 7 6 1 9-10 3Z" fill="${color}" stroke="#344e52"/><path d="m6 9 7 4 7-3m-7 3-2 9" fill="none" stroke="#ffffff" opacity=".4"/>`;
const itemPaths:Record<string,string>={
  axe,pickaxe,hammer,
  wood:'<path d="m3 15 11-9 7 5-11 10Z" fill="#a37542"/><ellipse cx="7" cy="18" rx="4" ry="3" fill="#dfb978" transform="rotate(35 7 18)"/><path d="m9 13 7-5m-4 9 7-5" stroke="#624b34"/>',
  stone:ore('#a8b7ac'),iron:ore('#be8966'),coal:ore('#45565b'),gold:ore('#e8c34f'),
  meat:'<path d="m5 17 11-10m-13 12 3 2m10-16 3 2" stroke="#eee3bb" stroke-width="4" stroke-linecap="round"/><path d="M7 15C1 8 10 1 16 6s5 12-1 13Z" fill="#c6756b" stroke="#efb29b" stroke-width="2"/>',
};
const actionPaths:Record<string,string>={
  move:'<path d="M4 19h6V6m-5 5 5-5 5 5M14 19h6" fill="none" stroke="#d8eaaa" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
  chop:axe,stone:pickaxe,mine:ore('#e8c34f'),
  hunt:'<path d="M6 4Q22 12 6 21L10 12Z" fill="none" stroke="#d3aa6c" stroke-width="2"/><path d="M3 12h18m-4-3 4 3-4 3" fill="none" stroke="#e8eccc" stroke-width="2"/>',
  build:hammer,
  auto:'<path d="m12 2 2.5 6 6.5 1-5 4 1.5 7-5.5-3.5L6 20l1-7-5-4 7-1Z" fill="#e8cb68" stroke="#fff0ad"/>',
};
function svg(path:string) {return `<svg class="game-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${path}</svg>`;}
export const itemIcon=(kind:string)=>svg(itemPaths[kind]??ore('#a8b7ac'));
export const actionIcon=(action:string)=>svg(actionPaths[action]??actionPaths.auto);
