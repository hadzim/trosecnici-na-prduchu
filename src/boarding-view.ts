import './boarding.css';
import { Boarding, RAID, pirateGate, throughGate, type Side } from './boarding';
import { boardingArt } from './boarding-art';
import { markComplete } from './mission-menu';
import { createSettler } from './settlers';

export function playBoarding(crew: number[]) {
  const people = crew.map((i) => createSettler(i, { x: 0, y: 0 }));
  const main = document.createElement('main');
  main.id = 'boarding';
  document.body.append(main);
  main.innerHTML = `<section>
 <header><a href="?vyprava=2">← Mapa</a><h1>2. Na lodi</h1><button id="battle-toggle">Vyrazit!</button></header>
 <div class="deck"><canvas width="960" height="680" aria-label="Dráha na palubě. Vyber levou nebo pravou stranu."></canvas>
 <div class="raid-hud"><strong id="score"></strong><span id="wave"></span></div>
 <progress max="${RAID.length}" aria-label="Postup po palubě"></progress></div>
 <div class="paths"><button data-lane="0"></button><button data-lane="1"></button></div>
 <p role="status"></p><a id="battle-next" href="?vyprava=3" hidden>Na poušť →</a>
 </section>`;
  const find = <T extends HTMLElement = HTMLElement>(selector: string) =>
    main.querySelector<T>(selector)!;
  const toggle = find<HTMLButtonElement>('#battle-toggle'),
    next = find('#battle-next'),
    score = find('#score'),
    wave = find('#wave'),
    status = find('[role=status]'),
    progress = find<HTMLProgressElement>('progress');
  const buttons = main.querySelectorAll<HTMLButtonElement>('[data-lane]');
  const canvas = find<HTMLCanvasElement>('canvas');
  const draw = boardingArt(canvas.getContext('2d')!, people);
  let game = new Boarding(),
    running = false,
    last = 0;
  function refresh() {
    const pair = RAID[game.wave];
    score.textContent = 'Posádka ' + game.size;
    wave.textContent = 'Vlna ' + Math.min(RAID.length, game.wave + 1) + ' / ' + RAID.length;
    toggle.textContent = game.outcome
      ? 'Znovu'
      : running
        ? 'Pauza'
        : game.elapsed
          ? 'Pokračovat'
          : 'Vyrazit!';
    next.hidden = game.outcome !== 'won';
    status.textContent =
      game.outcome === 'won'
        ? 'Kapitán je za námi. Posádka doplula k oáze!'
        : game.outcome === 'lost'
          ? 'Posádka je na nule. Zkus vybrat jinou cestu.'
          : !game.elapsed && !running
            ? people.map((p) => p.name).join(', ') +
              ' · Řiď šipkami nebo dotykem. V cíli musí někdo zbýt!'
            : !running
              ? 'Pauza · Tlačítka ukazují, kolik kamarádů ti na každé cestě zbude.'
              : game.wave === RAID.length - 1
                ? 'Kapitán! Vydrží tvá posádka poslední útok?'
                : pair.includes('÷2')
                  ? 'Při dělení dvěma zůstane ze sedmi trojice, z osmi čtveřice.'
                  : pirateGate(pair[0])
                    ? 'Piráti! Kde ti zůstane víc kamarádů?'
                    : 'Posily! Která brána ti přidá víc kamarádů?';
    buttons.forEach((b, i) => {
      b.disabled = !!game.outcome;
      b.setAttribute('aria-pressed', String(game.lane === i));
      b.classList.toggle('danger', !!pair && pirateGate(pair[i]));
      const paused = !running && game.elapsed > 0 && !game.outcome;
      b.textContent = paused
        ? game.size + ' ' + pair[i] + ' → ' + throughGate(game.size, pair[i])
        : (i ? 'Vpravo →' : '← Vlevo') + (pair ? '   ' + pair[i] : '');
    });
    progress.value = game.wave + game.progress;
    draw(game, running);
  }
  function steer(lane: Side) {
    if (game.outcome || lane === game.lane) return;
    game.steer(lane);
    if (!running) game.position = lane;
    refresh();
  }
  buttons.forEach((b, i) => (b.onclick = () => steer(i as Side)));
  function point(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    steer(event.clientX < rect.left + rect.width / 2 ? 0 : 1);
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    point(e);
  };
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) point(e);
  };
  toggle.onclick = () => {
    if (game.outcome) {
      game = new Boarding();
      running = false;
    } else running = !running;
    last = performance.now();
    refresh();
  };
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      steer(e.key === 'ArrowLeft' ? 0 : 1);
    } else if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      toggle.click();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && running) {
      running = false;
      refresh();
    }
  });
  function tick(now: number) {
    if (running && now - last >= 1000 / 30) {
      const before = game.wave;
      game.advance(Math.min(0.25, (now - last) / 1000));
      last = now;
      if (game.outcome) {
        running = false;
        if (game.outcome === 'won') markComplete(2);
      }
      if (game.wave !== before) refresh();
      else {
        progress.value = game.wave + game.progress;
        draw(game, running);
      }
    }
    requestAnimationFrame(tick);
  }
  refresh();
  requestAnimationFrame(tick);
}
