import { canTame, enchanted, iceGuard } from './animal-rules';
import { bodySize } from './body-size';
import { constructionWork } from './definitions';
import { isEquipment, ammunition, quiverSpace } from './equipment';
import { BUILDING_NAMES, Settlement, type Building } from './settlement';
import { isHuntTarget, toolName } from './settlement-helpers';
import type { WorkAction } from './settlers';
import {
  CARRY_CAPACITY,
  inventoryCount,
  isCarrier,
  walkable,
  type Cell,
  type DeathSite,
  type Settler,
} from './settlers';
import { hasBow } from './tower-defense';
import { objectName, type World, type WorldObject } from './world';
export interface CursorCommandHint {
  label: string;
  icon: string;
  available: boolean;
  detail?: string;
}
export type ContextCommand = { hint: CursorCommandHint } & (
  | { kind: 'drop'; index: number }
  | { kind: 'takeEquipment'; index: number; item: string }
  | { kind: 'resource'; object: WorldObject; action: WorkAction }
  | { kind: 'catch' | 'hunt'; object: WorldObject }
  | { kind: 'build' | 'shelter' | 'supply'; building: Building }
  | { kind: 'move'; tile: Cell }
  | { kind: 'terrain'; tile: Cell }
  | { kind: 'blocked'; message: string }
);
export interface CommandContext {
  selectedPerson: Settler | null;
  settlement: Settlement;
  deathSites: DeathSite[];
  world: World;
  blocked: Set<string>;
  screenToTile(x: number, y: number): Cell;
  pickDrop(x: number, y: number): { index: number; item: string } | null;
  pickObject(x: number, y: number): WorldObject | null;
  pickBuilding(x: number, y: number): Building | undefined;
}
export class ContextCommands {
  constructor(private host: CommandContext) {}
  toolHint(
    label: string,
    icon: string,
    tool: string,
    toolName: string,
    detail: string,
  ): CursorCommandHint {
    const person = this.host.selectedPerson!;
    if (person.inventory.some((i) => i.kind === tool && i.quantity > 0))
      return { label, icon, available: true, detail };
    const available =
      this.host.settlement.storages.some((s) => (s.items[tool] ?? 0) > 0) ||
      this.host.deathSites.some((d) => d.items.some((i) => i.kind === tool && i.quantity > 0));
    return {
      label,
      icon,
      available: true,
      detail: `${detail} · ${available ? 'nejdřív vyzvedne' : 'čeká na'} ${toolName}`,
    };
  }
  contextCommandAt(x: number, y: number): ContextCommand | null {
    const command = this.resolve(x, y);
    if (!command) return null;
    const action =
      command.kind === 'resource'
        ? command.action
        : command.kind === 'drop' || command.kind === 'supply'
          ? 'carry'
          : command.kind === 'build' ||
              command.kind === 'catch' ||
              command.kind === 'hunt' ||
              command.kind === 'terrain'
            ? command.kind
            : undefined;
    if (action && !this.host.settlement.allowsAction(action)) {
      const message = 'Tuto akci odemkneš postupem v kampani.';
      return {
        kind: 'blocked',
        message,
        hint: { ...command.hint, available: false, detail: message },
      };
    }
    return command;
  }

