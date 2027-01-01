import './style.css';
import './start.css';
import { openChart } from './mission-menu';
import { CANNON_MISSION, missionId, missionUrl } from './missions';
import { parseGameOptions, parseSeed } from './game-options';
import { launch, parseSave, readLocalSave, SAVE_LIMIT, type GameSave } from './game-save';

function begin(saved?: GameSave) {
  if (saved) {
    launch.save = saved;
    const url = new URL(location.href);
    url.search = saved.options.mission
      ? missionUrl(saved.options.mission, saved.options.crew!)
      : '';
    url.searchParams.set('mapa', String(saved.seed));
    url.searchParams.set('zivoty', String(saved.options.lives ?? 'nekonecno'));
    url.searchParams.set('selmy', saved.options.predators ? 'ano' : 'ne');
    if (saved.options.campaign) url.searchParams.set('kampan', '1');
    if (saved.disasters) url.searchParams.set('vysocina', '1');
    else url.searchParams.delete('vysocina');
    history.pushState({}, '', url);
  }
  document.querySelector<HTMLElement>('#start-menu')!.hidden = true;
  const options = saved?.options ?? parseGameOptions(params);
  if (options.mission === CANNON_MISSION && options.crew) {
    const crew = options.crew;
    void import('./cannon-view').then(({ playCannon }) => playCannon(crew));
    return;
  }
  if (options.mission === 2 && options.crew) {
    const crew = options.crew;
    void import('./boarding-view').then(({ playBoarding }) => playBoarding(crew));
    return;
  }
  document.querySelector<HTMLElement>('#app')!.hidden = false;
  void import('./main');
}

const params = new URLSearchParams(location.search);
if (parseSeed(params.get('mapa')) !== null) {
  begin();
} else {
  const menu = document.querySelector<HTMLElement>('#start-menu')!;
  const dialog = document.querySelector<HTMLDialogElement>('#free-play-dialog')!;
  const map = document.querySelector<HTMLInputElement>('#start-map')!;
  let seed = 2406;
  try {
    seed = parseSeed(localStorage.getItem('prduch-seed')) ?? seed;
  } catch {
    // The launcher also works when browser storage is disabled.
  }
  map.value = String(seed);
  menu.hidden = false;
  document.querySelector('#start-campaign')!.addEventListener('click', () => openChart());
  if (params.has('vyprava')) openChart(missionId(Number(params.get('vyprava'))));
  document.querySelector('#start-tutorial')!.addEventListener('click', () => {
    location.assign('?mapa=2406&kampan=1');
  });
  const resume = document.querySelector<HTMLButtonElement>('#continue-game')!;
  const file = document.querySelector<HTMLInputElement>('#game-file')!;
  const error = document.querySelector<HTMLElement>('#save-error')!;
  const updateContinue = () => {
    resume.disabled = !readLocalSave();
  };
  updateContinue();
  window.addEventListener('pageshow', updateContinue);
  resume.addEventListener('click', () => {
    const saved = readLocalSave();
    if (saved) begin(saved);
    else updateContinue();
  });
  document.querySelector('#import-game')!.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const selected = file.files?.[0];
    if (!selected) return;
    file.value = '';
    try {
      if (selected.size > SAVE_LIMIT) throw new Error('Soubor hry je příliš velký.');
      begin(parseSave(await selected.text()));
    } catch (problem) {
      error.textContent = problem instanceof Error ? problem.message : 'Hru se nepodařilo načíst.';
      error.hidden = false;
    }
  });
  document.querySelector('#free-play')!.addEventListener('click', () => dialog.showModal());
  document.querySelector('#free-play-back')!.addEventListener('click', () => dialog.close());
  dialog.querySelector('form')!.addEventListener('submit', () => dialog.close());
}
