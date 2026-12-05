import './style.css';
import { createGame } from './game';
import type { Settler, WorkAction } from './settlers';
import { ACTIONS, ITEMS } from './settlement';
import { isProtected } from './wildlife';
import { CATEGORIES, SPECIES, type Category, type World, type WorldObject } from './world';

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
const visibleLayers = new Set<Category>(CATEGORIES.map(category => category.id));

function saveSeed(push = false) {
  const url = new URL(location.href); url.searchParams.set('mapa', String(seed));
  if (push) history.pushState({}, '', url); else history.replaceState({}, '', url);
  try { localStorage.setItem('prduch-seed', String(seed)); } catch { /* The map also lives in the URL when storage is disabled. */ }
}
saveSeed();

function setSidebar(open: boolean) {
  $('#sidebar').classList.toggle('open', open);
  $('#sidebar-scrim').hidden = !open;
  $('#menu-toggle').setAttribute('aria-expanded', String(open));
  $('#menu-toggle').setAttribute('aria-label', open ? 'Zavřít průzkumnický deník' : 'Otevřít průzkumnický deník');
}
$('#menu-toggle').addEventListener('click', () => setSidebar(!$('#sidebar').classList.contains('open')));
$('#sidebar-scrim').addEventListener('click', () => setSidebar(false));

function setTab(tab: 'explore' | 'people') {
  for (const name of ['explore', 'people'] as const) {
    $(`#${name}-tab`).classList.toggle('active', tab === name);
    $(`#${name}-tab`).setAttribute('aria-selected', String(tab === name));
    $(`#${name}-panel`).hidden = tab !== name;
  }
}
$('#explore-tab').addEventListener('click', () => { scene.selectPerson(null); setTab('explore'); });
$('#people-tab').addEventListener('click', () => setTab('people'));

function renderLayers() {
  $('#layers').innerHTML = CATEGORIES.map(category => {
    const count = world.objects.filter(object => object.category === category.id).length;
    return `<button class="layer" data-layer="${category.id}" aria-pressed="${visibleLayers.has(category.id)}" aria-label="${category.name}: ${count}. Zobrazit nebo skrýt."><span class="layer-icon" aria-hidden="true">${category.icon}</span><span class="layer-name">${category.name}</span><span class="layer-count">${count}</span><span class="layer-check">${icons.check}</span></button>`;
  }).join('');
  $('#object-total').textContent = `${world.objects.length} objevů`;
}

function renderSelection(object: WorldObject | null) {
  if (!object) {
    $('#selection-coordinate').textContent = 'KLIKNI NA MAPU';
    $('#selection-content').innerHTML = '<p class="selection-empty">Každý strom má svůj příběh.<br>Vyber něco na ostrově a zjisti víc.</p>';
    return;
  }
  const info = SPECIES[object.kind];
  $('#selection-coordinate').textContent = `[${Math.round(object.x) + 1}, ${Math.round(object.y) + 1}]`;
  $('#selection-content').innerHTML = `<div class="selection-title"><span aria-hidden="true">${info.icon}</span><h4>${info.name}</h4></div><p class="selection-description">${info.description}</p><p id="wildlife-state" class="section-hint"></p><span class="resource-tag">${info.resource}</span>`;
  setTab('explore');
  if (window.innerWidth <= 760) setSidebar(true);
}

