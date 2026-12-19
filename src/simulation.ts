import { GameCalendar } from './game-time';
import type { BowShot, Settlement } from './settlement';
import { advanceSettler, inventoryCount, type Settler } from './settlers';
import { practiceSkill, skillSpeed } from './skills';
import type { WildlifeSimulation } from './wildlife';
import type { World } from './world';

/** Simulation orchestration without Phaser, DOM, cameras or rendering. Durations are seconds. */
export class GameSimulation {
  constructor(
    readonly world: World,
    readonly people: Settler[],
    readonly settlement: Settlement,
    readonly wildlife: WildlifeSimulation,
    readonly calendar: GameCalendar,
  ) {}

  advanceSettlement(dt: number, animalsPaused: boolean, onShot?: BowShot) {
    const date = this.calendar.advance(dt);
    const terrainRevision = this.settlement.terrainRevision;
    this.settlement.update(dt, !animalsPaused, onShot);
    if (this.settlement.terrainRevision !== terrainRevision) this.wildlife.refreshHabitat();
    return date;
  }

  advancePerson(person: Settler, dt: number) {
    const job = this.settlement.jobs.get(person.id);
    const hauling =
      (job?.kind === 'supply' || job?.kind === 'deposit') && inventoryCount(person) > 0;
    const traveled = advanceSettler(
      person,
      dt,
      this.world,
      hauling ? skillSpeed(person, 'carry') : 1,
    );
    if (hauling) practiceSkill(person, 'carry', traveled);
  }

  advanceWildlife(dt: number) {
    return this.wildlife.update(dt);
  }
}
