import { days, GameCalendar, SECONDS_PER_YEAR } from './game-time';
import { IslandDisasters, type DisasterReport, type DisasterSnapshot } from './island-disasters';
import type { BowShot, Settlement } from './settlement';
import { advanceSettler, inventoryCount, type Settler } from './settlers';
import { practiceSkill, skillSpeed } from './skills';
import type { WildlifeSimulation } from './wildlife';
import type { World } from './world';

/** Simulation orchestration without Phaser, DOM, cameras or rendering. Durations are seconds. */
export class GameSimulation {
  lastArrivalYear: number;
  private nextArrivalCheck = 0;
  readonly disasters?: IslandDisasters;

  constructor(
    readonly world: World,
    readonly people: Settler[],
    readonly settlement: Settlement,
    readonly wildlife: WildlifeSimulation,
    readonly calendar: GameCalendar,
    private readonly options: {
      lives?: number;
      lastArrivalYear?: number;
      disasters?: DisasterSnapshot;
    } = {},
  ) {
    this.lastArrivalYear =
      options.lastArrivalYear ?? Math.floor(calendar.elapsed / SECONDS_PER_YEAR);
    if (world.highlands)
      this.disasters = new IslandDisasters(world.seed, calendar.elapsed, options.disasters);
  }

  advanceSettlement(
    dt: number,
    animalsPaused: boolean,
    onShot?: BowShot,
    onArrival?: (person: Settler) => void,
    onDisaster?: (report: DisasterReport) => void,
  ) {
    const date = this.calendar.advance(dt);
    const terrainRevision = this.settlement.terrainRevision;
    this.settlement.update(dt, !animalsPaused, onShot);
    this.disasters?.update(this.calendar.elapsed, this.settlement, this.people, onDisaster);
    if (this.settlement.terrainRevision !== terrainRevision) this.wildlife.refreshHabitat();
    const nextYear = this.lastArrivalYear + 1;
    if (
      !this.settlement.campaign?.mission &&
      this.calendar.elapsed >= nextYear * SECONDS_PER_YEAR &&
      this.calendar.elapsed >= this.nextArrivalCheck
    ) {
      const person = this.settlement.receiveArrival(nextYear, this.options.lives);
      if (person) {
        this.lastArrivalYear = nextYear;
        onArrival?.(person);
      } else this.nextArrivalCheck = this.calendar.elapsed + days(1);
    }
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