let personCardClosed=false;
const { scene } = createGame(seed, {
  ready: loaded => {
    world = loaded;
    $('#seed-label').textContent = `#${world.seed}`;
    renderLayers();
    $('#loading').hidden = true;
    $('#map-area').setAttribute('data-ready', 'true');
  },
  select: renderSelection,
  position: (x, y) => { $('#selection-coordinate').textContent = `[${x + 1}, ${y + 1}]`; },
  people: renderPeople,
  personSelected: () => {
    personCardClosed=false;
    setTab('people');
    if (window.innerWidth <= 760) setSidebar(false);
  },
  message: message => toast(message),
  population: () => renderLayers(),
  activity: status => { const element = document.querySelector('#wildlife-state'); if (element) element.textContent = status; },
  site: (x, y) => {
    const tile = world.tileAt(x, y);
    if (tile?.terrain !== 'grass' && tile?.terrain !== 'sand') { toast('Stavět lze jen na souši.'); return; }
    plannedCell = { x, y }; $('#site-location').textContent = `Parcela [${x + 1}, ${y + 1}]`;
    $<HTMLDialogElement>('#site-dialog').showModal();
  },
  settlement: settlement => {
    $('#stock-content').textContent = settlement.storages.map(s=>`${s.id==='wreck-store'?'Vrak':'Sklad'} ${Object.values(s.items).reduce((a,b)=>a+b,0)}/${s.capacity}: `+Object.entries(s.items).filter(([,n])=>n>0).map(([k,n])=>`${ITEMS[k]??k} ${n}`).join(', ')).join(' · ');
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

let plannedCell = { x: 0, y: 0 };
document.querySelector('.topbar-right')!.insertAdjacentHTML('afterbegin', '<button id="plan-button" class="quiet-button">Stavět</button>');
document.body.insertAdjacentHTML('beforeend', '<dialog id="site-dialog"><h2>Co zde postavit?</h2><p id="site-location"></p><p>Nejdřív vznikne parcela. Trosečník s akcí Stavět musí dojít na místo a pracovat. Dům stojí 2 dřeva a 1 kámen. Sklad stojí 3 dřeva a 2 kameny. Materiál z uložených zásob se rezervuje pro parcelu; potom je potřeba 12 sekund práce.</p><button id="place-house" class="new-island-button">Dům · 2 dřeva + 1 kámen</button><button id="place-warehouse" class="new-island-button">Sklad · 3 dřeva + 2 kameny · kapacita 50</button><button id="cancel-site" class="person-stop">Zrušit</button></dialog>');
$('#map-area').insertAdjacentHTML('beforeend', '<section id="stock-panel"><strong>Zásoby ve skladech</strong><p id="stock-content"></p></section>');
$('#plan-button').addEventListener('click', () => { if (scene.selectedPerson) scene.setAction('build'); else scene.selectObject(null); toast('Klikni na volnou zem. S vybraným člověkem nejdřív zvol akci Stavět.'); setSidebar(false); });
for (const kind of ['house', 'warehouse'] as const) $(`#place-${kind}`).addEventListener('click', () => {
  if (scene.placeBuilding(kind, plannedCell.x, plannedCell.y)) { $<HTMLDialogElement>('#site-dialog').close(); toast('Parcela čeká na trosečníka s akcí Stavět.'); }
});
$('#cancel-site').addEventListener('click', () => $<HTMLDialogElement>('#site-dialog').close());

function renderPeople(people: Settler[], selected: string | null) {
  const panel = $('#people-panel');
  if (!panel.querySelector('#people-list')) panel.innerHTML = '<div class="section-heading"><h3>Naši trosečníci</h3><span id="people-alive"></span></div><p class="section-hint">Drž je ve dvojicích do 3 políček. Šelmy si na skupinku netroufnou.</p><div id="people-list"></div><section id="person-detail" class="discovery"></section>';
  if ($('#person-detail').parentElement===panel) document.body.append($('#person-detail'));
  $('#people-alive').textContent = `${people.filter(person => person.health > 0).length} ŽIVÝCH`;
  const list = $('#people-list');
  if (!list.children.length) list.innerHTML = people.map(person => `<div class="person-row" data-person="${person.id}"><button class="person-select" aria-label="Informace o postavě ${person.name}"><span class="person-avatar" style="--shirt:#${person.color.toString(16)}">${person.name[0]}</span><span><strong>${person.name}</strong><small></small></span></button><select class="row-action" aria-label="Akce ${person.name}">${Object.entries(ACTIONS).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></div>`).join('');
  for (const person of people) {
    const row = list.querySelector<HTMLButtonElement>(`[data-person="${person.id}"]`)!;
    row.setAttribute('aria-pressed', String(person.id === selected));
    row.querySelector<HTMLSelectElement>('.row-action')!.value=person.action??'move';
    row.querySelector('small')!.textContent = person.health <= 0 ? 'Vrací se k lodi' : `${person.path.length ? 'Na cestě' : 'Čeká na úkol'} · ♥ ${person.health}`;
  }
  const detail = $('#person-detail'), person = people.find(p => p.id === selected);
  detail.hidden=!person || personCardClosed;
  if (!person) { detail.dataset.person = ''; detail.innerHTML = ''; return; }
  if (detail.dataset.person !== person.id) {
    detail.dataset.person = person.id;
    detail.innerHTML = `<h3>${person.name}</h3><p id="person-state"></p><p class="selection-description">${person.description}</p><p id="person-health" class="health-status"></p><meter id="health-meter" min="0" max="100" low="35" high="70" optimum="100" aria-label="Zdraví"></meter><p id="person-protection" class="section-hint"></p><p id="person-location" class="section-hint"></p><button id="give-move" class="new-island-button">Vybrat cíl na mapě</button><button id="stop-person" class="person-stop">Zastavit na nejbližším políčku</button><p class="selection-empty">Dva živí lidé do 3 políček od sebe jsou chránění. Osamoceného člověka šelmy napadnou. Po smrti se trosečník znovu objeví u lodi se zdravím 100. Náklad po smrti zůstane v bedýnce na místě úmrtí. Kliknutím ji může jiný trosečník vyzvednout.</p>`;
    $('#person-state').insertAdjacentHTML('afterend', `<label class="action-label" for="person-action">Akce trosečníka</label><select id="person-action">${Object.entries(ACTIONS).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select><p id="person-cargo" class="section-hint"></p><button id="leave-house" class="person-stop" hidden>Vyjít z domu</button>`);
    detail.insertAdjacentHTML('afterbegin','<button id="close-person" aria-label="Zavřít kartu">×</button>');
  }
  $<HTMLSelectElement>('#person-action').value = person.action ?? 'move';
  $('#person-cargo').textContent = 'Náklad: ' + (person.inventory.map(item => `${ITEMS[item.kind] ?? item.kind} ${item.quantity}`).join(', ') || 'prázdný');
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
  const row = target.closest<HTMLElement>('[data-person]');
  if (row && !target.closest('select')) scene.selectPerson(row.dataset.person!, true);
  if (target.closest('#close-person')) { personCardClosed=true; $('#person-detail').hidden=true; }
  if (target.closest('#give-move')) { setSidebar(false); personCardClosed=true; $('#person-detail').hidden=true; toast('Klikni na volnou zem, kam má panáček dojít.'); }
  if (target.closest('#stop-person')) scene.stopPerson();
  if (target.closest('#leave-house')) scene.setAction('move');
});
document.addEventListener('change', event => {
  const target=event.target as HTMLSelectElement;
  if(target.classList.contains('row-action')) { const action=target.value as WorkAction; const row=target.closest<HTMLElement>('[data-person]')!; scene.selectPerson(row.dataset.person!); scene.setAction(action); }
  if (target.id === 'person-action') { scene.setAction(target.value as WorkAction); setSidebar(false); toast('Akce nastavena. Trosečník hledá práci; konkrétní cíl lze vybrat na mapě.'); }
});

$('#layers').addEventListener('click', event => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-layer]');
  if (!button) return;
  const category = button.dataset.layer as Category;
  const visible = !visibleLayers.has(category);
  if (visible) visibleLayers.add(category); else visibleLayers.delete(category);
  button.setAttribute('aria-pressed', String(visible));
  scene.setLayer(category, visible);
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
document.addEventListener('keydown', event => { if (event.key === 'Escape') { setSidebar(false); scene.selectPerson(null); } });

// Available only in the development server for testing real map interactions.
if (import.meta.env.DEV) Object.assign(window, { prduch: scene });
