import type { BuildingKind } from './definitions';
import type { Settlement } from './settlement';
import type { Settler, WorkAction } from './settlers';

import { isSeaMission, isMissionBuilding, VILLAGE, type MissionId } from './missions';
const steps = [
  { title: 'Rozhlédni se po ostrově', task: 'Vyber panáčka a pošli ho o políčko dál.' },
  { title: 'Dřevo na přístřešek', task: 'Pokácej strom a doprav do vraku alespoň 2 kusy dřeva.' },
  { title: 'Kámen na přístřešek', task: 'Vytěž kámen a doprav do vraku alespoň 1 kus.' },
  {
    title: 'Postav dům',
    task: 'V nabídce staveb vyber dům. Umísti ho na trávu a pošli postavu stavět.',
  },
  { title: 'Schovej dva trosečníky', task: 'Pošli dva panáčky do stejného dokončeného domu.' },
  { title: 'Založ skladiště', task: 'Postav skladiště, aby osada měla místo pro další zásoby.' },
  {
    title: 'První noc zvládnuta!',
    task: 'Všechny stavby a akce jsou odemčené. Pokračuj v budování osady.',
  },
] as const;

const actionUnlocks: Partial<Record<WorkAction, number>> = {
  move: 0,
  chop: 1,
  carry: 1,
  stone: 2,
  build: 3,
};
const buildingUnlocks: Partial<Record<BuildingKind, number>> = { house: 3, warehouse: 5 };
export const FINAL_CAMPAIGN_STEP = steps.length - 1;

export class Campaign {
  constructor(
    public step = 0,
    readonly mission?: MissionId,
    public complete = false,
  ) {}
  goals(settlement: Settlement) {
    return Object.entries(VILLAGE).map(([kind, needed]) => ({
      kind: kind as BuildingKind,
      needed,
      built: settlement.buildings.filter((b) => b.kind === kind && b.progress >= 1).length,
    }));
  }

  get objective() {
    return steps[this.step];
  }

  allowsAction(action: WorkAction) {
    if (this.mission) return !isSeaMission(this.mission);
    return this.step >= (actionUnlocks[action] ?? FINAL_CAMPAIGN_STEP);
  }

  allowsBuilding(kind: BuildingKind) {
    if (this.mission)
      return (
        !isSeaMission(this.mission) &&
        (kind !== 'tailor' || this.mission === 6) &&
        (kind !== 'harbor' || this.mission === 1)
      );
    if (isMissionBuilding(kind)) return false;
    return this.step >= (buildingUnlocks[kind] ?? FINAL_CAMPAIGN_STEP);
  }

  advance(people: Settler[], settlement: Settlement) {
    if (this.mission) {
      if (this.mission === 7 && !this.complete) this.complete = settlement.iceEnemies.length === 0;
      if (this.mission === 1 && !this.complete)
        this.complete = this.goals(settlement).every((g) => g.built >= g.needed);
      return;
    }
    const finished = (kind: BuildingKind) =>
      settlement.buildings.filter((b) => b.kind === kind && b.progress >= 1);
    let done = false;
    switch (this.step) {
      case 0:
        done = people.some((p) => Math.hypot(p.x - p.spawn.x, p.y - p.spawn.y) >= 1);
        break;
      case 1:
        done = (settlement.stock.wood ?? 0) >= 2;
        break;
      case 2:
        done = (settlement.stock.stone ?? 0) >= 1;
        break;
      case 3:
        done = finished('house').length > 0;
        break;
      case 4:
        done = finished('house').some(
          (b) => people.filter((p) => p.sheltered === b.id).length >= 2,
        );
        break;
      case 5:
        done = finished('warehouse').length > 0;
        break;
    }
    if (done) this.step++;
  }
}
