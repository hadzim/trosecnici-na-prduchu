import './cannon.css';
import {
  aim,
  CannonBattle,
  HEARTS,
  HEIGHT,
  SHIP_COUNT,
  shot,
  WAVE_COUNT,
  WIDTH,
  type Point,
} from './cannon';
import { cannonArt } from './cannon-art';
import { markComplete } from './mission-menu';
import { CANNON_MISSION, MISSIONS, missionNumber, nextMission } from './missions';
import { createSettler } from './settlers';

export function playCannon(crew: number[]) {
  const id = CANNON_MISSION;
  const next = nextMission(id)!;
  const main = document.createElement('main');
  main.id = 'cannon';
  main.innerHTML = `<section>
    <header>
      <a href="?vyprava=${id}">← Mapa</a>
      <h1>${missionNumber(id)}. ${MISSIONS[id].name}</h1>
      <button id="cannon-pause">Pauza</button>
    </header>
    <div class="cannon-score">
      <span id="cannon-health"></span><span id="cannon-wave"></span><span id="cannon-sunk"></span>
    </div>
    <div class="cannon-sea">
      <canvas width="${WIDTH}" height="${HEIGHT}" aria-label="Dělo na palubě. Táhni dolů a do strany, pak pusť. Nebo miř šipkami a vystřel mezerníkem."></canvas>
      <div class="cannon-message" hidden>
        <h2></h2><p></p>
        <div><button id="cannon-retry">Znovu</button>
        <a id="cannon-next" href="?vyprava=${next}">Do džungle →</a></div>
      </div>
    </div>
    <p role="status"></p>
    <small>Táhni jako u praku. Čím víc dolů, tím dál koule doletí.<br>
      <span>Šipkami zamiř, mezerníkem vystřel.</span></small>
  </section>`;
  document.body.append(main);
  const find = <T extends HTMLElement = HTMLElement>(selector: string) =>
    main.querySelector<T>(selector)!;
  const canvas = find<HTMLCanvasElement>('canvas');
  const paint = cannonArt(
    canvas.getContext('2d')!,
    crew.map((i) => createSettler(i, { x: 0, y: 0 })),
  );
  const pause = find<HTMLButtonElement>('#cannon-pause');
  const message = find('.cannon-message');
  const retry = find<HTMLButtonElement>('#cannon-retry');
  const status = find('[role=status]');
  const health = find('#cannon-health');
  const wave = find('#cannon-wave');
  const sunk = find('#cannon-sunk');
  let battle = new CannonBattle();
  let direction = aim(0, 0.35);
  let drag: { id: number; from: Point; to: Point } | undefined;
  let tutorial = true,
    paused = false,
    time = 0,
    last = performance.now();
  function finished() {
    return battle.state === 'won' || battle.state === 'lost';
  }
  function update() {
    const won = battle.state === 'won';
    const end = finished();
    pause.disabled = end;
    pause.textContent = paused ? 'Pokračovat' : 'Pauza';
    message.hidden = !paused && !end;
    if (!message.hidden) {
      find('h2').textContent = paused ? 'Pauza' : won ? 'Cesta je volná!' : 'Loď se potopila';
      find('.cannon-message p').textContent = paused
        ? 'Piráti čekají, až budeš hrát dál.'
        : won
          ? 'Všech šest lodí je pod vodou. Džungle je na dohled!'
          : 'Zkus nejdřív zasáhnout loď s nejkratším odpočtem.';
      find('#cannon-next').hidden = !won;
      retry.textContent = paused ? 'Pokračovat' : 'Znovu';
    }
    health.textContent = '♥'.repeat(battle.hearts) + '♡'.repeat(HEARTS - battle.hearts);
    health.setAttribute('aria-label', 'Odolnost lodi ' + battle.hearts + ' ze ' + HEARTS);
    wave.textContent = 'Vlna ' + (battle.wave + 1) + ' / ' + WAVE_COUNT;
    sunk.textContent = 'Potopeno ' + battle.sunk + ' / ' + SHIP_COUNT;
  }
  function hint() {
    if (paused || finished()) return '';
    if (battle.outgoing) return 'Koule letí!';
    if (!battle.canShoot)
      return battle.incoming.length
        ? 'Pozor, letí sem koule!'
        : battle.pirates.length
          ? 'Na obzoru jsou další piráti!'
          : battle.sunk === SHIP_COUNT
            ? 'Poslední loď je potopená!'
            : 'Vlna odražena!';
    if (battle.target(shot(direction)) && (!drag || drag.to.y >= drag.from.y))
      return drag ? 'Zamířeno! Pusť a vystřel.' : 'Zamířeno! Stiskni mezerník.';
    if (drag) return 'Miř na trup u hladiny. Pusť, až zaměřovač zezelená.';
    if (battle.state === 'ready') return 'Táhni dolů a do strany. První výstřel spustí odpočet.';
    if (battle.bursts.some((b) => b.kind === 'miss')) return 'Vedle! Zkus to znovu.';
    return 'Potop loď dřív, než jí doběhne odpočet!';
  }
  function toggle() {
    if (finished()) return;
    paused = !paused;
    drag = undefined;
    status.textContent = hint();
    last = performance.now();
    update();
  }
  pause.onclick = toggle;
  retry.onclick = () => {
    if (paused) return toggle();
    battle = new CannonBattle();
    direction = aim(0, 0.35);
    tutorial = true;
    time = 0;
    last = performance.now();
    update();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !paused && !finished()) toggle();
  });
  function coords(event: PointerEvent): Point {
    const box = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) * WIDTH) / box.width,
      y: ((event.clientY - box.top) * HEIGHT) / box.height,
    };
  }
  canvas.onpointerdown = (event) => {
    if (paused || !battle.canShoot || drag || event.button !== 0) return;
    const from = coords(event);
    canvas.setPointerCapture(event.pointerId);
    drag = { from, to: from, id: event.pointerId };
    direction = aim(0, 0);
    tutorial = false;
  };
  function point(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return;
    drag.to = coords(event);
    const dx = drag.from.x - drag.to.x;
    const dy = drag.to.y - drag.from.y;
    direction = aim(dx / 175, dy / 140);
    return dy >= 0 && Math.hypot(dx, dy) > 13;
  }
  canvas.onpointermove = point;
  canvas.onpointerup = (event) => {
    if (drag?.id !== event.pointerId) return;
    if (point(event)) battle.fire(direction);
    drag = undefined;
  };
  canvas.onlostpointercapture = (event) => {
    if (drag?.id === event.pointerId) drag = undefined;
  };
  document.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape' && !event.repeat) return toggle();
    if (paused || drag || !battle.canShoot) return;
    const { side, power } = direction;
    switch (event.key) {
      case 'ArrowLeft':
        direction = aim(side - 0.08, power);
        break;
      case 'ArrowRight':
        direction = aim(side + 0.08, power);
        break;
      case 'ArrowUp':
        direction = aim(side, power + 0.08);
        break;
      case 'ArrowDown':
        direction = aim(side, power - 0.08);
        break;
      case ' ':
        if (!event.repeat) battle.fire(direction);
        break;
      default:
        return;
    }
    event.preventDefault();
    tutorial = false;
  });
  function frame(now: number) {
    requestAnimationFrame(frame);
    const elapsed = now - last;
    if (paused || finished() || elapsed < 1000 / 30 - 1) return;
    last = now;
    const dt = Math.min(0.25, elapsed / 1000);
    time += dt;
    const oldWave = battle.wave,
      oldHealth = battle.hearts,
      oldSunk = battle.sunk;
    battle.advance(dt);
    if (finished()) {
      drag = undefined;
      if (battle.state === 'won') markComplete(id);
    }
    if (
      finished() ||
      oldWave !== battle.wave ||
      oldSunk !== battle.sunk ||
      oldHealth !== battle.hearts
    )
      update();
    const text = hint();
    if (status.textContent !== text) status.textContent = text;
    paint(battle, direction, time, drag, tutorial);
  }
  update();
  requestAnimationFrame(frame);
}
