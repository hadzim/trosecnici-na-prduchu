import {inventoryTotals} from './inventory';
import {corralCapacity} from './corral-layout';
import { formatDuration } from './game-time';
import { calendarLifeCycle } from './game-time';
const animalTraits=(kind:Parameters<typeof rawAnimalTraits>[0])=>calendarLifeCycle(rawAnimalTraits(kind));
import { hasBow, towerZones, inTowerZone } from './tower-defense';
import { MINERAL_MAX, mineralRemaining } from './minerals';
import { FACTORIES, RECIPES, factoryInputs, isFactory } from './production';
import { EQUIPMENT_KINDS } from './equipment';
import { itemIcon, actionIcon, buildingIcon } from './icons';
import './style.css';
import { createGame } from './game';
import { inventoryCount, CARRY_CAPACITY, isCarrier, actorMaxHealth, type Settler, type WorkAction } from './settlers';
import { ACTIONS, ITEMS, COSTS, BUILDING_NAMES, FOOTPRINTS, CORRAL_COST, DONKEY_TRAINING_TIME, demolitionRefund, type Building, type Livestock, type Settlement } from './settlement';
import { isProtected, isJuvenile } from './wildlife';
import { animalTraits as rawAnimalTraits } from './animal-rules';
import { MAP_SIZE, SPECIES, objectName, BERRY_MAX, type Category, type World, type WorldObject } from './world';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const icon = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
const icons = {
  search:icon('<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>'),
  release:icon('<path d="M10 4H4v16h6M9 12h12m-5-5 5 5-5 5"/>'),
  inventory:icon('<path d="m3 7 9-4 9 4-9 4ZM3 7v10l9 4 9-4V7M12 11v10"/>'),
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
$('#sidebar-map-button').innerHTML=icons.grid;
$('#build-menu-button').innerHTML=actionIcon('build');
$('#people-menu-button').innerHTML=icons.people;
$('#inventory-button').innerHTML=icons.inventory;
$('#help-button').innerHTML = `${icons.help}<span>Jak hrát</span>`;
$('#zoom-in').innerHTML = icons.plus;
$('#zoom-out').innerHTML = icons.minus;
$('#fit-map').innerHTML = icons.home;
$('#toggle-grid').innerHTML = icons.grid;
$('#toggle-motion').innerHTML = icons.pause;
$('#copy-seed').innerHTML = icons.copy;
$('#new-island').innerHTML = `${icons.refresh}Objevit jiný ostrov`;
$('#close-help').innerHTML = icons.close;
$('#controls-hint').innerHTML = `${icons.mouse}<span>${navigator.maxTouchPoints > 0 ? 'Posun dvěma prsty · roztažením přibližuj' : 'Pravým táhni · levým vybírej · kolečkem přibližuj'}</span>`;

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

type View = { kind: 'none' } | {kind:'inventory'} | {kind:'map'} | {kind:'build-menu'} | {kind:'people'} | {kind:'drop';index:number} | { kind: 'person'; id: string } | { kind: 'object'; id: string } | { kind: 'building'; id: string } | {kind:'tile';x:number;y:number};
let view: View = { kind: 'none' };
function renderLayers() {} // Population is inspected on the map.
function emptyPanel() {
  view = { kind: 'none' };
  $('#context-content').innerHTML = '<div class="empty-inspector">🏝<h2>Prozkoumej ostrov</h2><p>Klikni na postavu, zvíře, strom nebo budovu. Tady se zobrazí jen to, co právě vybereš.</p><p>Vrak slouží jako první skladiště.</p></div>';
}
function personActivity(person: Settler) {
  return person.health <= 0 ? (isCarrier(person)?'Uhynul':'Vrací se k lodi') : person.workStatus ?? (person.path.length ? `Na cestě · zbývá ${person.path.length} políček` : 'Čeká na tvůj pokyn');
}
function renderInventory(){
  const totals=inventoryTotals(scene.people,scene.settlement.storages,scene.deathSites,scene.settlement.buildings);
  const stamp=JSON.stringify(totals);
  if(view.kind==='inventory'&&document.querySelector<HTMLElement>('#inventory-panel')?.dataset.stamp===stamp)return;
  view={kind:'inventory'};
  const kinds=[...new Set([...Object.keys(ITEMS),...Object.keys(totals)])];
  const count=Object.values(totals).reduce((sum,item)=>sum+item.total,0);
  $('#context-content').innerHTML=`<section id="inventory-panel"><h2>Inventář</h2><p class="section-hint">Předměty v rukou a brašnách, na těle, ve skladech a na zemi včetně rozestavěných staveb.</p><p class="inventory-total">Celkem <strong id="inventory-total">${count}</strong> ks</p><div class="inventory-grid">${kinds.map(kind=>{
    const item=totals[kind]??{hands:0,equipped:0,storage:0,ground:0,total:0};
    const detail=`V rukou a brašnách: ${item.hands} · Na těle: ${item.equipped} · Ve skladech: ${item.storage} · Na zemi: ${item.ground}`;
    return `<div class="inventory-entry${item.total?'':' is-empty'}" data-item="${kind}" title="${detail}">${itemIcon(kind)}<span>${ITEMS[kind]??kind}</span><strong aria-label="${ITEMS[kind]??kind}: ${item.total}">${item.total}</strong></div>`;
  }).join('')}</div></section>`;
  $('#inventory-panel').dataset.stamp=stamp;
}

function renderPeopleList(people: Settler[]) {
  const ids=JSON.stringify(people.map(person=>person.id));
  if(document.querySelector<HTMLElement>('#people-menu')?.dataset.ids!==ids) {
    $('#context-content').innerHTML='<section id="people-menu"><h2>Postavičky</h2><p class="section-hint">Kliknutím vybereš postavu.</p><div class="people-list" role="group" aria-label="Postavičky na ostrově"></div></section>';
    $('#people-menu').dataset.ids=ids;
    for(const person of people) {
      const row=document.createElement('button');
      row.type='button';
      row.className='people-choice';
      row.dataset.selectPerson=person.id;
      row.innerHTML='<span class="people-summary"><strong></strong><span class="people-health"></span></span><span class="people-work"><small class="people-activity"></small><span class="people-cargo"></span></span>';
      const entry=document.createElement('div');entry.className='people-list-entry';
      const find=document.createElement('button');find.type='button';find.className='person-find people-find';
      find.dataset.findPerson=person.id;find.title=`Najít ${person.name} na mapě`;
      find.setAttribute('aria-label',find.title);find.innerHTML=icons.search;
      entry.append(row,find);$('#people-menu .people-list').append(entry);
    }
  }
  for(const [index,person] of people.entries()) {
    const row=$('#people-menu .people-list').children[index].querySelector<HTMLButtonElement>('.people-choice')!;
    const health=`${Math.round(person.health)} / ${actorMaxHealth(person)}`;
    const activity=personActivity(person);
    row.querySelector('strong')!.textContent=person.name;
    row.querySelector('.people-health')!.textContent=health;
    row.querySelector('.people-activity')!.textContent=activity;
    row.dataset.health=person.health<=actorMaxHealth(person)*.35?'low':person.health<=actorMaxHealth(person)*.7?'medium':'high';
    const carried=person.inventory.filter(item=>item.quantity>0);
    const cargoLabel=carried.map(item=>`${ITEMS[item.kind]??item.kind} ×${item.quantity}`).join(', ')||(isCarrier(person)?'prázdné brašny':'prázdné ruce');
    const cargoStamp=JSON.stringify(carried);
    if(row.dataset.cargo!==cargoStamp) {
      row.querySelector('.people-cargo')!.innerHTML=carried.map(item=>`<span class="people-held" title="${ITEMS[item.kind]??item.kind} ×${item.quantity}">${itemIcon(item.kind)}<span>${item.quantity}</span></span>`).join('');
      row.dataset.cargo=cargoStamp;
    }
    row.querySelector('.people-cargo')!.setAttribute('aria-label',`V rukou: ${cargoLabel}`);
    row.title=`${activity} · V rukou: ${cargoLabel}`;
    row.setAttribute('aria-label',`${person.name}, zdraví ${health}, ${activity}, v rukou: ${cargoLabel}`);
  }
}
function renderMapInfo() {
  view={kind:'map'};
  const land=world.tiles.filter(t=>t.terrain==='grass'||t.terrain==='sand').length;
  const buildings=scene.settlement.buildings;
  const rows=[
    ['Rozměry',`${MAP_SIZE} × ${MAP_SIZE} políček`],
    ['Souš',`${land} políček`],
    ['Trosečníci',String(scene.people.filter(p=>p.health>0&&!isCarrier(p)).length)],
    ['Oslíci nosiči',String(scene.people.filter(p=>p.health>0&&isCarrier(p)).length)],
    ['Zvířata',String(world.objects.filter(o=>o.category==='animals').length)],
    ['Šelmy',String(world.objects.filter(o=>o.category==='predators').length)],
    ['Mláďata',String(world.objects.filter(isJuvenile).length)],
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
  const clock=formatDuration;
  const traits=object.category==='animals'||object.category==='predators'?animalTraits(object.kind):null;
  if (traits) {
    $('#context-content').innerHTML = `<section id="object-detail"><div class="selection-title"><span>${info.icon}</span><h2>${objectName(object)}</h2></div><p id="selection-coordinate" class="section-hint">[${Math.round(object.x)+1}, ${Math.round(object.y)+1}]</p><div class="detail-tabs" role="tablist" aria-label="Informace o zvířeti"><button class="detail-tab" role="tab" aria-selected="true" aria-controls="tab-stav" data-tab="stav">Stav</button><button class="detail-tab" role="tab" aria-selected="false" aria-controls="tab-vlastnosti" data-tab="vlastnosti">Vlastnosti</button></div><div id="tab-stav" class="detail-pane" role="tabpanel"><p id="wildlife-state" class="section-hint"></p><p class="health-status">Zdraví <strong id="wildlife-health"></strong></p><meter id="wildlife-health-meter" min="0" max="100" low="35" high="70" optimum="100" aria-label="Zdraví zvířete"></meter><div class="storage-items wildlife-needs"><div><span>Hlad</span><strong id="wildlife-hunger"></strong></div><div><span>Žízeň</span><strong id="wildlife-thirst"></strong></div><div><span>Strach</span><strong id="wildlife-fear"></strong></div><div><span>Únava</span><strong id="wildlife-fatigue"></strong></div><div><span>Síla</span><strong id="wildlife-strength"></strong></div></div></div><div id="tab-vlastnosti" class="detail-pane" role="tabpanel" hidden><p class="selection-description">${info.description}</p><div class="storage-items wildlife-traits"><div><span>Březost</span><strong>${clock(traits.gestation)}</strong></div><div><span>Mládě</span><strong>${clock(traits.juvenile)}</strong></div><div><span>Další březost</span><strong>${clock(traits.breedRecovery)}</strong></div><div><span>Max. rychlost</span><strong>${traits.speed.toFixed(1)}</strong></div><div><span>Plachost</span><strong>${traits.shyness}</strong></div><div><span>Vytrvalost</span><strong>${traits.endurance}</strong></div><div><span>Síla</span><strong>${traits.strength}</strong></div></div><span class="resource-tag">${info.resource}</span></div></section>`;
  } else {
    $('#context-content').innerHTML = `<section id="object-detail"><div class="selection-title"><span>${info.icon}</span><h2>${objectName(object)}</h2></div><p id="selection-coordinate" class="section-hint">[${Math.round(object.x)+1}, ${Math.round(object.y)+1}]</p><p class="selection-description">${info.description}</p>${object.category==='berries'?`<p class="health-status">Bobule <strong id="berry-count"></strong></p><meter id="berry-meter" min="0" max="${BERRY_MAX}" low="3" high="7" optimum="10" aria-label="Počet bobulí"></meter>`:''}<span class="resource-tag">${info.resource}</span></section>`;
  }
  if(object.category==='minerals')$('#object-detail').insertAdjacentHTML('beforeend',`<p id="ore-count" class="health-status">Zbývá ${mineralRemaining(object)} / ${MINERAL_MAX} kusů · neobnovuje se</p>`);
  if (object.kind === 'wreck') renderStorage(scene.settlement, 'wreck-store', 'Vrak · skladiště');
  if (window.innerWidth <= 760) setSidebar(true);
}
function renderStorage(settlement: Settlement, id: string, title: string, kind?:Building['kind']) {
  const storage=settlement.storages.find(s=>s.id===id);
  if(!storage) return;
  const used=Object.values(storage.items).reduce((a,b)=>a+b,0);
  $('#context-content').innerHTML=`<section id="storage-detail"><h2 class="building-heading">${kind?buildingIcon(kind):''}${title}</h2><p class="capacity">Obsazeno ${used} / ${storage.capacity}</p><h3>Obsah skladiště</h3><div class="storage-items">${Object.entries(storage.items).filter(([,n])=>n>0).map(([k,n])=>`<div><span class="item-label">${itemIcon(k)}${ITEMS[k]??k}</span><strong>${n}</strong></div>`).join('') || '<p>Skladiště je prázdné.</p>'}</div></section>`;
}
function groundItemsAt(x:number,y:number) {
  const items:Record<string,number>={};
  for(const pile of scene.deathSites)if(Math.round(pile.x)===x&&Math.round(pile.y)===y) {
    for(const item of pile.items)if(item.quantity>0)items[item.kind]=(items[item.kind]??0)+item.quantity;
  }
  return items;
}
function groundItemRows(items:Record<string,number>) {
  return Object.entries(items).map(([kind,quantity])=>`<div><span class="item-label">${itemIcon(kind)}${ITEMS[kind]??kind}</span><strong>${quantity}</strong></div>`).join('');
}
function renderDrop(index:number) {
  view={kind:'drop',index};
  const pile=scene.deathSites[index];
  if(!pile){emptyPanel();return;}
  const x=Math.round(pile.x),y=Math.round(pile.y);
  $('#context-content').innerHTML=`<section id="ground-detail"><h2>Předměty na zemi</h2><p class="section-hint">[${x+1}, ${y+1}]</p><div class="storage-items">${groundItemRows(groundItemsAt(x,y))||'<p>Všechny předměty už jsou přenesené.</p>'}</div><p>Vyber postavu a pravým tlačítkem na předmět zadej přenášení. Bez nástrojů unese dva kusy.</p></section>`;
}
function stableNeeds(animal: Livestock) {
  const states:Record<string,string>={wandering:'Prochází se',grazing:'Pase se','going-water':'Jde k napajedlu',drinking:'Pije','seeking-mate':'Hledá partnera',mating:'Páří se',sleeping:'Odpočívá',foraging:'Hledá potravu'};
  return `${states[animal.state??'wandering']??'Odpočívá'} · hlad ${Math.round(animal.hunger??0)} · žízeň ${Math.round(animal.thirst??0)}${animal.pregnancy!=null?` · březí ${formatDuration(animal.pregnancy)}`:''}`;
}
function donkeyTrainingText(building:Building){
  const job=building.donkeyTraining;
  return !job?(scene.settlement.canTrainDonkey(building.id)?'Výcvik trvá 3 dny.':building.animals?.some(a=>a.kind==='donkey'&&a.age>=animalTraits('donkey').juvenile)?'Oslici lze vycvičit po porodu.':'Oslátko musí nejprve dospět.'):job.remaining<=0?'Čeká na volné místo u stáje.':`Zbývá ${formatDuration(job.remaining)} · ${Math.floor((1-job.remaining/DONKEY_TRAINING_TIME)*100)} %`;
}
function donkeyTrainingPanel(building:Building){
  if(!building.animals?.some(a=>a.kind==='donkey'))return '';
  return `<section class="donkey-training"><h3>Oslík nosič</h3><button id="train-donkey" class="person-stop" data-train-donkey="${building.id}" ${scene.settlement.canTrainDonkey(building.id)?'':'disabled'}>${building.donkeyTraining?'Probíhá výcvik':'Vycvičit oslíka'}</button><p id="donkey-training-time" class="section-hint">${donkeyTrainingText(building)}</p></section>`;
}
function refreshStablePanel(building: Building) {
  if(building.kind!=='stable'||building.progress<1)return;
  const training=document.querySelector<HTMLButtonElement>('#train-donkey'),timer=document.querySelector('#donkey-training-time');
  if(training){training.disabled=!scene.settlement.canTrainDonkey(building.id);training.textContent=building.donkeyTraining?'Probíhá výcvik':'Vycvičit oslíka';}
  if(timer)timer.textContent=donkeyTrainingText(building);
  const count=document.querySelector<HTMLElement>('#stable-count');
  if(count)count.textContent=`Obsazeno ${building.animals?.length??0} / ${corralCapacity(building)} zvířat`;
  for(const animal of building.animals??[]) {
    const name=document.querySelector<HTMLElement>(`[data-animal-name="${animal.id}"]`);
    if(name)name.textContent=objectName({kind:animal.kind,sex:animal.sex,age:animal.age} as WorldObject);
    const needs=document.querySelector<HTMLElement>(`[data-animal-needs="${animal.id}"]`);
    if(needs)needs.textContent=stableNeeds(animal);
    const health=document.querySelector<HTMLElement>(`[data-animal-health="${animal.id}"]`);
    if(health)health.textContent=`zdraví ${Math.round(animal.health)}`;
  }
}
function productionQueueText(building:Building) {
  const jobs=building.production??[];
  if(!jobs.length)return 'Čeká na suroviny nebo zadání výroby.';
  const active=jobs.find(job=>!job.waiting),parts:string[]=[];
  if(active)parts.push(`${ITEMS[active.item]} · ${formatDuration(active.remaining)}`);
  const queued=new Map<string,number>();
  for(const job of jobs)if(job!==active)queued.set(job.item,(queued.get(job.item)??0)+1);
  if(queued.size)parts.push(`Ve frontě: ${[...queued].map(([item,n])=>`${n}× ${ITEMS[item]}`).join(', ')}`);
  if(jobs.some(job=>job.waiting))parts.push('Čeká na suroviny.');
  return parts.join(' · ');
}
function productionControls(building:Building,item:string) {
  const count=building.production?.filter(job=>job.item===item).length??0;
  const ready=scene.settlement.canProduce(building.id,item);
  const tooltip=ready?'Vyrobit':'Vyrobit až to půjde. Čeká na suroviny.';
  return `<div class="production-stepper" role="group" aria-label="Objednávky: ${ITEMS[item]}"><button class="production-button production-minus" data-cancel-produce="${item}" data-factory="${building.id}" aria-label="Odebrat objednávku: ${ITEMS[item]}" title="Odebrat jednu objednávku" ${count?'':'disabled'}>−</button><output data-production-count="${item}" aria-label="Objednáno: ${ITEMS[item]}" aria-live="polite">${count}</output><button class="production-button production-plus${ready?'':' is-waiting'}" data-produce="${item}" data-factory="${building.id}" aria-label="Přidat objednávku: ${ITEMS[item]}" title="${tooltip}">+</button></div>`;
}
function renderFactory(building:Building) {
  const store=scene.settlement.storages.find(s=>s.id===building.id);
  const recipes=Object.entries(RECIPES).filter(([,r])=>r.building===building.kind);
  const stamp=JSON.stringify([building.id,store?.items,building.production?.map(job=>[job.item,job.waiting,formatDuration(job.remaining)]),recipes.map(([item])=>scene.settlement.canProduce(building.id,item))]);
  if(document.querySelector<HTMLElement>('.factory-detail')?.dataset.factoryStamp===stamp)return;
  $('#context-content').innerHTML=`<section id="building-detail" class="factory-detail"><h2 class="building-heading">${buildingIcon(building.kind)}${BUILDING_NAMES[building.kind]}</h2><p class="section-hint">Nosiči sem přinášejí suroviny. Každá surovina má 5 míst. Výrobky čekají na políčku před vchodem.</p><div class="storage-items">${factoryInputs(building.kind).map(kind=>`<div><span class="item-label">${itemIcon(kind)}${ITEMS[kind]}</span><strong>${store?.items[kind]??0} / 5</strong></div>`).join('')}</div><h3>Výroba</h3>${recipes.map(([item,r])=>`<div class="production-row"><div class="production-description"><span class="item-label">${itemIcon(item)}<span>${ITEMS[item]}</span><small class="production-duration">${formatDuration(r.seconds)}</small></span><small class="production-cost">${Object.entries(r.inputs).map(([k,n])=>`${n}× ${ITEMS[k]}`).join(' + ')}</small></div>${productionControls(building,item)}</div>`).join('')}<p class="section-hint">${productionQueueText(building)}</p><button id="demolish-building" class="person-stop demolish-button" data-building-id="${building.id}">Zbourat stavbu</button></section>`;
  $('#building-detail').dataset.factoryStamp=stamp;
}
function renderTower(building:Building) {
  const guards=scene.people.filter(p=>p.tower===building.id),zone=towerZones([building],scene.people)[0];
  $('#context-content').innerHTML=`<section id="building-detail"><h2>${buildingIcon('tower')}Strážní věž</h2><p>Obsazeno ${guards.length} / 1</p><p id="tower-range">${zone?`Ochrana okolí: ${zone.radius} políček`:'Bez lučištníka okolí nechrání.'}</p><p class="section-hint">Jeden lučištník chrání okolí 12 políček. Postava musí mít luk v ruce.</p>${guards.map(p=>`<button class="person-stop" data-descend="${p.id}">${p.name} · sestoupit</button>`).join('')}<h3>Poslat lučištníka</h3>${scene.people.filter(p=>guards.length<1&&p.health>0&&!p.tower&&!p.sheltered&&hasBow(p)).map(p=>`<button class="person-stop" data-station="${p.id}" data-tower="${building.id}" ${guards.length>=1?'disabled':''}>${p.name} · na věž</button>`).join('')||(guards.length>=1?'<p>Věž je plně obsazená.</p>':'<p>Nejprve dej postavě do ruky luk. Pak ji pošli sem tlačítkem nebo pravým kliknutím na věž.</p>')}<button id="demolish-building" class="person-stop demolish-button" data-building-id="${building.id}">Zbourat stavbu</button></section>`;
}
function renderBuilding(building: Building) {
  const structural=building.kind==='stable'?{
    id:building.id,progress:building.progress,materials:building.materials,corral:building.corral?.length??0,
    animals:building.animals?.map(animal=>animal.id)??[],expand:scene.settlement.canExpandCorral(building),
    wood:scene.settlement.corralWood,training:building.donkeyTraining?.animalId,
  }:building;
  const stamp=JSON.stringify([structural,scene.people.filter(p=>p.sheltered===building.id).map(p=>p.id),scene.settlement.storages.find(s=>s.id===building.id)]);
  const previous=document.querySelector<HTMLElement>('#building-detail, #storage-detail');
  if(view.kind==='building' && view.id===building.id && previous?.dataset.stamp===stamp) return;
  view={kind:'building',id:building.id};
  const title=BUILDING_NAMES[building.kind];
  if(building.progress>=1&&isFactory(building.kind)){renderFactory(building);return;}
  if(building.kind==='tower'&&building.progress>=1){renderTower(building);return;}
  if(building.progress>=1 && building.kind==='warehouse') renderStorage(scene.settlement,building.id,title,building.kind);
  else $('#context-content').innerHTML=`<section id="building-detail"><h2 class="building-heading">${buildingIcon(building.kind)}${title}</h2>${building.progress<1?`<p>Rozestavěno · ${Math.round(building.progress*100)} %</p><p>Dřevo ${building.materials.wood??0}/${COSTS[building.kind].wood}<br>Kámen ${building.materials.stone??0}/${COSTS[building.kind].stone}</p><p class="section-hint">Dokončí trosečník s akcí Stavět.</p>`:building.kind==='tower'?'<p>Dřevěná strážní věž s vyvýšeným ochozem, zábradlím a žlutou vlajkou.</p>':building.kind==='stable'?(()=>{const capacity=corralCapacity(building),animals=building.animals??[],canExpand=scene.settlement.canExpandCorral(building),wood=scene.settlement.corralWood;return`<div class="stable-actions"><button id="expand-corral" class="person-stop" data-building-id="${building.id}" ${canExpand&&wood>=CORRAL_COST?'':'disabled'}>Zvětšit ohradu o 2 × 2 · ${CORRAL_COST} dřeva</button>${donkeyTrainingPanel(building)}${!canExpand?'<p class="section-hint">Ani ve větších spirálách není volný blok 2 × 2, který by navazoval celou stranou na ohradu.</p>':wood<CORRAL_COST?'<p class="section-hint">Ve skladech chybí dřevo.</p>':''}</div><h3>Ohrada</h3><p id="stable-count">Obsazeno ${animals.length} / ${capacity} zvířat</p><div class="storage-items stable-animals">${animals.map(a=>`<div><span class="item-label animal-label"><span class="animal-icon" aria-hidden="true">${SPECIES[a.kind].icon}</span><span data-animal-name="${a.id}">${objectName({kind:a.kind,sex:a.sex,age:a.age} as WorldObject)}</span></span><strong data-animal-health="${a.id}">zdraví ${Math.round(a.health)}</strong><button class="release-animal" data-release-animal="${a.id}" data-stable="${building.id}" aria-label="Vypustit ${objectName({kind:a.kind,sex:a.sex,age:a.age} as WorldObject)} na svobodu" title="Vypustit na svobodu">${icons.release}</button><small class="animal-needs" data-animal-needs="${a.id}">${stableNeeds(a)}</small></div>`).join('')||'<p>Ohrada je prázdná. Vyber trosečníka, zvol akci Chytit zvíře a klikni pravým tlačítkem na ovci, koně nebo oslíka.</p>'}</div><p class="section-hint">Zvířata v ohradě jsou v bezpečí před šelmami. Každé zvětšení o 2 × 2 stojí ${CORRAL_COST} dřeva a pojme jedno zvíře navíc. Zvířata se pasou, chodí k napajedlu a mohou mít mláďata, pokud je volné místo.</p>`;})():`<h3>Schovaní obyvatelé</h3><p>${scene.people.filter(p=>p.sheltered===building.id).map(p=>p.name).join(', ') || 'Dům je prázdný.'}</p><p>Obsazeno ${scene.people.filter(p=>p.sheltered===building.id).length} / 2</p>`}</section>`;

  if(building.kind==='house' && building.progress>=1) for(const person of scene.people.filter(p=>p.sheltered===building.id)) $('#context-content').insertAdjacentHTML('beforeend',`<button class="person-stop" data-leave-id="${person.id}">${person.name} · vyjít ven</button>`);
  const refund=demolitionRefund(building);
  $('#context-content').insertAdjacentHTML('beforeend',`<div class="demolition-controls"><p class="section-hint">Z bourání získáš:</p><div class="demolition-refund">${refund.map(item=>`<span class="item-label">${itemIcon(item.kind)}${ITEMS[item.kind]} ${item.quantity}</span>`).join('')||'<span>Žádné suroviny.</span>'}</div>${building.kind==='warehouse'&&building.progress>=1?'<p class="section-hint">Zásoby ze skladu zůstanou na zemi.</p>':''}<button id="demolish-building" class="person-stop demolish-button" data-building-id="${building.id}">Zbourat stavbu</button></div>`);
  const detail=document.querySelector<HTMLElement>('#building-detail, #storage-detail'); if(detail) detail.dataset.stamp=stamp;
}

function renderTile(x:number,y:number) {
  const tile=world.tileAt(x,y);
  const items=groundItemsAt(x,y);
  const stamp=JSON.stringify([x,y,tile?.terrain,items]);
  if(view.kind==='tile'&&document.querySelector<HTMLElement>('#tile-detail')?.dataset.stamp===stamp)return;
  view={kind:'tile',x,y};
  $('#context-content').innerHTML=`<section id="tile-detail"><h2>Políčko [${x+1}, ${y+1}]</h2><p>${tile?.terrain==='grass'?'Travnatá plocha':tile?.terrain==='sand'?'Písečná pláž':tile?.terrain==='shallows'?'Mělká voda':tile?.terrain==='pond'?'Jezírko':'Moře'}</p><section id="ground-detail"><h3>Předměty na zemi</h3><div class="storage-items">${groundItemRows(items)||'<p>Na zemi nic neleží.</p>'}</div></section><p class="section-hint">Stavby vybereš ikonou kladiva nad levým menu.</p></section>`;
  $('#tile-detail').dataset.stamp=stamp;
}
function renderBuildMenu() {
  const stamp=JSON.stringify(scene.settlement.buildings.map(b=>[b.kind,b.progress>=1]));
  if(view.kind==='build-menu'&&document.querySelector<HTMLElement>('#build-menu')?.dataset.stamp===stamp)return;
  view={kind:'build-menu'};
  $('#context-content').innerHTML=`<section id="build-menu"><h2>Stavby</h2><p>Vyber stavbu a potom místo na trávě. Červená políčka označují překážku.</p><div class="build-grid">${(Object.keys(BUILDING_NAMES) as Building['kind'][]).map(kind=>{const size=kind==='stable'?'3 × 2 + 2 × 2':`${FOOTPRINTS[kind]} × ${FOOTPRINTS[kind]}`;const stone=COSTS[kind].stone===1?'kámen':COSTS[kind].stone<5?'kameny':'kamenů';const blurb=kind==='house'?'Úkryt pro 2 trosečníky':kind==='warehouse'?'Kapacita 100 předmětů':kind==='tower'?'Strážní ochoz se žlutou vlajkou':isFactory(kind)?'Výroba · 5 míst pro každou vstupní surovinu':'Ohrada 2 × 2 pro 1 zvíře s napajedlem (lze rozšířit)';return`<button class="build-choice" title="${blurb}" data-build-kind="${kind}" aria-pressed="${scene.placementKind===kind}"><strong>${buildingIcon(kind)}<span class="build-name">${BUILDING_NAMES[kind]}</span></strong><span class="build-size">${size}</span><span class="build-cost" aria-label="${COSTS[kind].wood} dřeva, ${COSTS[kind].stone} ${stone}"><span>${itemIcon('wood')}${COSTS[kind].wood}</span><span>${itemIcon('stone')}${COSTS[kind].stone}</span></span><small>${blurb} · postaveno ${scene.settlement.buildings.filter(b=>b.kind===kind&&b.progress>=1).length} / rozestavěno ${scene.settlement.buildings.filter(b=>b.kind===kind&&b.progress<1).length}</small></button>`;}).join('')}</div><p class="section-hint">Umístění zrušíš pravým tlačítkem nebo Escape.</p><button id="cancel-placement" class="person-stop">Zrušit umisťování</button></section>`;
  $('#build-menu').dataset.stamp=stamp;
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
  drop:index=>{renderDrop(index);if(window.innerWidth<=760)setSidebar(true,true);},
  placement:kind=>{for(const button of document.querySelectorAll<HTMLElement>('[data-build-kind]'))button.setAttribute('aria-pressed',String(button.dataset.buildKind===kind));},
  message: message => toast(message),
  population: () => renderLayers(),
  activity: status => {
    if(view.kind==='object') {
      const object=world.objects.find(o=>view.kind==='object'&&o.id===view.id),label=document.querySelector('#ore-count');
      if(object&&label){if(object.category==='minerals')label.textContent=`Zbývá ${mineralRemaining(object)} / ${MINERAL_MAX} kusů · neobnovuje se`;else renderSelection(object);}
    }
    if (view.kind === 'object') {
      const object=world.objects.find(o=>view.kind==='object'&&o.id===view.id),title=document.querySelector('#object-detail h2');
      if(object&&title)title.textContent=objectName(object);
      if(object?.category==='berries') {
        const count=Math.floor(object.berries??0);
        const label=document.querySelector('#berry-count');if(label)label.textContent=`${count} / ${BERRY_MAX}`;
        const meter=document.querySelector<HTMLMeterElement>('#berry-meter');if(meter)meter.value=count;
      }
    }
    const state=document.querySelector('#wildlife-state');
    if (status) {
      if(state)state.textContent=`${status.age} · ${status.state}${status.sleep}${status.pregnancy}`;
      const set=(id:string,value:string)=>{const el=document.querySelector('#'+id);if(el)el.textContent=value;};
      set('wildlife-health',`${Math.round(status.health)} / ${status.maxHealth}`);
      const meter=document.querySelector<HTMLMeterElement>('#wildlife-health-meter');if(meter){meter.max=status.maxHealth;meter.value=status.health;}
      set('wildlife-hunger',`${Math.round(status.hunger)} %`);
      set('wildlife-thirst',`${Math.round(status.thirst)} %`);
      set('wildlife-fear',`${Math.round(status.fear)} %`);
      set('wildlife-fatigue',`${Math.round(status.fatigue)} / ${Math.round(status.endurance)}`);
      set('wildlife-strength',`${Math.round(status.strength)}`);
    } else if (state) state.textContent='';
  },
  site: (x,y) => { renderTile(x,y); if(window.innerWidth<=760) setSidebar(true,true); },
  settlement: settlement => {
    if(view.kind==='inventory')renderInventory();
    if(view.kind==='drop')renderDrop(view.index);
    if(view.kind==='build-menu')renderBuildMenu();
    if(view.kind==='map') renderMapInfo();
    if(view.kind==='tile') renderTile(view.x,view.y);
    if(view.kind==='building') {
      const b=settlement.buildings.find(b=>view.kind==='building'&&b.id===view.id);
      if(b){renderBuilding(b);refreshStablePanel(b);}else emptyPanel();
    }
    else if(view.kind==='object') { const object=world.objects.find(o=>view.kind==='object'&&o.id===view.id); if(object?.kind==='wreck') renderStorage(settlement,'wreck-store','Vrak · skladiště'); }
  },
  zoom: percent => { $('#zoom-label').textContent = `${percent} %`; },
  hover: (name, x = 0, y = 0, command) => {
    const label = $('#hover-label');
    label.hidden = !name&&!command;
    if(name||command){
      const signature=JSON.stringify([name,command]);
      if(label.dataset.signature!==signature){
        label.dataset.signature=signature;label.replaceChildren();
        label.classList.toggle('command-hint',!!command);label.classList.toggle('is-unavailable',!!command&&!command.available);
        label.dataset.command=command?.icon??'';label.dataset.available=String(command?.available??true);
        if(command){
          const picture=document.createElement('span');picture.className='cursor-action-icon';
          picture.innerHTML=command.icon in BUILDING_NAMES?buildingIcon(command.icon as Building['kind']):actionIcon(command.icon);
          const content=document.createElement('span'),title=document.createElement('strong'),detail=document.createElement('small');
          title.textContent=command.label;detail.textContent=`${command.available?'Pravé tlačítko':'Nedostupné'}${command.detail?` · ${command.detail}`:''}`;
          content.append(title,detail);label.append(picture,content);
        }else label.textContent=name;
      }
      label.setAttribute('role','tooltip');
      label.style.left = `${Math.max(4, Math.min(x + 18, $('#map-area').clientWidth-label.offsetWidth-6))}px`;
      label.style.top = `${Math.max(4, Math.min(y-label.offsetHeight-12,$('#map-area').clientHeight-label.offsetHeight-4))}px`;
    }
  },
});

function openMapInfo() {
  if(!world)return;
  scene.startPlacement(null);scene.selectPerson(null);scene.selectObject(null);renderMapInfo();
  if(window.innerWidth<=760)setSidebar(true);
}
$('#map-info-button').addEventListener('click',openMapInfo);
$('#sidebar-map-button').addEventListener('click',openMapInfo);
$('#inventory-button').addEventListener('click',()=>{
  if(!world)return;
  scene.startPlacement(null);scene.selectPerson(null);scene.selectObject(null);renderInventory();
  if(window.innerWidth<=760)setSidebar(true);
});
$('#people-menu-button').addEventListener('click',()=>{
  if(!world)return;
  scene.startPlacement(null);scene.selectPerson(null);scene.selectObject(null);
  view={kind:'people'};renderPeopleList(scene.people);
  if(window.innerWidth<=760)setSidebar(true);
});
$('#build-menu-button').addEventListener('click',()=>{
  scene.startPlacement(null);renderBuildMenu();if(window.innerWidth<=760)setSidebar(true,true);
});

function renderPeople(people: Settler[], selected: string | null) {
  if(view.kind==='people') { renderPeopleList(people); return; }
  if(view.kind!=='person') return;
  const person=people.find(p=>p.id===selected);
  if(!person) { emptyPanel(); return; }
  const host=$('#context-content');
  if(!host.querySelector('#person-detail')) host.innerHTML='<section id="person-detail"></section>';
  const detail=$('#person-detail');
  if (detail.dataset.person !== person.id) {
    detail.dataset.person = person.id;
    detail.innerHTML = `<div class="person-heading"><h3>${person.name}</h3><button id="find-person" class="person-find" title="Najít postavičku na mapě">${icons.search}<span>Najít</span></button></div><div id="person-armor"></div><p id="person-state"></p><p class="selection-description">${person.description}</p><p id="person-health" class="health-status"></p><meter id="health-meter" min="0" max="100" low="35" high="70" optimum="100" aria-label="Zdraví"></meter><p id="person-protection" class="section-hint"></p><p id="person-location" class="section-hint"></p><button id="give-move" class="new-island-button">Vybrat cíl na mapě</button><button id="stop-person" class="person-stop">Zastavit na nejbližším políčku</button>`;
    $('#person-state').insertAdjacentHTML('afterend', `<div id="person-actions" role="group" aria-label="${isCarrier(person)?'Činnost nosiče':'Akce trosečníka'}">${Object.entries(ACTIONS).filter(([id])=>!isCarrier(person)||id==='carry').map(([id,label])=>`<button data-action="${id}" aria-pressed="false">${actionIcon(id)}<span>${label}</span></button>`).join('')}</div><p id="person-cargo" class="section-hint"></p><div id="person-equipment"></div><button id="leave-house" class="person-stop" hidden>Vyjít z domu</button>`);

  }
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-action]')) button.setAttribute('aria-pressed',String(button.dataset.action===(person.action??'move')));
  const armor=$('#person-armor'),worn=person.equipment?.some(i=>i.kind==='armor'&&i.quantity>0)??false;
  const dressing=scene.settlement.jobs.get(person.id)?.kind==='equip',canDress=scene.settlement.canWearArmor(person);
  const armorStamp=JSON.stringify([isCarrier(person),worn,dressing,canDress]);
  if(armor.dataset.stamp!==armorStamp){
    armor.dataset.stamp=armorStamp;
    armor.innerHTML=isCarrier(person)?'':`<button class="armor-toggle" ${worn?'data-unequip="armor"':'data-wear-armor="true"'} ${!worn&&(!canDress||dressing)?'disabled':''} title="${worn?'Sundat brnění. Při plných rukou zůstane na zemi.':canDress?'Obléct brnění z ruky, ze země nebo ze skladu. 300 zdraví, poloviční rychlost.':'Brnění není k dispozici.'}">${itemIcon('armor')}<span>${worn?'Sundat brnění':dressing?'Jde si obléct brnění':'Obléct brnění'}</span></button>`;
  }
  $('#person-cargo').innerHTML = `${isCarrier(person)?'Brašny':'Náklad'} ${inventoryCount(person)}/${CARRY_CAPACITY}: ` + (person.inventory.map(item => `<span class="cargo-item">${itemIcon(item.kind)}${ITEMS[item.kind] ?? item.kind} ${item.quantity}</span>`).join(', ') || 'prázdný');
  const gear=$('#person-equipment');
  const gearStamp=JSON.stringify([person.inventory,person.equipment,scene.settlement.stock]);
  if(gear.dataset.stamp!==gearStamp) {
    gear.dataset.stamp=gearStamp;
    if(isCarrier(person))gear.innerHTML=`<div class="equipment-controls">${person.inventory.map(item=>`<button data-drop-held="${item.kind}">${itemIcon(item.kind)}Položit</button>`).join('')}</div>`;
    else gear.innerHTML=`<p class="section-hint">Ruce ${inventoryCount(person)}/2 · Tělo ${(person.equipment??[]).map(i=>ITEMS[i.kind]).join(', ')||'volné'}</p><div class="equipment-controls">${(person.equipment??[]).filter(i=>i.kind!=='armor').map(i=>`<button data-unequip="${i.kind}">${itemIcon(i.kind)}Sundat ${ITEMS[i.kind]}</button>`).join('')}${person.inventory.map(i=>`<button data-drop-held="${i.kind}">${itemIcon(i.kind)}Položit</button>`).join('')}${EQUIPMENT_KINDS.filter(k=>k!=='armor'&&(scene.settlement.stock[k]??0)>0).map(k=>`<button data-take-gear="${k}" ${inventoryCount(person)>=2?'disabled':''}>${itemIcon(k)}Vyzvednout ${ITEMS[k]}</button>`).join('')}</div>`;
  }
  $('#leave-house').hidden = !person.sheltered&&!person.tower;
  $('#leave-house').textContent=person.tower?'Sestoupit z věže':'Vyjít z domu';
  $('#person-state').textContent = personActivity(person);
  $('#person-health').textContent = `Zdraví ${Math.round(person.health)} / ${actorMaxHealth(person)}`;
  (document.querySelector('#health-meter') as HTMLMeterElement).max=actorMaxHealth(person);
  (document.querySelector('#health-meter') as HTMLMeterElement).low=actorMaxHealth(person)*.35;
  (document.querySelector('#health-meter') as HTMLMeterElement).high=actorMaxHealth(person)*.7;
  (document.querySelector('#health-meter') as HTMLMeterElement).optimum=actorMaxHealth(person);
  (document.querySelector('#health-meter') as HTMLMeterElement).value = person.health;
  $('#person-protection').textContent = person.tower ? 'Na strážní věži' : person.sheltered ? 'V bezpečí uvnitř domu' : person.health <= 0 ? 'Za chvíli bude opět u lodi.' : inTowerZone(person,towerZones(scene.settlement.buildings,people)) ? 'Pod ochranou strážní věže' : isProtected(person, people) ? 'Ve skupince · chráněn před šelmami' : 'Sám · pozor na šelmy!';
  $('#person-location').textContent = `Políčko [${Math.round(person.x) + 1}, ${Math.round(person.y) + 1}]`;
  $<HTMLButtonElement>('#give-move').disabled = person.health <= 0;
  $<HTMLButtonElement>('#stop-person').disabled = !person.path.length || person.health <= 0;
}
document.addEventListener('click', event => {
  const target = event.target as HTMLElement;
  const station=target.closest<HTMLElement>('[data-station]'),descend=target.closest<HTMLElement>('[data-descend]');
  if(station){const p=scene.people.find(p=>p.id===station.dataset.station),b=scene.settlement.buildings.find(b=>b.id===station.dataset.tower);if(p&&b){if(!scene.settlement.enter(p,b))toast('Věž je plná nebo k ní není cesta.');renderTower(b);}}
  if(descend){const p=scene.people.find(p=>p.id===descend.dataset.descend);if(p){const b=scene.settlement.buildings.find(b=>b.id===p.tower);scene.settlement.setAction(p,'move');if(b)renderTower(b);}}

  const train=target.closest<HTMLElement>('[data-train-donkey]');
  const release=target.closest<HTMLElement>('[data-release-animal]');
  if(release){
    const success=scene.releaseAnimal(release.dataset.stable!,release.dataset.releaseAnimal!);
    toast(success?'Zvíře bylo vypuštěno na svobodu.':'Zvíře nelze vypustit: kolem stáje není volné místo.');
    const building=scene.settlement.buildings.find(b=>b.id===release.dataset.stable);if(building)renderBuilding(building);
  }
  if(train){scene.settlement.trainDonkey(train.dataset.trainDonkey!);const building=scene.settlement.buildings.find(b=>b.id===train.dataset.trainDonkey);if(building)renderBuilding(building);}
  const production=target.closest<HTMLElement>('[data-produce]');
  if(production){scene.settlement.queueProduction(production.dataset.factory!,production.dataset.produce!);const b=scene.settlement.buildings.find(b=>b.id===production.dataset.factory);if(b)renderFactory(b);}
  const cancelProduction=target.closest<HTMLElement>('[data-cancel-produce]');
  if(cancelProduction){scene.settlement.cancelProduction(cancelProduction.dataset.factory!,cancelProduction.dataset.cancelProduce!);const b=scene.settlement.buildings.find(b=>b.id===cancelProduction.dataset.factory);if(b)renderFactory(b);}
  const equipment=target.closest<HTMLElement>('[data-equip], [data-unequip], [data-drop-held], [data-take-gear], [data-wear-armor]');
  if(equipment&&scene.selectedPerson) {
    const p=scene.selectedPerson;
    if(equipment.dataset.wearArmor&&!scene.settlement.requestArmor(p))toast('K brnění se nelze dostat.');
    if(equipment.dataset.equip)scene.settlement.equip(p,equipment.dataset.equip);
    if(equipment.dataset.unequip)scene.settlement.unequip(p,equipment.dataset.unequip);
    if(equipment.dataset.dropHeld)scene.settlement.dropHeld(p,equipment.dataset.dropHeld);
    if(equipment.dataset.takeGear)scene.settlement.takeEquipment(p,equipment.dataset.takeGear);
    renderPeople(scene.people,p.id);
  }
  const person=target.closest<HTMLElement>('[data-select-person]');
  if(person) scene.selectPerson(person.dataset.selectPerson!);
  const findPerson=target.closest<HTMLElement>('[data-find-person]');
  if(findPerson){scene.selectPerson(findPerson.dataset.findPerson!,true);if(window.innerWidth<=760)setSidebar(false);}
  const action=target.closest<HTMLElement>('[data-action]');
  if(action) scene.setAction(action.dataset.action as WorkAction);
  const tab=target.closest<HTMLElement>('.detail-tab');
  if(tab?.dataset.tab) {
    for(const button of document.querySelectorAll<HTMLElement>('.detail-tab')) button.setAttribute('aria-selected', String(button===tab));
    for(const pane of document.querySelectorAll<HTMLElement>('.detail-pane')) pane.hidden = pane.id !== `tab-${tab.dataset.tab}`;
  }
  const build=target.closest<HTMLElement>('[data-build-kind]');
  if(build) {scene.startPlacement(build.dataset.buildKind as Building['kind']);setSidebar(false);}
  if(target.closest('#cancel-placement'))scene.startPlacement(null);
  const demolition=target.closest<HTMLElement>('#demolish-building');
  if(demolition?.dataset.buildingId)scene.demolishBuilding(demolition.dataset.buildingId);
  const expand=target.closest<HTMLElement>('#expand-corral');
  if(expand?.dataset.buildingId) {
    if(scene.expandCorral(expand.dataset.buildingId)) toast(`Ohrada se zvětšila · −${CORRAL_COST} dřeva.`);
    else toast(`Ohradu nelze zvětšit: chybí ${CORRAL_COST} dřeva nebo volné místo.`);
  }
  const leave=target.closest<HTMLElement>('[data-leave-id]');
  if(leave) { const person=scene.people.find(p=>p.id===leave.dataset.leaveId); if(person){scene.settlement.setAction(person,'move');scene.selectPerson(person.id);} }


  if (target.closest('#give-move')) { setSidebar(false);  toast('Klikni na volnou zem, kam má panáček dojít.'); }
  if(target.closest('#find-person')&&scene.selectedPerson){
    scene.selectPerson(scene.selectedPerson.id,true);
    if(window.innerWidth<=760)setSidebar(false);
  }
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
$('#clear-selection').addEventListener('click',()=>{scene.startPlacement(null);scene.selectPerson(null);scene.selectObject(null);emptyPanel();});
document.addEventListener('keydown', event => { if(event.key==='Escape'){scene.startPlacement(null);setSidebar(false);scene.selectPerson(null);scene.selectObject(null);emptyPanel();} });

// Available only in the development server for testing real map interactions.
if (import.meta.env.DEV) Object.assign(window, { prduch: scene });
