import './factory-design-preview.css';
import {
  FACTORY_DESIGNS,
  drawFactoryDesign,
  type DesignKind,
  type DesignVariant,
} from './factory-designs';
const kinds: DesignKind[] = ['smithy', 'foundry', 'toolshop'],
  variants: DesignVariant[] = ['A', 'B', 'C'];
const selected: Partial<Record<DesignKind, DesignVariant>> = {};
const host = document.querySelector<HTMLElement>('#designs')!;
host.innerHTML = kinds
  .map((kind) => {
    const design = FACTORY_DESIGNS[kind];
    return `<section id="${kind}" class="design-section" aria-labelledby="${kind}-title"><div class="section-title"><span class="section-symbol">${kind === 'smithy' ? '⚒' : kind === 'foundry' ? '♨' : '⚙'}</span><div><p class="eyebrow">${kind === 'smithy' ? 'VÝHEŇ · KOVADLINA · VÝZBROJ' : kind === 'foundry' ? 'PECE · ŽHAVÝ KOV · ODLÉVÁNÍ' : 'DŘEVO · LANA · NÁSTROJE'}</p><h2 id="${kind}-title">${design.name}</h2></div></div><div class="design-grid">${variants
      .map((variant) => {
        const option = design.variants[variant];
        return `<article class="design-card" data-card="${kind}-${variant}"><div class="design-art"><span class="variant-code">${design.code}-${variant}</span><canvas data-kind="${kind}" data-variant="${variant}" role="img" aria-label="${design.name} ${variant}: ${option.name}"></canvas></div><div class="design-description"><h3>${variant} · ${option.name}</h3><p>${option.description}</p><button data-select="${kind}-${variant}" aria-label="Vybrat: ${design.name} ${variant}" aria-pressed="false">Vybrat ${variant}</button></div></article>`;
      })
      .join('')}</div></section>`;
  })
  .join('');

document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-select]');
  if (!button) return;
  const [kind, variant] = button.dataset.select!.split('-') as [DesignKind, DesignVariant];
  selected[kind] = variant;
  for (const candidate of document.querySelectorAll<HTMLButtonElement>(
    `[data-select^="${kind}-"]`,
  )) {
    const active = candidate === button;
    candidate.setAttribute('aria-pressed', String(active));
    candidate.closest('.design-card')!.classList.toggle('selected', active);
    candidate.textContent = `${active ? '✓ Vybráno' : 'Vybrat'} ${candidate.dataset.select!.split('-')[1]}`;
  }
  document.querySelector('#selection-summary')!.textContent = kinds
    .map((k) => `${FACTORY_DESIGNS[k].name}: ${selected[k] ?? '—'}`)
    .join(' · ');
  document.querySelector<HTMLButtonElement>('#copy-selection')!.disabled = !kinds.every(
    (k) => selected[k],
  );
  document.querySelector('#copy-status')!.textContent = '';
});
document.querySelector('#copy-selection')!.addEventListener('click', async () => {
  const value = kinds.map((kind) => `${FACTORY_DESIGNS[kind].name} ${selected[kind]}`).join(', ');
  try {
    await navigator.clipboard.writeText(value);
    document.querySelector('#copy-status')!.textContent = 'Zkopírováno. Výběr vlož do zprávy.';
  } catch {
    document.querySelector('#copy-status')!.textContent = `Výběr můžeš opsat: ${value}`;
  }
});

async function render() {
  for (const canvas of document.querySelectorAll<HTMLCanvasElement>('canvas[data-kind]')) {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    canvas.dataset.faces = String(
      drawFactoryDesign(
        canvas,
        canvas.dataset.kind as DesignKind,
        canvas.dataset.variant as DesignVariant,
      ),
    );
  }
  document.querySelector('#preview-state')!.textContent =
    'Všech devět návrhů je připravených. Vyber tři favority.';
  document.body.dataset.ready = 'true';
}
void render();
