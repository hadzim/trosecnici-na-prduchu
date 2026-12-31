import type { Species } from './world';

export type HerbivoreKind =
  'camel' | 'fennec' | 'vulture' | 'sheep' | 'boar' | 'deer' | 'hare' | 'horse' | 'donkey';
export type PredatorKind = import('./world').PredatorKind;
export type AnimalKind = HerbivoreKind | PredatorKind;

/** Immutable traits shared by every animal of one species. */
export interface AnimalTraits {
  /** Doba březosti v sekundách. */
  gestation: number;
  /** Doba, po kterou je mládě malé a nemůže se pářit. */
  juvenile: number;
  /** Doba od páření do možnosti další březosti. */
  breedRecovery: number;
  /** Maximální rychlost v políčkách za sekundu (sprint). */
  speed: number;
  /** Klidná chůze v políčkách za sekundu. */
  walkSpeed: number;
  /** Plachost 0–100; čím vyšší, tím dřív a rychleji zvíře prchá. */
  shyness: number;
  /** Vytrvalost; po jejím vyčerpání už zvíře jen chodí. */
  endurance: number;
  /** Síla rozhoduje o tom, kdo může koho ulovit a jaké zranění hrozí. */
  strength: number;
  /** Maximální zdraví. */
  maxHealth: number;
  /** Přírůstek hladu za sekundu (0 = plný, 100 = hladoví). */
  hungerRate: number;
  /** Přírůstek žízně za sekundu (0 = napitý, 100 = žíznivý). */
  thirstRate: number;
  /** Vzdálenost v políčkách, na kterou zvíře postřehne šelmu. */
  sight: number;
  /** Kolik dospělých jedinců druh udrží, než se přestane množit. */
  capacity: number;
}

const tropical = {
  gestation: 90,
  juvenile: 150,
  breedRecovery: 260,
  speed: 2.4,
  walkSpeed: 0.68,
  shyness: 40,
  endurance: 120,
  strength: 22,
  maxHealth: 54,
  hungerRate: 0.24,
  thirstRate: 0.15,
  sight: 8,
  capacity: 10,
};
const guardian = {
  ...tropical,
  hungerRate: 0,
  thirstRate: 0,
  capacity: 0,
  shyness: 0,
  maxHealth: 30,
};
export const ANIMAL_TRAITS: Record<AnimalKind, AnimalTraits> = {
  camel: { ...tropical, speed: 2.8, strength: 42, maxHealth: 88, thirstRate: 0.06 },
  fennec: { ...tropical, speed: 3.1, shyness: 80, maxHealth: 28, strength: 10 },
  vulture: { ...tropical, speed: 1.8, walkSpeed: 0.46, maxHealth: 38 },
  snake: { ...tropical, shyness: 0, strength: 38, maxHealth: 30 },
  bandit: { ...guardian, maxHealth: 60, speed: 2.6 },
  wizard: { ...guardian, maxHealth: 240, speed: 1.6 },
  polarBear: { ...guardian, maxHealth: 180, speed: 2.7 },
  cobra: guardian,
  queen: { ...guardian, maxHealth: 100 },
  horse: {
    gestation: 100,
    juvenile: 160,
    breedRecovery: 300,
    speed: 3.2,
    walkSpeed: 0.8,
    shyness: 70,
    endurance: 170,
    strength: 40,
    maxHealth: 90,
    hungerRate: 0.4,
    thirstRate: 0.5,
    sight: 9,
    capacity: 12,
  },
  donkey: {
    gestation: 100,
    juvenile: 160,
    breedRecovery: 300,
    speed: 2,
    walkSpeed: 0.58,
    shyness: 50,
    endurance: 150,
    strength: 30,
    maxHealth: 75,
    hungerRate: 0.32,
    thirstRate: 0.4,
    sight: 8,
    capacity: 12,
  },
  hare: {
    gestation: 35,
    juvenile: 60,
    breedRecovery: 120,
    speed: 3,
    walkSpeed: 1,
    shyness: 90,
    endurance: 55,
    strength: 5,
    maxHealth: 24,
    hungerRate: 0.55,
    thirstRate: 0.7,
    sight: 9,
    capacity: 36,
  },
  sheep: {
    gestation: 60,
    juvenile: 120,
    breedRecovery: 240,
    speed: 1.4,
    walkSpeed: 0.42,
    shyness: 65,
    endurance: 80,
    strength: 12,
    maxHealth: 40,
    hungerRate: 0.4,
    thirstRate: 0.5,
    sight: 7,
    capacity: 20,
  },
  boar: {
    gestation: 70,
    juvenile: 140,
    breedRecovery: 240,
    speed: 1.7,
    walkSpeed: 0.55,
    shyness: 45,
    endurance: 110,
    strength: 32,
    maxHealth: 70,
    hungerRate: 0.38,
    thirstRate: 0.45,
    sight: 6,
    capacity: 16,
  },
  deer: {
    gestation: 70,
    juvenile: 130,
    breedRecovery: 220,
    speed: 2.3,
    walkSpeed: 0.7,
    shyness: 80,
    endurance: 130,
    strength: 20,
    maxHealth: 60,
    hungerRate: 0.38,
    thirstRate: 0.45,
    sight: 8,
    capacity: 16,
  },
  wolf: {
    gestation: 90,
    juvenile: 150,
    breedRecovery: 260,
    speed: 2.8,
    walkSpeed: 0.7,
    shyness: 0,
    endurance: 150,
    strength: 50,
    maxHealth: 80,
    hungerRate: 0.3,
    thirstRate: 0.12,
    sight: 11,
    capacity: 8,
  },
  jaguar: {
    gestation: 100,
    juvenile: 160,
    breedRecovery: 300,
    speed: 2.9,
    walkSpeed: 0.72,
    shyness: 0,
    endurance: 150,
    strength: 60,
    maxHealth: 85,
    hungerRate: 0.28,
    thirstRate: 0.12,
    sight: 10,
    capacity: 5,
  },
  tiger: {
    gestation: 110,
    juvenile: 170,
    breedRecovery: 320,
    speed: 3,
    walkSpeed: 0.75,
    shyness: 0,
    endurance: 170,
    strength: 75,
    maxHealth: 95,
    hungerRate: 0.28,
    thirstRate: 0.1,
    sight: 12,
    capacity: 5,
  },
  bear: {
    gestation: 120,
    juvenile: 180,
    breedRecovery: 360,
    speed: 1.8,
    walkSpeed: 0.6,
    shyness: 0,
    endurance: 210,
    strength: 100,
    maxHealth: 130,
    hungerRate: 0.24,
    thirstRate: 0.1,
    sight: 10,
    capacity: 4,
  },
};

