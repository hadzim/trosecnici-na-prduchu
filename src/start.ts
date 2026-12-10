import './style.css';
import './start.css';
import { parseSeed } from './game-options';

const params = new URLSearchParams(location.search);
if (parseSeed(params.get('mapa')) !== null) {
  document.querySelector<HTMLElement>('#app')!.hidden = false;
  void import('./main');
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
  document.querySelector('#free-play')!.addEventListener('click', () => dialog.showModal());
  document.querySelector('#free-play-back')!.addEventListener('click', () => dialog.close());
  dialog.querySelector('form')!.addEventListener('submit', () => dialog.close());
}
