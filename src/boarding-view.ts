import './boarding.css';
import { Boarding, RAID, type Fighter } from './boarding';
import { fighterFrames, deck } from './boarding-art';
import { markComplete } from './mission-menu';
import { createSettler } from './settlers';
import { drawPortrait } from './person-art';

export function playBoarding(crew: number[]) {
  const people = crew.map((i) => createSettler(i, { x: 0, y: 0 }));
  const main = document.createElement('main');
  main.id = 'boarding';
  document.body.append(main);
  main.innerHTML = `<section>
    <header><a href="?vyprava=2">← Mapa</a><h1>2. Na lodi</h1><strong id="score"></strong></header>
    <p>Vyber postavu a pak prkno, které bude bránit mečem. Hlídej všechna tři prkna, ať piráti neukradnou mapu z truhly!</p>
    <div class="deck"><canvas width="1000" height="550"></canvas>${[1, 2, 3].map((n) => `<button data-plank="${n - 1}" aria-label="Bránit prkno ${n}">${n}</button>`).join('')}</div>
    <div class="crew-buttons">${people.map((p, i) => `<button data-guard="${i}"><canvas aria-hidden="true"></canvas><span>${p.name}<small></small></span></button>`).join('')}</div>
    <footer><span role="status"></span><button id="battle-toggle">Do boje!</button><a id="battle-next" href="?vyprava=3" hidden>Na poušť →</a></footer>
    </section>`;
  const game = new Boarding();
  const toggle = main.querySelector<HTMLButtonElement>('#battle-toggle')!;
  const status = main.querySelector<HTMLElement>('[role=status]')!;
  const score = main.querySelector<HTMLElement>('#score')!;
  const next = main.querySelector<HTMLElement>('#battle-next')!;
  const ctx = main.querySelector('canvas')!.getContext('2d')!;
  const background = deck(),
    heroes = people.map((p) => fighterFrames(p)),
    pirate = fighterFrames(),
    captain = fighterFrames(undefined, true);
  let selected = 0,
    running = false,
    last = performance.now(),
    previous = '';
  const buttons = main.querySelectorAll<HTMLButtonElement>('[data-guard]');
  const planks = main.querySelectorAll<HTMLButtonElement>('[data-plank]');
  buttons.forEach((button, i) => {
    drawPortrait(button.querySelector('canvas')!, people[i]);
    button.onclick = () => {
      selected = i;
      render();
    };
  });
  planks.forEach((b, lane) => {
    b.onclick = () => {
      game.guard(selected, lane);
      const available = game.crew.findIndex((c) => c.lane < 0);
      if (available >= 0) selected = available;
      render();
    };
  });
  toggle.onclick = () => {
    if (game.outcome) {
      location.reload();
      return;
    }
    running = !running;
    last = performance.now();
    render();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      running = false;
      render();
    }
  });
  function draw(
    f: Fighter,
    frames: HTMLCanvasElement[],
    enemy: boolean,
    moving: boolean,
    index: number,
  ) {
    if (f.health <= 0) return;
    const t = game.elapsed;
    const attack = Math.max(0, f.cooldown - (enemy ? 0.85 : 0.47)) / 0.35;
    const x = f.x * 10,
      y = 170 + f.y * 145;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#45261266';
    ctx.beginPath();
    ctx.ellipse(0, 0, 27, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!enemy && index === selected) {
      ctx.strokeStyle = '#e7ff83';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    const size = f.max > 100 ? 1.12 : 0.9;
    ctx.scale(size, size);
    ctx.drawImage(frames[moving ? 1 + (Math.floor(t * 13) % 8) : 0], -64, -123);
    ctx.save();
    ctx.scale(enemy ? -1 : 1, 1);
    ctx.translate(22, -33);
    ctx.rotate(0.55 + Math.sin(attack * Math.PI) * 1.3);
    ctx.fillStyle = '#f9c257';
    ctx.fillRect(-3, -8, 6, 19);
    ctx.fillRect(-10, -8, 20, 5);
    ctx.fillStyle = '#e9f8ff';
    ctx.strokeStyle = '#46535c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, -8);
    ctx.lineTo(-4, -36);
    ctx.lineTo(1, -47);
    ctx.lineTo(5, -36);
    ctx.lineTo(4, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#243338';
    ctx.fillRect(-27, -117, 54, 9);
    ctx.fillStyle = enemy ? '#fb7958' : '#c3ee72';
    ctx.fillRect(-25, -115, (50 * f.health) / f.max, 5);
    ctx.restore();
  }
  function render() {
    const stamp = JSON.stringify([
      running,
      selected,
      game.outcome,
      game.defeated,
      game.pirates.length,
      game.crew.map((c) => [c.health, c.lane]),
    ]);
    if (previous !== stamp) {
      previous = stamp;
      score.textContent = 'Piráti ' + game.defeated + ' / ' + RAID.length;
      buttons.forEach((b, i) => {
        const c = game.crew[i];
        b.setAttribute('aria-pressed', String(i === selected));
        b.disabled = !c.health || !!game.outcome;
        b.querySelector('small')!.textContent = !c.health
          ? 'Odpočívá'
          : (c.lane < 0 ? 'Čeká' : 'Prkno ' + (c.lane + 1)) + ' · ♥ ' + c.health;
      });
      planks.forEach((b) => (b.disabled = !!game.outcome));
      toggle.textContent = game.outcome
        ? 'Hrát znovu'
        : running
          ? 'Pauza'
          : game.elapsed
            ? 'Pokračovat'
            : 'Do boje!';
      const ready = new Set(game.crew.filter((c) => c.lane >= 0).map((c) => c.lane)).size === 3;
      toggle.disabled = !game.elapsed && !ready;
      status.textContent =
        game.outcome === 'won'
          ? 'Mapa je v bezpečí! Vyplouváme na poušť.'
          : game.outcome === 'lost'
            ? 'Piráti získali mapu. Zkus to znovu!'
            : !ready
              ? 'Obsadit všechna prkna · ' + people[selected].name
              : !running
                ? 'Můžeš přesouvat posádku.'
                : game.pirates.length === RAID.length
                  ? 'Kapitán! Pošli dvě postavy na prostřední prkno.'
                  : 'Posily můžeš poslat i během boje.';
      next.hidden = game.outcome !== 'won';
      if (game.outcome === 'won') markComplete(2);
    }
    ctx.clearRect(0, 0, 1000, 550);
    ctx.drawImage(background, 0, 0);
    game.crew.forEach((c, i) => draw(c, heroes[i], false, c.lane >= 0 && c.y !== c.lane, i));
    game.pirates.forEach((p, i) =>
      draw(p, p.max > 100 ? captain : pirate, true, p.x > 39 || !p.cooldown, i),
    );
  }
  function tick(now: number) {
    if (running && now - last >= 1000 / 30) {
      const seconds = Math.min(0.25, (now - last) / 1000);
      last = now;
      const steps = Math.ceil(seconds * 60);
      for (let i = 0; i < steps; i++) game.advance(seconds / steps);
      if (!game.crew[selected].health)
        selected = Math.max(
          0,
          game.crew.findIndex((c) => c.health),
        );
      render();
    }
    if (!game.outcome) requestAnimationFrame(tick);
  }
  render();
  requestAnimationFrame(tick);
}
