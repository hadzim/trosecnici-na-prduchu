import { itemIcon, actionIcon } from './icons';
import './style.css';
import { createGame } from './game';
import type { Settler, WorkAction } from './settlers';
import { ACTIONS, ITEMS, COSTS, BUILDING_NAMES, type Building, type Settlement } from './settlement';
import { isProtected } from './wildlife';
import { MAP_SIZE, SPECIES, type Category, type World, type WorldObject } from './world';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const icon = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
const icons = {
  menu: icon('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  help: icon('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .5c0 2-2.5 2-2.5 4M12 17h.01"/>'),
  plus: icon('<path d="M12 5v14M5 12h14"/>'),
  minus: icon('<path d="M5 12h14"/>'),
  home: icon('<path d="m3 11 9-8 9 8M6 9v11h12V9M10 20v-6h4v6"/>'),
  grid: icon('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16"/>'),
  pause: icon('<path d="M8 5v14M16 5v14"/>'),
  play: icon('<path d="m8 5 11 7-11 7Z"/>'),
  copy: icon('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M15 8V4H4v11h4"/>'),
  refresh: icon('<path d="M19 8a8 8 0 1 0 1 8M19 3v5h-5"/>'),
  check: icon('<path d="m5 12 4 4 10-10"/>'),
  close: icon('<path d="m6 6 12 12M6 18 18 6"/>'),
  people: icon('<circle cx="9" cy="8" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v1"/>'),
  mouse: icon('<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 6v4"/>'),
};

$('#brand-icon').innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="m5 25 14-8 16 8-16 9z" fill="#718d50"/><path d="m5 25 14 9v4L5 29z" fill="#547747"/><path d="m19 34 16-9v4l-16 9z" fill="#365f42"/><path d="M18 25V10h4v15" fill="#7d6340"/><path d="m11 18 9-14 10 14z" fill="#426f47"/><path d="m13 12 7-11 8 11z" fill="#5a8550"/></svg>';
$('#menu-toggle').innerHTML = icons.menu;
$('#help-button').innerHTML = `${icons.help}<span>Jak hrát</span>`;
$('#zoom-in').innerHTML = icons.plus;
$('#zoom-out').innerHTML = icons.minus;
$('#fit-map').innerHTML = icons.home;
$('#toggle-grid').innerHTML = icons.grid;
$('#toggle-motion').innerHTML = icons.pause;
$('#copy-seed').innerHTML = icons.copy;
$('#new-island').innerHTML = `${icons.refresh}Objevit jiný ostrov`;
$('#close-help').innerHTML = icons.close;
$('#controls-hint').innerHTML = `${icons.mouse}<span>${navigator.maxTouchPoints > 0 ? 'Táhni prstem · dvěma prsty přibližuj' : 'Táhni pro posun · kolečkem přibližuj · kliknutím prozkoumej'}</span>`;

function parseSeed(value: string | null) { const number = Number(value); return Number.isInteger(number) && number > 0 && number <= 999999 ? number : null; }
function savedSeed() { try { return parseSeed(localStorage.getItem('prduch-seed')); } catch { return null; } }
let seed = parseSeed(new URL(location.href).searchParams.get('mapa')) ?? savedSeed() ?? 2406;
let world: World;
let gridVisible = false;
let motionPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function saveSeed(push = false) {
  const url = new URL(location.href); url.searchParams.set('mapa', String(seed));
  if (push) history.pushState({}, '', url); else history.replaceState({}, '', url);
  try { localStorage.setItem('prduch-seed', String(seed)); } catch { /* The map also lives in the URL when storage is disabled. */ }
}
saveSeed();

function setSidebar(open: boolean, nonModal = false) {
  $('#sidebar').classList.toggle('open', open);
  $('#sidebar-scrim').hidden = !open || nonModal;
  $('#menu-toggle').setAttribute('aria-expanded', String(open));
  $('#menu-toggle').setAttribute('aria-label', open ? 'Zavřít průzkumnický deník' : 'Otevřít průzkumnický deník');
}
$('#menu-toggle').addEventListener('click', () => setSidebar(!$('#sidebar').classList.contains('open')));
$('#sidebar-scrim').addEventListener('click', () => setSidebar(false));

type View = { kind: 'none' } | {kind:'map'} | { kind: 'person'; id: string } | { kind: 'object'; id: string } | { kind: 'building'; id: string } | {kind:'tile';x:number;y:number};
let view: View = { kind: 'none' };
function renderLayers() {} // Population is inspected on the map.
function emptyPanel() {
  view = { kind: 'none' };
  $('#context-content').innerHTML = '<div class="empty-inspector">🏝<h2>Prozkoumej ostrov</h2><p>Klikni na postavu, zvíře, strom nebo budovu. Tady se zobrazí jen to, co právě vybereš.</p><p>Vrak slouží jako první skladiště.</p></div>';
}
function renderMapInfo() {
  view={kind:'map'};
  const land=world.tiles.filter(t=>t.terrain==='grass'||t.terrain==='sand').length;
  const buildings=scene.settlement.buildings;
  const rows=[
    ['Rozměry',`${MAP_SIZE} × ${MAP_SIZE} políček`],
    ['Souš',`${land} políček`],
    ['Trosečníci',String(scene.people.filter(p=>p.health>0).length)],
    ['Zvířata',String(world.objects.filter(o=>o.category==='animals').length)],
    ['Šelmy',String(world.objects.filter(o=>o.category==='predators').length)],
    ['Hotové budovy',String(buildings.filter(b=>b.progress>=1).length)],
    ['Parcely',String(buildings.filter(b=>b.progress<1).length)],
    ['Kapacita skladů',String(scene.settlement.storages.reduce((n,s)=>n+s.capacity,0))],
  ];
  const stamp=JSON.stringify(rows);
  if(document.querySelector<HTMLElement>('#map-detail')?.dataset.stamp===stamp) return;
  $('#context-content').innerHTML=`<section id="map-detail"><h2>Ostrov Prduch</h2><p class="section-hint">Přehled tohoto ostrova</p><div class="storage-items">${rows.map(([label,value])=>`<div><span>${label}</span><strong>${value}</strong></div>`).join('')}</div></section>`;
  $('#map-detail').dataset.stamp=stamp;
}
function renderSelection(object: WorldObject | null) {
  if (!object) { if (view.kind === 'object') emptyPanel(); return; }
  view = { kind: 'object', id: object.id };
  const info = SPECIES[object.kind];
  $('#context-content').innerHTML = `<section id="object-detail"><div class="selection-title"><span>${info.icon}</span><h2>${info.name}</h2></div><p id="selection-coordinate" class="section-hint">[${Math.round(object.x)+1}, ${Math.round(object.y)+1}]</p><p class="selection-description">${info.description}</p><p id="wildlife-state" class="section-hint"></p><span class="resource-tag">${info.resource}</span></section>`;
  if (object.kind === 'wreck') renderStorage(scene.settlement, 'wreck-store', 'Vrak · skladiště');
  if (window.innerWidth <= 760) setSidebar(true);
}
function renderStorage(settlement: Settlement, id: string, title: string) {
  const storage=settlement.storages.find(s=>s.id===id);
  if(!storage) return;
  const used=Object.values(storage.items).reduce((a,b)=>a+b,0);
  $('#context-content').innerHTML=`<section id="storage-detail"><h2>${title}</h2><p class="capacity">Obsazeno ${used} / ${storage.capacity}</p><h3>Obsah skladiště</h3><div class="storage-items">${Object.entries(storage.items).filter(([,n])=>n>0).map(([k,n])=>`<div><span class="item-label">${itemIcon(k)}${ITEMS[k]??k}</span><strong>${n}</strong></div>`).join('') || '<p>Skladiště je prázdné.</p>'}</div></section>`;
}
function renderBuilding(building: Building) {
  const stamp=JSON.stringify([building,scene.people.filter(p=>p.sheltered===building.id).map(p=>p.id)]);
  const previous=document.querySelector<HTMLElement>('#building-detail');
  if(view.kind==='building' && view.id===building.id && previous?.dataset.stamp===stamp) return;
  view={kind:'building',id:building.id};
  const title=BUILDING_NAMES[building.kind];
  if(building.progress>=1 && building.kind==='warehouse') renderStorage(scene.settlement,building.id,title);
  else $('#context-content').innerHTML=`<section id="building-detail"><h2>${title}</h2>${building.progress<1?`<p>Rozestavěno · ${Math.round(building.progress*100)} %</p><p>Dřevo ${building.materials.wood??0}/${COSTS[building.kind].wood}<br>Kámen ${building.materials.stone??0}/${COSTS[building.kind].stone}</p><p class="section-hint">Dokončí trosečník s akcí Stavět.</p>`:building.kind==='tower'?'<p>Dřevěná strážní věž s vyvýšeným ochozem, zábradlím a žlutou vlajkou.</p>':`<h3>Schovaní obyvatelé</h3><p>${scene.people.filter(p=>p.sheltered===building.id).map(p=>p.name).join(', ') || 'Dům je prázdný.'}</p><p>Obsazeno ${scene.people.filter(p=>p.sheltered===building.id).length} / 2</p>`}</section>`;

  if(building.kind==='house' && building.progress>=1) for(const person of scene.people.filter(p=>p.sheltered===building.id)) $('#context-content').insertAdjacentHTML('beforeend',`<button class="person-stop" data-leave-id="${person.id}">${person.name} · vyjít ven</button>`);
  const detail=document.querySelector<HTMLElement>('#building-detail'); if(detail) detail.dataset.stamp=stamp;
}

function renderTile(x:number,y:number) {
  const tile=world.tileAt(x,y), available=scene.settlement.canPlace(x,y);
  const stamp=JSON.stringify([x,y,tile?.terrain,available,scene.selectedPerson?.id]);
  if(view.kind==='tile' && $('#context-content').dataset.tileStamp===stamp) return;
  view={kind:'tile',x,y}; $('#context-content').dataset.tileStamp=stamp;
  $('#context-content').innerHTML=`<section id="tile-detail"><h2>Políčko [${x+1}, ${y+1}]</h2><p>${tile?.terrain==='grass'?'Travnatá plocha':tile?.terrain==='sand'?'Písečná pláž':'Vodní plocha'}</p><p class="section-hint">${available?'Volné místo pro stavbu.':'Tady nyní nelze stavět: voda, překážka, postava nebo její cesta.'}</p>${available?'<h3>Označit parcelu</h3><button id="place-house" class="build-choice"><strong>🏠 Dům</strong><span>2 dřeva + 1 kámen</span><small>Úkryt pro 2 trosečníky</small></button><button id="place-warehouse" class="build-choice"><strong>📦 Skladiště</strong><span>3 dřeva + 2 kameny</span><small>Kapacita 50 předmětů</small></button><button id="place-tower" class="build-choice"><strong>🚩 Strážní věž</strong><span>2 dřeva + 2 kameny</span><small>Dřevěný ochoz se žlutou vlajkou</small></button><p class="section-hint">Vznikne parcela. Stavitel přijde a stavbu dokončí po dodání materiálu.</p>':''}${scene.selectedPerson?`<button id="move-to-tile" class="person-stop">Poslat sem: ${scene.selectedPerson.name}</button>`:''}</section>`;
}

const { scene } = createGame(seed, {
  ready: loaded => {
    world = loaded;
    $('#seed-label').textContent = `#${world.seed}`;
    emptyPanel();
    $('#loading').hidden = true;
    $('#map-area').setAttribute('data-ready', 'true');
  },
  select: renderSelection,
  position: (x, y) => { const el=document.querySelector('#selection-coordinate'); if(el) el.textContent = `[${x+1}, ${y+1}]`; },
  people: renderPeople,
  personSelected: () => {
    if(scene.selectedPerson) { view={kind:'person',id:scene.selectedPerson.id}; renderPeople(scene.people,scene.selectedPerson.id); }
    if(window.innerWidth<=760) setSidebar(true);
  },
  building: building => { renderBuilding(building); if(window.innerWidth<=760) setSidebar(true); },
  message: message => toast(message),
  population: () => renderLayers(),
  activity: status => { const element = document.querySelector('#wildlife-state'); if (element) element.textContent = status; },
  site: (x,y) => { renderTile(x,y); if(window.innerWidth<=760) setSidebar(true,true); },
  settlement: settlement => {
    if(view.kind==='map') renderMapInfo();
    if(view.kind==='tile') renderTile(view.x,view.y);
    if(view.kind==='building') { const b=settlement.buildings.find(b=>view.kind==='building'&&b.id===view.id); if(b) renderBuilding(b); }
    else if(view.kind==='object') { const object=world.objects.find(o=>view.kind==='object'&&o.id===view.id); if(object?.kind==='wreck') renderStorage(settlement,'wreck-store','Vrak · skladiště'); }
  },
  zoom: percent => { $('#zoom-label').textContent = `${percent} %`; },
  hover: (name, x = 0, y = 0) => {
    const label = $('#hover-label');
    label.hidden = !name;
    if (name) {
      label.textContent = name;
      label.style.left = `${Math.max(4, Math.min(x + 15, $('#map-area').clientWidth - 180))}px`;
      label.style.top = `${Math.max(0, y - 33)}px`;
    }
  },
});

$('#map-info-button').addEventListener('click',()=>{
  if(!world) return;
  scene.selectPerson(null);scene.selectObject(null);renderMapInfo();
  if(window.innerWidth<=760) setSidebar(true);
});


document.querySelector('.topbar-right')!.insertAdjacentHTML('afterbegin', '<button id="plan-button" class="quiet-button">Stavět</button>');


$('#plan-button').addEventListener('click', () => { if (scene.selectedPerson) scene.setAction('build'); else scene.selectObject(null); toast('Klikni na volnou zem. S vybraným člověkem nejdřív zvol akci Stavět.'); setSidebar(false); });

function renderPeople(people: Settler[], selected: string | null) {
  if(view.kind!=='person') return;
  const person=people.find(p=>p.id===selected);
  if(!person) { emptyPanel(); return; }
  const host=$('#context-content');
  if(!host.querySelector('#person-detail')) host.innerHTML='<section id="person-detail"></section>';
  const detail=$('#person-detail');
  if (detail.dataset.person !== person.id) {
    detail.dataset.person = person.id;
    detail.innerHTML = `<h3>${person.name}</h3><p id="person-state"></p><p class="selection-description">${person.description}</p><p id="person-health" class="health-status"></p><meter id="health-meter" min="0" max="100" low="35" high="70" optimum="100" aria-label="Zdraví"></meter><p id="person-protection" class="section-hint"></p><p id="person-location" class="section-hint"></p><button id="give-move" class="new-island-button">Vybrat cíl na mapě</button><button id="stop-person" class="person-stop">Zastavit na nejbližším políčku</button>`;
    $('#person-state').insertAdjacentHTML('afterend', `<div id="person-actions" role="group" aria-label="Akce trosečníka">${Object.entries(ACTIONS).map(([id,label])=>`<button data-action="${id}" aria-pressed="false">${actionIcon(id)}<span>${label}</span></button>`).join('')}</div><p id="person-cargo" class="section-hint"></p><button id="leave-house" class="person-stop" hidden>Vyjít z domu</button>`);

  }
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-action]')) button.setAttribute('aria-pressed',String(button.dataset.action===(person.action??'move')));
  $('#person-cargo').innerHTML = 'Náklad: ' + (person.inventory.map(item => `<span class="cargo-item">${itemIcon(item.kind)}${ITEMS[item.kind] ?? item.kind} ${item.quantity}</span>`).join(', ') || 'prázdný');
  $('#leave-house').hidden = !person.sheltered;
  $('#person-state').textContent = person.health <= 0 ? 'Vrací se k lodi' : person.workStatus ?? (person.path.length ? `Na cestě · zbývá ${person.path.length} políček` : 'Čeká na tvůj pokyn');
  $('#person-health').textContent = `Zdraví ${person.health} / 100`;
  (document.querySelector('#health-meter') as HTMLMeterElement).value = person.health;
  $('#person-protection').textContent = person.sheltered ? 'V bezpečí uvnitř domu' : person.health <= 0 ? 'Za chvíli bude opět u lodi.' : isProtected(person, people) ? 'Ve skupince · chráněn před šelmami' : 'Sám · pozor na šelmy!';
  $('#person-location').textContent = `Políčko [${Math.round(person.x) + 1}, ${Math.round(person.y) + 1}]`;
  $<HTMLButtonElement>('#give-move').disabled = person.health <= 0;
  $<HTMLButtonElement>('#stop-person').disabled = !person.path.length || person.health <= 0;
}
document.addEventListener('click', event => {
  const target = event.target as HTMLElement;
  const action=target.closest<HTMLElement>('[data-action]');
  if(action) scene.setAction(action.dataset.action as WorkAction);
  if(view.kind==='tile') {
    if(target.closest('#place-house')) scene.placeBuilding('house',view.x,view.y);
    else if(target.closest('#place-warehouse')) scene.placeBuilding('warehouse',view.x,view.y);
    else if(target.closest('#place-tower')) scene.placeBuilding('tower',view.x,view.y);
    else if(target.closest('#move-to-tile')) { scene.movePerson(view.x,view.y); setSidebar(false); }
  }
  const leave=target.closest<HTMLElement>('[data-leave-id]');
  if(leave) { const person=scene.people.find(p=>p.id===leave.dataset.leaveId); if(person){scene.settlement.setAction(person,'move');scene.selectPerson(person.id);} }


  if (target.closest('#give-move')) { setSidebar(false);  toast('Klikni na volnou zem, kam má panáček dojít.'); }
  if (target.closest('#stop-person')) scene.stopPerson();
  if (target.closest('#leave-house')) scene.setAction('move');
});
$('#zoom-in').addEventListener('click', () => scene.zoomBy(1.25));
$('#zoom-out').addEventListener('click', () => scene.zoomBy(.8));
$('#fit-map').addEventListener('click', () => scene.fit());
$('#toggle-grid').addEventListener('click', () => {
  gridVisible = !gridVisible;
  scene.setGrid(gridVisible);
  $('#toggle-grid').setAttribute('aria-pressed', String(gridVisible));
  $('#toggle-grid').setAttribute('aria-label', gridVisible ? 'Skrýt mřížku' : 'Zobrazit mřížku');
});
function updateMotionButton() {
  $('#toggle-motion').setAttribute('aria-pressed', String(motionPaused));
$('#toggle-motion').setAttribute('aria-label', motionPaused ? 'Spustit zvířata, šelmy a moře' : 'Pozastavit zvířata, šelmy a moře');
  $('#toggle-motion').innerHTML = motionPaused ? icons.play : icons.pause;
}
updateMotionButton();
$('#toggle-motion').addEventListener('click', () => {
  motionPaused = !motionPaused; scene.setMotion(motionPaused); updateMotionButton();
});
$('#new-island').addEventListener('click', () => {
  const previous = seed;
  do { seed = crypto.getRandomValues(new Uint32Array(1))[0] % 999999 + 1; } while (seed === previous);
  saveSeed(true);
  scene.loadIsland(seed);
  toast(`Objevili jsme ostrov #${seed}.`);
});
window.addEventListener('popstate', () => {
  seed = parseSeed(new URL(location.href).searchParams.get('mapa')) ?? 2406;
  scene.loadIsland(seed); saveSeed();
});

let toastTimer: ReturnType<typeof setTimeout>;
function toast(message: string) {
  $('#toast').textContent = message; $('#toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 3500);
}
$('#copy-seed').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(location.href); toast('Odkaz na tento ostrov je zkopírovaný.'); }
  catch { toast(`Tahle mapa má číslo #${seed}. Najdeš ho také v adrese stránky.`); }
});
const dialog = $<HTMLDialogElement>('#help-dialog');
$('#help-button').addEventListener('click', () => dialog.showModal());
$('#close-help').addEventListener('click', () => dialog.close());
$('#start-exploring').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });
$('#clear-selection').addEventListener('click',()=>{scene.selectPerson(null);scene.selectObject(null);emptyPanel();});
document.addEventListener('keydown', event => { if(event.key==='Escape'){setSidebar(false);scene.selectPerson(null);scene.selectObject(null);emptyPanel();} });

// Available only in the development server for testing real map interactions.
if (import.meta.env.DEV) Object.assign(window, { prduch: scene });
