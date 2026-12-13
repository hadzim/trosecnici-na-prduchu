import './factory-design-preview.css';
import { HOUSE_DESIGNS, houseDesignMesh } from './house-designs';
import type { DesignVariant } from './factory-designs';

const variants = Object.keys(HOUSE_DESIGNS) as DesignVariant[];
const host = document.querySelector<HTMLElement>('#houses')!;
host.innerHTML = variants
  .map((variant) => {
    const design = HOUSE_DESIGNS[variant];
    return `<article class="design-card"><div class="design-art"><span class="variant-code">${variant}</span><canvas data-variant="${variant}" role="img" aria-label="${design.name}"></canvas></div><div class="design-description"><h3>${design.name}</h3><p>${design.description}</p><button aria-pressed="false" data-select="${variant}">Vybrat ${variant}</button></div></article>`;
  })
  .join('');

for (const canvas of host.querySelectorAll<HTMLCanvasElement>('canvas')) {
  const variant = canvas.dataset.variant as DesignVariant;
  const width = 228,
    height = 200,
    resolution = 3;
  canvas.width = width * resolution;
  canvas.height = height * resolution;
  houseDesignMesh(variant).bake(canvas.getContext('2d')!, {
    width,
    height,
    resolution,
    originX: width / 2,
    originY: 94,
  });
}

host.addEventListener('click', (event) => {
  const chosen = (event.target as Element).closest<HTMLButtonElement>('[data-select]');
  if (!chosen) return;
  for (const button of host.querySelectorAll<HTMLButtonElement>('[data-select]')) {
    const active = button === chosen;
    button.closest('.design-card')!.classList.toggle('selected', active);
    button.setAttribute('aria-pressed', String(active));
    button.textContent = `${active ? 'Vybráno' : 'Vybrat'} ${button.dataset.select}`;
  }
});

document.body.dataset.ready = 'true';
