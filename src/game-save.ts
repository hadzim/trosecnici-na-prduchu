import type { GameOptions } from './game-options';
import { FINAL_CAMPAIGN_STEP } from './campaign';
import { BUILDING_NAMES, isUpgradeable } from './definitions';
import { isResource, ITEM_IDS } from './item-types';
import { MAX_RESERVE_TARGET } from './economy';
import { SECONDS_PER_YEAR } from './game-time';
import { DISASTER_NAMES, type DisasterSnapshot } from './island-disasters';
import { RECIPES } from './production';
import type { Settlement } from './settlement';
import { missionId, validCrew } from './missions';
import { APPEARANCES, SETTLER_PROFILES, type DeathSite, type Settler } from './settlers';
import { MAX_PRACTICE, SKILLS } from './skills';
import type { WildlifeSnapshot } from './wildlife';
import { MAP_SIZE, SPECIES, type WorldObject } from './world';

export const SAVE_KEY = 'prduch-game-v1';
export const SAVE_LIMIT = 4 * 1024 * 1024;

export interface GameSave {
  version: 1;
  seed: number;
  options: GameOptions;
  campaignStep?: number;
  missionComplete?: boolean;
  elapsed: number;
  simulationTime: number;
  lastArrivalYear?: number;
  islandNumber?: number;
  disasters?: DisasterSnapshot;
  secretModes?: { hostileAnimals: boolean; autoHunt: boolean };
  people: Settler[];
  objects: WorldObject[];
  drops: DeathSite[];
  blocked: string[];
  settlement: ReturnType<Settlement['snapshot']>;
  wildlife: WildlifeSnapshot;
}

type Data = Record<string, unknown>;
const record = (value: unknown): value is Data =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const number = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const natural = (value: unknown) => number(value) && Number.isSafeInteger(value) && value >= 0;
const quantity = (value: unknown) => number(value) && natural(value) && value <= 10000;
const text = (value: unknown) => typeof value === 'string';
const id = (value: unknown) => typeof value === 'string' && /^[a-zA-Z0-9_,.-]+$/.test(value);
const member = (value: unknown, values: readonly string[]) =>
  typeof value === 'string' && values.includes(value);
const list = (value: unknown, check: (item: unknown) => boolean): value is unknown[] =>
  Array.isArray(value) && value.every(check);
const cell = (value: unknown) => record(value) && number(value.x) && number(value.y);
const terrainChange = (value: unknown) =>
  record(value) &&
  number(value.x) &&
  natural(value.x) &&
  value.x < MAP_SIZE &&
  number(value.y) &&
  natural(value.y) &&
  value.y < MAP_SIZE &&
  member(value.terrain, ['grass', 'shallows']);
const optional = (value: unknown, check: (item: unknown) => boolean) =>
  value === undefined || check(value);
const pairs = (value: unknown, check: (item: unknown) => boolean) =>
  list(value, (pair) => Array.isArray(pair) && pair.length === 2 && id(pair[0]) && check(pair[1]));
const items = (value: unknown) =>
  record(value) &&
  Object.entries(value).every(([kind, qty]) => member(kind, ITEM_IDS) && quantity(qty));
const inventory = (value: unknown) =>
  list(value, (item) => record(item) && member(item.kind, ITEM_IDS) && quantity(item.quantity));
const species = Object.keys(SPECIES);
const person = (value: unknown) =>
  record(value) &&
  cell(value) &&
  id(value.id) &&
  text(value.name) &&
  text(value.description) &&
  member(value.appearance, APPEARANCES) &&
  number(value.color) &&
  number(value.health) &&
  number(value.size) &&
  cell(value.spawn) &&
  list(value.path, cell) &&
  inventory(value.inventory) &&
  optional(
    value.skills,
    (skills) =>
      record(skills) &&
      Object.entries(skills).every(
        ([skill, seconds]) =>
          member(skill, SKILLS) && number(seconds) && seconds >= 0 && seconds <= MAX_PRACTICE,
      ),
  ) &&
  optional(value.warrior, (v) => v === true) &&
  optional(value.study, (skill) => member(skill, SKILLS)) &&
  optional(value.equipment, inventory);
const object = (value: unknown) =>
  record(value) &&
  cell(value) &&
  id(value.id) &&
  member(value.kind, species) &&
  member(value.category, [
    'trees',
    'berries',
    'rocks',
    'minerals',
    'animals',
    'predators',
    'landmarks',
  ]) &&
  optional(value.tamedBy, id) &&
  natural(value.variant);
