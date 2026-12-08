import { animalTraits as rawAnimalTraits } from './animal-rules';
import { corralCapacity } from './corral-layout';
import type { IslandScene } from './game';
import { calendarLifeCycle, formatDuration } from './game-time';
import type { View } from './panel-state';
import { DONKEY_TRAINING_TIME, type Building, type Livestock } from './settlement';
import { objectName, type World, type WorldObject } from './world';

const animalTraits = (kind: Parameters<typeof rawAnimalTraits>[0]) =>
  calendarLifeCycle(rawAnimalTraits(kind));
const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
export function createStablePanel(context: {
  scene: IslandScene;
  view: View;
  world: World;
  seed: number;
  icons: Record<string, string>;
}) {
  function stableNeeds(animal: Livestock) {
    const states: Record<string, string> = {
      wandering: 'Prochází se',
      grazing: 'Pase se',
      'going-water': 'Jde k napajedlu',
      drinking: 'Pije',
      'seeking-mate': 'Hledá partnera',
      mating: 'Páří se',
      sleeping: 'Odpočívá',
      foraging: 'Hledá potravu',
    };
    return `${states[animal.state ?? 'wandering'] ?? 'Odpočívá'} · hlad ${Math.round(animal.hunger ?? 0)} · žízeň ${Math.round(animal.thirst ?? 0)}${animal.pregnancy != null ? ` · březí ${formatDuration(animal.pregnancy)}` : ''}`;
  }
  function donkeyTrainingText(building: Building) {
    const job = building.donkeyTraining;
    return !job
      ? context.scene.settlement.canTrainDonkey(building.id)
        ? 'Výcvik trvá 3 dny.'
        : building.animals?.some(
              (a) => a.kind === 'donkey' && a.age >= animalTraits('donkey').juvenile,
            )
          ? 'Oslici lze vycvičit po porodu.'
          : 'Oslátko musí nejprve dospět.'
      : job.remaining <= 0
        ? 'Čeká na volné místo u stáje.'
        : `Zbývá ${formatDuration(job.remaining)} · ${Math.floor((1 - job.remaining / DONKEY_TRAINING_TIME) * 100)} %`;
  }
  function donkeyTrainingPanel(building: Building) {
    if (!building.animals?.some((a) => a.kind === 'donkey')) return '';
    return `<section class="donkey-training"><h3>Oslík nosič</h3><button id="train-donkey" class="person-stop" data-train-donkey="${building.id}" ${context.scene.settlement.canTrainDonkey(building.id) ? '' : 'disabled'}>${building.donkeyTraining ? 'Probíhá výcvik' : 'Vycvičit oslíka'}</button><p id="donkey-training-time" class="section-hint">${donkeyTrainingText(building)}</p></section>`;
  }
  function refreshStablePanel(building: Building) {
    if (building.kind !== 'stable' || building.progress < 1) return;
    const training = document.querySelector<HTMLButtonElement>('#train-donkey'),
      timer = document.querySelector('#donkey-training-time');
    if (training) {
      training.disabled = !context.scene.settlement.canTrainDonkey(building.id);
      training.textContent = building.donkeyTraining ? 'Probíhá výcvik' : 'Vycvičit oslíka';
    }
    if (timer) timer.textContent = donkeyTrainingText(building);
    const count = document.querySelector<HTMLElement>('#stable-count');
    if (count)
      count.textContent = `Obsazeno ${building.animals?.length ?? 0} / ${corralCapacity(building)} zvířat`;
    for (const animal of building.animals ?? []) {
      const name = document.querySelector<HTMLElement>(`[data-animal-name="${animal.id}"]`);
      if (name)
        name.textContent = objectName({
          kind: animal.kind,
          sex: animal.sex,
          age: animal.age,
        } as WorldObject);
      const needs = document.querySelector<HTMLElement>(`[data-animal-needs="${animal.id}"]`);
      if (needs) needs.textContent = stableNeeds(animal);
      const health = document.querySelector<HTMLElement>(`[data-animal-health="${animal.id}"]`);
      if (health) health.textContent = `zdraví ${Math.round(animal.health)}`;
    }
  }
  return { stableNeeds, donkeyTrainingText, donkeyTrainingPanel, refreshStablePanel };
}