  private resolve(x: number, y: number): ContextCommand | null {
    const person = this.host.selectedPerson;
    if (!person) return null;
    const blocked = (label: string, message: string, icon = 'move'): ContextCommand => ({
      kind: 'blocked',
      message,
      hint: { label, icon, available: false, detail: message },
    });
    if (person.health <= 0) return blocked('Postava se vrací k lodi', 'Počkej na oživení postavy.');
    const tile = this.host.screenToTile(x, y);
    if (!isCarrier(person) && person.action === 'terrain') {
      const change = this.host.settlement.terrainChangeAt(tile);
      if (!change)
        return blocked('Upravit terén', 'Políčko je obsazené nebo mimo dosah břehu.', 'terrain');
      return {
        kind: 'terrain',
        tile,
        hint: this.toolHint(
          change.terrain === 'grass' ? 'Zasypat vodu' : 'Vyhloubit mělkou vodu',
          'terrain',
          'spade',
          'rýč',
          `Políčko ${tile.x + 1}, ${tile.y + 1}`,
        ),
      };
    }
    const loose = this.host.pickDrop(x, y);
    if (loose) {
      if (!isCarrier(person) && loose.item !== 'armor' && isEquipment(loose.item)) {
        const label = `Vyzvednout ${toolName(loose.item)}`;
        return inventoryCount(person) >= CARRY_CAPACITY && !quiverSpace(person, loose.item)
          ? blocked(label, 'Postava má plné ruce.', 'carry')
          : { kind: 'takeEquipment', ...loose, hint: { label, icon: 'carry', available: true } };
      }
      return {
        kind: 'drop',
        index: loose.index,
        hint: { label: 'Přenést předměty', icon: 'carry', available: true },
      };
    }
    const object = this.host.pickObject(x, y),
      building = this.host.pickBuilding(x, y);
    if (building && this.host.settlement.canLoadShip(person, building))
      return {
        kind: 'supply',
        building,
        hint: {
          label: 'Naložit zásoby na loď',
          icon: 'carry',
          available: true,
          detail: 'Přístaviště',
        },
      };
    if (isCarrier(person)) {
      if (building && constructionWork(building))
        return {
          kind: 'supply',
          building,
          hint: {
            label: 'Zásobovat stavbu',
            icon: 'carry',
            available: true,
            detail: BUILDING_NAMES[building.kind],
          },
        };
      if (object || building)
        return blocked('Tuto akci oslík neumí', 'Oslík nosič umí pouze nosit předměty.', 'carry');
    } else {
      if (object?.kind === 'polarBear' && object.tamedBy)
        return blocked('Vysvobozený medvěd', 'Už je tvůj kamarád.', 'hunt');
      if (object?.kind === 'queen') {
        if (object.tamedBy) return blocked('Královská kobra', 'Už je tvoje kamarádka.', 'catch');
        if (this.host.settlement.cobraCount)
          return blocked('Ochočit královnu', 'Nejdřív přemoz strážkyně.', 'catch');
        return {
          kind: 'catch',
          object,
          hint: this.toolHint('Ochočit královnu', 'catch', 'rope', 'lano', objectName(object)),
        };
      }
      if (object?.ledBy)
        return blocked('Zvíře už někdo vede', 'Zvíře právě míří do stáje.', 'catch');
      if (object?.category === 'animals' && person.action === 'catch') {
        if (!canTame(object.kind))
          return blocked('Nelze ochočit', 'Ochočit lze ovce, koně a oslíky.', 'catch');
        return {
          kind: 'catch',
          object,
          hint: this.toolHint('Ochočit zvíře', 'catch', 'rope', 'lano', objectName(object)),
        };
      }
      if (object?.category === 'trees')
        return {
          kind: 'resource',
          action: 'chop',
          object,
          hint: this.toolHint('Pokácet strom', 'chop', 'axe', 'sekeru', objectName(object)),
        };
      if (object?.category === 'rocks')
        return {
          kind: 'resource',
          action: 'stone',
          object,
          hint: this.toolHint('Vytěžit kámen', 'stone', 'pickaxe', 'krumpáč', objectName(object)),
        };
      if (object?.category === 'minerals')
        return {
          kind: 'resource',
          action: 'mine',
          object,
          hint: this.toolHint('Vytěžit nerost', 'mine', 'pickaxe', 'krumpáč', objectName(object)),
        };
      if (object?.category === 'berries')
        return (object.berries ?? 0) >= 1
          ? {
              kind: 'resource',
              action: 'gather',
              object,
              hint: {
                label: 'Sbírat bobule',
                icon: 'gather',
                available: true,
                detail: objectName(object),
              },
            }
          : blocked('Sbírat bobule', 'Na keři právě nejsou zralé bobule.', 'gather');
      if (isHuntTarget(object)) {
        const label = iceGuard(object.kind)
          ? object.kind === 'polarBear'
            ? 'Zlomit kouzlo'
            : 'Vystřelit'
          : object.category === 'predators'
            ? 'Ulovit šelmu'
            : 'Ulovit zvíře';
        if (
          hasBow(person) &&
          this.host.settlement.campaign?.mission &&
          !ammunition(person, enchanted(object.kind))
        )
          return blocked(
            label,
            enchanted(object.kind) ? 'Potřebuješ otrávený šíp.' : 'Vezmi si šíp.',
            'hunt',
          );
        return hasBow(person)
          ? {
              kind: 'hunt',
              object,
              hint: {
                label,
                icon: 'hunt',
                available: true,
                detail: objectName(object),
              },
            }
          : blocked(
              label,
              this.host.settlement.campaign?.mission
                ? 'Trosečník musí mít v ruce luk nebo kuš.'
                : 'Trosečník musí mít v ruce luk.',
              'hunt',
            );
      }
      if (
        building &&
        constructionWork(building) &&
        (building.progress < 1 || building.kind !== 'house' || person.action === 'build')
      )
        return {
          kind: 'build',
          building,
          hint: this.toolHint(
            building.upgrade ? 'Vylepšovat budovu' : building.ship ? 'Stavět loď' : 'Stavět',
            'build',
            'hammer',
            'kladivo',
            BUILDING_NAMES[building.kind],
          ),
        };
      if (
        building?.kind === 'tower' ||
        building?.kind === 'house' ||
        building?.kind === 'herbalist'
      ) {
        const label =
            building.kind === 'tower'
              ? 'Obsadit věž'
              : building.kind === 'herbalist'
                ? 'Léčit se'
                : 'Schovat se do domu',
          reason = this.host.settlement.entryBlockReason(person, building);
        return reason
          ? blocked(label, reason, building.kind)
          : {
              kind: 'shelter',
              building,
              hint: {
                label,
                icon: building.kind,
                available: true,
                detail: BUILDING_NAMES[building.kind],
              },
            };
      }
      if (building)
        return blocked(
          'Použij levé tlačítko',
          'Levým kliknutím otevřeš informace o budově.',
          building.kind,
        );
    }
    if (!walkable(this.host.world, this.host.blocked, tile, bodySize(person)))
      return blocked('Sem nelze dojít', 'Místo není průchodné.');
    return {
      kind: 'move',
      tile,
      hint: {
        label: 'Jít sem',
        icon: 'move',
        available: true,
        detail: `Políčko ${tile.x + 1}, ${tile.y + 1}`,
      },
    };
  }
}