const animal = (value: unknown) =>
  record(value) &&
  id(value.id) &&
  member(value.kind, species) &&
  number(value.health) &&
  number(value.age) &&
  optional(value.variant, natural);
const building = (value: unknown) =>
  record(value) &&
  cell(value) &&
  id(value.id) &&
  member(value.kind, Object.keys(BUILDING_NAMES)) &&
  number(value.progress) &&
  items(value.materials) &&
  optional(
    value.upgraded,
    (upgraded) =>
      upgraded === true &&
      value.progress === 1 &&
      typeof value.kind === 'string' &&
      isUpgradeable(value.kind),
  ) &&
  optional(
    value.upgrade,
    (upgrade) =>
      value.progress === 1 &&
      !value.upgraded &&
      typeof value.kind === 'string' &&
      isUpgradeable(value.kind) &&
      record(upgrade) &&
      number(upgrade.progress) &&
      upgrade.progress >= 0 &&
      upgrade.progress < 1 &&
      items(upgrade.materials),
  ) &&
  optional(
    value.ship,
    (ship) =>
      value.kind === 'harbor' &&
      value.progress === 1 &&
      record(ship) &&
      number(ship.progress) &&
      ship.progress >= 0 &&
      ship.progress <= 1 &&
      items(ship.materials),
  ) &&
  (record(value.ship) && value.ship.progress === 1
    ? items(value.shipCargo)
    : value.shipCargo === undefined) &&
  optional(value.animals, (value) => list(value, animal)) &&
  optional(value.corral, (value) => list(value, cell)) &&
  optional(value.production, (value) =>
    list(
      value,
      (order) =>
        record(order) && member(order.item, Object.keys(RECIPES)) && number(order.remaining),
    ),
  ) &&
  optional(
    value.donkeyTraining,
    (value) => record(value) && id(value.animalId) && number(value.remaining),
  );

function wildlife(value: unknown) {
  return (
    record(value) &&
    natural(value.birthSerial) &&
    natural(value.randomState) &&
    number(value.time) &&
    pairs(value.arrivals, number) &&
    list(
      value.agents,
      (agent) =>
        record(agent) &&
        id(agent.id) &&
        !('object' in agent) &&
        !('random' in agent) &&
        natural(agent.randomState) &&
        list(agent.path, cell) &&
        text(agent.state) &&
        [
          'cooldown',
          'think',
          'eating',
          'sleeping',
          'grazing',
          'drinking',
          'breedingCooldown',
          'hearts',
          'hunger',
          'thirst',
          'fear',
          'fatigue',
          'starving',
        ].every((key) => number(agent[key])) &&
        (agent.pregnancy === null || number(agent.pregnancy)),
    )
  );
}

function settlement(value: unknown) {
  return (
    record(value) &&
    optional(value.departure, id) &&
    optional(
      value.reserveTargets,
      (targets) =>
        record(targets) &&
        Object.entries(targets).every(
          ([kind, target]) =>
            isResource(kind) && number(target) && natural(target) && target <= MAX_RESERVE_TARGET,
        ),
    ) &&
    list(value.buildings, building) &&
    list(
      value.storages,
      (store) =>
        record(store) &&
        cell(store) &&
        id(store.id) &&
        natural(store.capacity) &&
        optional(store.pantry, (flag) => flag === true) &&
        items(store.items),
    ) &&
    pairs(
      value.jobs,
      (job) =>
        record(job) &&
        id(job.target) &&
        number(job.progress) &&
        member(job.kind, [
          'train',
          'extract',
          'resource',
          'terrain',
          'hunt',
          'build',
          'supply',
          'deposit',
          'shelter',
          'loot',
          'withdraw',
          'tool',
          'equip',
        ]),
    ) &&
    list(value.released, object) &&
    number(value.clock) &&
    natural(value.buildingSerial) &&
    natural(value.carrierSerial) &&
    pairs(value.nextScan, number) &&
    pairs(value.resourceTargets, id) &&
    pairs(value.harvestPiles, natural) &&
    pairs(value.groundTargets, natural) &&
    pairs(value.buildingTargets, id) &&
    optional(value.terrainTargets, (targets) => pairs(targets, terrainChange)) &&
    optional(value.terrainEdits, (edits) => list(edits, terrainChange)) &&
    pairs(value.corrals, wildlife) &&
    list(
      value.escorts,
      (escort) =>
        record(escort) &&
        id(escort.personId) &&
        id(escort.animalId) &&
        id(escort.stableId) &&
        person(escort.follower),
    )
  );
}