export const HERBIVORE_KINDS: HerbivoreKind[] = [
  'sheep',
  'boar',
  'deer',
  'hare',
  'horse',
  'donkey',
];
export const canTame = (kind: Species) => kind === 'sheep' || kind === 'horse' || kind === 'donkey';
export const PREDATOR_KINDS: PredatorKind[] = ['wolf', 'bear', 'tiger', 'jaguar'];
export const ISLAND_KINDS: AnimalKind[] = [...HERBIVORE_KINDS, ...PREDATOR_KINDS];
export const ANIMAL_KINDS: AnimalKind[] = [
  ...ISLAND_KINDS,
  'camel',
  'fennec',
  'vulture',
  'snake',
  'cobra',
  'queen',
  'wizard',
  'polarBear',
  'bandit',
];

export function isAnimalKind(kind: Species): kind is AnimalKind {
  return (ANIMAL_KINDS as string[]).includes(kind);
}

export const iceGuard = (kind: Species) =>
  kind === 'wizard' || kind === 'bandit' || kind === 'polarBear';
export const enchanted = (kind: Species) => kind === 'wizard' || kind === 'polarBear';
export function isPredatorKind(kind: Species): kind is PredatorKind {
  return (
    iceGuard(kind) ||
    kind === 'snake' ||
    kind === 'cobra' ||
    kind === 'queen' ||
    (PREDATOR_KINDS as string[]).includes(kind)
  );
}

export function animalTraits(kind: Species): AnimalTraits {
  return ANIMAL_TRAITS[kind as AnimalKind];
}

/** Druhově specifická hranice dospělosti; rostliny a stavby používají výchozí věk. */
export function juvenileAge(kind: Species): number {
  return isAnimalKind(kind) ? ANIMAL_TRAITS[kind].juvenile : 120;
}