/** Imported text is untrusted. Some game labels are interpolated into HTML and selectors. */
function safeData(value: unknown, depth = 0): boolean {
  if (depth > 20) return false;
  if (typeof value === 'string') return !/[<>&"'`\\]/.test(value);
  if (Array.isArray(value)) return value.every((item) => safeData(item, depth + 1));
  if (record(value))
    return Object.entries(value).every(
      ([key, item]) =>
        !['__proto__', 'constructor', 'prototype'].includes(key) &&
        (key !== 'size' || (number(item) && item > 0 && item <= 100)) &&
        safeData(key) &&
        safeData(item, depth + 1),
    );
  return value === null || typeof value === 'boolean' || number(value);
}

export function parseSave(source: string): GameSave {
  if (source.length > SAVE_LIMIT) throw new Error('Soubor hry je příliš velký.');
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    throw new Error('Soubor neobsahuje uloženou hru.');
  }
  if (!record(value) || value.version !== 1)
    throw new Error('Tato verze uložené hry není podporovaná.');
  if (
    !safeData(value) ||
    !natural(value.seed) ||
    !number(value.seed) ||
    value.seed < 1 ||
    value.seed > 999999 ||
    !record(value.options) ||
    typeof value.options.predators !== 'boolean' ||
    !optional(value.options.campaign, (option) => option === true) ||
    (value.options.mission !== undefined &&
      (!value.options.campaign ||
        !missionId(value.options.mission) ||
        !validCrew(
          value.options.crew,
          missionId(value.options.mission)!,
          SETTLER_PROFILES.length,
        ))) ||
    !optional(value.missionComplete, (v) => typeof v === 'boolean') ||
    !optional(value.options.highlands, (option) => option === true) ||
    !optional(
      value.secretModes,
      (modes) =>
        record(modes) &&
        typeof modes.hostileAnimals === 'boolean' &&
        typeof modes.autoHunt === 'boolean',
    ) ||
    !optional(value.islandNumber, (index) => number(index) && natural(index) && index >= 1) ||
    !optional(
      value.disasters,
      (state) =>
        record(state) &&
        number(state.nextAt) &&
        state.nextAt >= 0 &&
        number(state.randomState) &&
        natural(state.randomState) &&
        state.randomState <= 0xffffffff &&
        optional(
          state.last,
          (report) =>
            record(report) &&
            member(report.kind, Object.keys(DISASTER_NAMES)) &&
            number(report.time) &&
            report.time >= 0 &&
            report.time <= Number(state.nextAt) &&
            natural(report.items) &&
            natural(report.buildings) &&
            optional(report.abducted, text),
        ),
    ) ||
    !optional(
      value.campaignStep,
      (step) => number(step) && natural(step) && step <= FINAL_CAMPAIGN_STEP,
    ) ||
    !optional(
      value.options.lives,
      (lives) => number(lives) && Number.isInteger(lives) && lives >= 1 && lives <= 5,
    ) ||
    !number(value.elapsed) ||
    !optional(
      value.lastArrivalYear,
      (year) =>
        natural(year) &&
        number(year) &&
        number(value.elapsed) &&
        year <= Math.floor(value.elapsed / SECONDS_PER_YEAR),
    ) ||
    !number(value.simulationTime) ||
    !list(value.people, person) ||
    !list(value.objects, object) ||
    !value.objects.some((entry) => record(entry) && entry.kind === 'wreck') ||
    !list(
      value.drops,
      (drop) => record(drop) && cell(drop) && id(drop.ownerId) && inventory(drop.items),
    ) ||
    !list(value.blocked, id) ||
    !settlement(value.settlement) ||
    !wildlife(value.wildlife)
  ) {
    throw new Error('Uložená hra je poškozená.');
  }
  return value as unknown as GameSave;
}

export function readLocalSave() {
  try {
    const source = localStorage.getItem(SAVE_KEY);
    return source ? parseSave(source) : undefined;
  } catch {
    return undefined;
  }
}

export const launch = { save: undefined as GameSave | undefined };
