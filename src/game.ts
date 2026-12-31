import Phaser from 'phaser';
import {
  advanceAnimalVisual,
  ANIMAL_GROUND_OFFSET,
  animalTexture,
  carrierCargoOffset,
  carrierTexture,
  type AnimalVisual,
} from './animal-art';
import { animalTraits as rawAnimalTraits, iceGuard } from './animal-rules';
import { createArt, createPersonTextures, drawFoundation, drawTower, poly } from './art';
import { bodySize } from './body-size';
import { BuildingLabel } from './building-label';
import { shapeIsland, immigrants } from './mission-world';
import { prepareCrew, equipArchers, mineProducts } from './missions';
import { Campaign, FINAL_CAMPAIGN_STEP } from './campaign';
import { ContextCommands, type CursorCommandHint } from './context-commands';
import { buildingName, constructionWork, ITEMS } from './definitions';
import { corralFenceEdges, wateringCells } from './corral-layout';
import { drawFactory, factoryArtHeight } from './factory-art';
import type { GameOptions } from './game-options';
import type { GameSave } from './game-save';
import { drawHouse, houseArtHeight } from './house-art';
import { drawHarbor, harborArtHeight } from './harbor-art';
import {
  calendarLifeCycle,
  formatDuration,
  GameCalendar,
  animalJuvenileAge as juvenileAge,
} from './game-time';
import { createItemArt, isToolItem, ITEM_KINDS } from './item-art';
import type { DisasterReport } from './island-disasters';
import { mineralRemaining } from './minerals';
import { drawPantry, pantryArtHeight } from './pantry-art';
import { drawMarket, marketArtHeight } from './market-art';
import {
  advancePersonVisual,
  humanTexture,
  personHandOffsets,
  personPieces,
  type PersonVisual,
} from './person-art';
import { isFactory } from './production';
import { FOOTPRINTS, Settlement, stableBase, type Building } from './settlement';
import type { WorkAction } from './settlers';
import {
  actorMaxHealth,
  createSettlers,
  findPath,
  isCarrier,
  respawnSettler,
  type DeathSite,
  type Settler,
} from './settlers';
import { ShallowWaterEffect } from './shallow-water';
import { practicedDays, SKILLS } from './skills';
import { GameSimulation } from './simulation';
import { drawStableShelter } from './stable-art';
import { inTowerZone, TOWER_RADIUS, towerPerimeter, towerZones } from './tower-defense';
import { prepareLanding, type VoyageLanding } from './voyage';
import { drawWarehouse, warehouseArtHeight } from './warehouse-art';
import { isJuvenile, isProtected, WildlifeSimulation } from './wildlife';
import {
  BERRY_MAX,
  generateWorld,
  objectName,
  randomFrom,
  TILE_H,
  TILE_W,
  toTile,
  toWorld,
  type Category,
  type World,
  type WorldObject,
} from './world';
export type { CursorCommandHint } from './context-commands';
const animalTraits = (kind: Parameters<typeof rawAnimalTraits>[0]) =>
  calendarLifeCycle(rawAnimalTraits(kind));

/** Dynamický stav jednoho vybraného zvířete, předávaný do bočního panelu. */
export interface AnimalStatus {
  age: string;
  state: string;
  sleep: string;
  pregnancy: string;
  health: number;
  maxHealth: number;
  hunger: number;
  thirst: number;
  fear: number;
  fatigue: number;
  endurance: number;
  strength: number;
}

export interface MapHooks {
  ready: (world: World) => void;
  select: (object: WorldObject | null) => void;
  zoom: (percent: number) => void;
  hover: (name: string | null, x?: number, y?: number, command?: CursorCommandHint) => void;
  position: (x: number, y: number) => void;
  people: (people: Settler[], selected: string | null) => void;
  personSelected: () => void;
  message: (message: string) => void;
  disaster: (report: DisasterReport) => void;
  population: () => void;
  activity: (status: AnimalStatus | null) => void;
  site: (x: number, y: number) => void;
  settlement: (settlement: Settlement) => void;
  building: (building: Building) => void;
  drop: (index: number) => void;
  placement?: (kind: Building['kind'] | null) => void;
}

export class IslandScene extends Phaser.Scene {
  islandNumber = 1;
  get lastDisaster() {
    return this.simulation.disasters?.last;
  }
  private contextCommands = (() => {
    const owner = this;
    return new ContextCommands({
      get selectedPerson() {
        return owner.selectedPerson;
      },
      get settlement() {
        return owner.settlement;
      },
      get deathSites() {
        return owner.deathSites;
      },
      get world() {
        return owner.world;
      },
      get blocked() {
        return owner.blocked;
      },
      screenToTile: (x, y) => {
        const p = this.cameras.main.getWorldPoint(x, y);
        return toTile(p.x, p.y);
      },
      pickDrop: (x, y) => this.pickDrop(x, y),
      pickObject: (x, y) => this.pickObject(x, y),
      pickBuilding: (x, y) => this.pickBuilding(x, y),
    });
  })();
  world!: World;
  people: Settler[] = [];
  deathSites: DeathSite[] = [];
  settlement!: Settlement;
  private buildingArt = new Map<string, Phaser.GameObjects.Graphics>();
  private buildingLabels = new Map<string, BuildingLabel>();
  private groundItems = new Map<string, Phaser.GameObjects.Image>();
  private heldItems = new Map<string, Phaser.GameObjects.Image[]>();
  private groundSignature = '';
  private towerCoverageArt!: Phaser.GameObjects.Graphics;
  private towerBoundaryArt!: Phaser.GameObjects.Graphics;
  private towerBoundaryKey = '';
  private inspectedTower: string | null = null;
  private coverageKey = '';
  private coverageRenderKey = '';
  private commandPointer: { x: number; y: number } | null = null;
  private nextCursorUpdate = 0;
  private placementPreview!: Phaser.GameObjects.Graphics;
  placementKind: Building['kind'] | null = null;
  private placementPointer: { x: number; y: number } | null = null;
  private settlementFrame = -1;
  selectedPerson: Settler | null = null;
  private carrierVisuals = new Map<string, AnimalVisual>();
  private personVisuals = new Map<string, PersonVisual>();
  private peopleSprites = new Map<string, Phaser.GameObjects.Image>();
  private wading = new ShallowWaterEffect();
  private nameLabels = new Map<string, Phaser.GameObjects.Text>();
  private peopleSignature = '';
  private hooks: MapHooks;
  private initialSeed: number;
  private terrain!: Phaser.GameObjects.Graphics;
  private terrainImages: Phaser.GameObjects.RenderTexture[] = [];
  private renderedTerrainRevision = 0;
  private grid!: Phaser.GameObjects.Graphics;
  private selection!: Phaser.GameObjects.Graphics;
  private water!: Phaser.GameObjects.Graphics;
  private sprites = new Map<string, Phaser.GameObjects.Image>();
  wildlife!: WildlifeSimulation;
  private heartBubbles = new Map<string, Phaser.GameObjects.Container>();
  private sleepBubbles = new Map<string, Phaser.GameObjects.Container>();
  private animalVisuals = new Map<string, AnimalVisual>();
  private stableGround = new Map<string, Phaser.GameObjects.Graphics>();
  private stableFences = new Map<string, Phaser.GameObjects.Graphics[]>();
  private stableSignatures = new Map<string, string>();
  private stableBubbles = new Map<string, Phaser.GameObjects.Text>();
  private stableVisuals = new Map<string, AnimalVisual>();
  private stableAnimals = new Map<string, Phaser.GameObjects.Image>();
  private lastWarning = -10000;
  private fpsWindowStart: number | null = null;
  private fpsFrames = 0;
  private healthBars!: Phaser.GameObjects.Graphics;
  private blocked = new Set<string>();
  private waves: { x: number; y: number; length: number; phase: number }[] = [];
  private hidden = new Set<Category>();
  private selected: WorldObject | null = null;
  private selectedTile = '';
  private fitZoom = 1;
  private bounds = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  private pointers = new Map<number, { x: number; y: number }>();
  private pointerStart = { x: 0, y: 0 };
  private dragged = false;
  private hadPinch = false;
  private pinchDistance = 0;
  private pinchZoom = 1;
  private motionPaused = false;
  private gamePaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private gameSpeed = 1;
  private simulationTime = 0;
  calendar = new GameCalendar();
  private simulation!: GameSimulation;
  private lastWaterFrame = -1;
  private lastMinimapFrame = -1;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<string, Phaser.Input.Keyboard.Key>;
  private minimap = document.querySelector<HTMLCanvasElement>('#minimap')!;
  private minimapBase = document.createElement('canvas');

  constructor(
    seed: number,
    hooks: MapHooks,
    private options: GameOptions,
    private initialSave?: GameSave,
  ) {
    super('island');
    this.initialSeed = seed;
    this.hooks = hooks;
  }

  create() {
    createArt(this, this.options.mission);
    createItemArt(this);
    this.cameras.main.setBackgroundColor('#398c96');
    this.water = this.add.graphics().setDepth(-10001);
    this.terrain = this.add.graphics().setDepth(-10000);
    this.grid = this.add.graphics().setDepth(-9999).setVisible(false);
    this.selection = this.add.graphics().setDepth(10000);
    this.healthBars = this.add.graphics().setDepth(9997);
    this.placementPreview = this.add.graphics().setDepth(9994);
    this.towerCoverageArt = this.add.graphics().setDepth(-9998);
    this.towerBoundaryArt = this.add.graphics().setDepth(-9996);
    this.setupInput();
    this.loadIsland(this.initialSeed, this.initialSave);
    this.initialSave = undefined;
    this.scale.on('resize', () => this.fit());
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = this.input.keyboard!.addKeys('W,A,S,D,PLUS,MINUS,HOME') as Record<
      string,
      Phaser.Input.Keyboard.Key
    >;
    this.input.keyboard!.on('keydown-HOME', () => {
      if (!document.querySelector('dialog[open]')) this.fit();
    });
    this.input.keyboard!.on('keydown-PLUS', () => {
      if (!document.querySelector('dialog[open]')) this.zoomBy(1.2);
    });
    this.input.keyboard!.on('keydown-MINUS', () => {
      if (!document.querySelector('dialog[open]')) this.zoomBy(1 / 1.2);
    });
    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => {
      if (event.key === '=' && !document.querySelector('dialog[open]')) this.zoomBy(1.2);
    });
    this.minimap.addEventListener('pointerdown', (event) => {
      const rect = this.minimap.getBoundingClientRect();
      this.panFromMinimap(
        ((event.clientX - rect.left) / rect.width) * this.minimap.width,
        ((event.clientY - rect.top) / rect.height) * this.minimap.height,
      );
    });
    this.minimap.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.fit();
      }
    });
  }

  snapshot(): GameSave {
    return {
      version: 1,
      seed: this.world.seed,
      options: this.options,
      campaignStep: this.settlement.campaign?.step,
      missionComplete: this.settlement.campaign?.complete,
      elapsed: this.calendar.elapsed,
      simulationTime: this.simulationTime,
      lastArrivalYear: this.simulation.lastArrivalYear,
      islandNumber: this.islandNumber,
      disasters: this.simulation.disasters?.snapshot(),
      secretModes: this.secretModes,
      people: this.people,
      objects: this.world.objects,
      drops: this.deathSites,
      blocked: [...this.blocked],
      settlement: this.settlement.snapshot(),
      wildlife: this.wildlife.snapshot(),
    };
  }

  sailToIsland(id: string, seed: number) {
    const harbor = this.settlement.buildings.find((b) => b.id === id);
    if (
      !harbor?.shipCargo ||
      seed === this.world.seed ||
      (!this.settlement.canDepart(harbor) && this.settlement.departureHarbor !== id)
    )
      return false;
    const landing = prepareLanding(seed, this.people);
    if (!landing) return false;
    this.loadIsland(seed, undefined, {
      ...landing,
      islandNumber: this.islandNumber + 1,
      elapsed: this.calendar.elapsed,
      lastArrivalYear: this.simulation.lastArrivalYear,
      campaignStep: this.settlement.campaign?.step,
      cargo: { ...harbor.shipCargo },
      reserveTargets: { ...this.settlement.reserveTargets },
    });
    return true;
  }

  loadIsland(
    seed: number,
    saved?: GameSave,
    landing?: VoyageLanding,
    highlands = !!this.options.highlands,
  ) {
    const modes = saved?.secretModes ?? (landing ? this.secretModes : undefined);
    const date = document.querySelector('#game-date');
    this.islandNumber = landing?.islandNumber ?? saved?.islandNumber ?? 1;
    this.calendar.reset();
    this.simulationTime = saved?.simulationTime ?? 0;
    const formattedDate = this.calendar.advance(landing?.elapsed ?? saved?.elapsed ?? 0);
    if (date) date.textContent = formattedDate;
    this.startPlacement(null);
    for (const bubble of this.heartBubbles.values()) bubble.destroy();
    this.heartBubbles.clear();
    for (const bubble of this.sleepBubbles.values()) bubble.destroy();
    this.sleepBubbles.clear();
    this.animalVisuals.clear();
    this.stableVisuals.clear();
    for (const text of this.stableBubbles.values()) text.destroy();
    this.stableBubbles.clear();
    for (const g of this.stableGround.values()) g.destroy();
    this.stableGround.clear();
    for (const list of this.stableFences.values()) for (const g of list) g.destroy();
    this.stableFences.clear();
    this.stableSignatures.clear();
    for (const sprite of this.stableAnimals.values()) sprite.destroy();
    this.stableAnimals.clear();
    for (const image of this.groundItems.values()) image.destroy();
    this.groundItems.clear();
    for (const images of this.heldItems.values()) for (const image of images) image.destroy();
    this.heldItems.clear();
    this.groundSignature = '';
    for (const art of this.buildingArt.values()) art.destroy();
    for (const label of this.buildingLabels.values()) label.destroy();
    this.buildingArt.clear();
    this.buildingLabels.clear();
    this.deathSites = [];
    for (const sprite of this.peopleSprites.values()) sprite.destroy();
    for (const label of this.nameLabels.values()) label.destroy();
    this.peopleSprites.clear();
    this.nameLabels.clear();
    this.carrierVisuals.clear();
    this.personVisuals.clear();
    this.selectedPerson = null;
    for (const sprite of this.sprites.values()) sprite.destroy();
    this.sprites.clear();
    this.blocked.clear();
    this.waves = [];
    this.selected = null;
    this.selection.clear();
    this.hooks.hover(null);
    this.world = landing?.world ?? generateWorld(seed, saved ? !!saved.disasters : highlands);
    if (this.options.mission) shapeIsland(this.world, this.options.mission);
    for (const tile of this.world.tiles)
      if (tile.elevation === 3) this.blocked.add(`${tile.x},${tile.y}`);
    if (saved) {
      this.world.objects = saved.objects;
      this.deathSites = saved.drops;
    }
    if (!this.options.predators) {
      this.world.objects = this.world.objects.filter((object) => object.category !== 'predators');
    }
    for (const object of this.world.objects) {
      const pos = toWorld(object.x, object.y);
      const art = this.objectTexture(object);
      const sprite = this.add
        .image(pos.x, pos.y + 21, art.key, art.frame)
        .setOrigin(0.5, 1)
        .setDepth(pos.y);
      if (object.category === 'trees') sprite.setDepth(pos.y + 0.5);
      sprite.setVisible(!this.hidden.has(object.category));
      this.sprites.set(object.id, sprite);
      if (object.category !== 'animals' && object.category !== 'predators')
        this.blocked.add(`${object.x},${object.y}`);
    }
    if (saved) {
      this.people = saved.people;
      for (const position of saved.blocked) this.blocked.add(position);
    } else if (landing) this.people = landing.people;
    else {
      this.people = createSettlers(this.world, this.blocked);
      if (this.options.crew) this.people = prepareCrew(this.people, this.options.crew);
      for (const person of this.people) person.lives = this.options.lives;
    }
    this.settlement = new Settlement(
      this.world,
      this.people,
      this.blocked,
      this.deathSites,
      this.options.campaign
        ? new Campaign(
            landing?.campaignStep ?? saved?.campaignStep ?? (highlands ? FINAL_CAMPAIGN_STEP : 0),
            this.options.mission,
            saved?.missionComplete,
          )
        : undefined,
    );
    if (saved) this.settlement.restore(saved.settlement);
    else if (this.options.mission)
      equipArchers(this.people, this.settlement.storages[0].items, this.options.mission);
    this.settlement.autoHunt = modes?.autoHunt ?? false;
    if (landing) {
      const store = this.settlement.storages[0];
      store.items = landing.cargo;
      store.capacity = Math.max(
        150,
        Object.values(store.items).reduce((sum, quantity) => sum + quantity, 0),
      );
      this.settlement.reserveTargets = landing.reserveTargets;
    }
    this.drawTerrain();
    this.renderedTerrainRevision = this.settlement.terrainRevision;
    this.wildlife = new WildlifeSimulation(
      this.world,
      this.people,
      this.blocked,
      () => towerZones(this.settlement.buildings, this.people),
      { predators: this.options.predators, immigrants: immigrants(this.options.mission) },
    );
    if (saved) this.wildlife.restore(saved.wildlife);
    this.wildlife.hostileAnimals = modes?.hostileAnimals ?? false;
    this.syncWildlifeArt();
    this.simulation = new GameSimulation(
      this.world,
      this.people,
      this.settlement,
      this.wildlife,
      this.calendar,
      {
        lives: this.options.lives,
        lastArrivalYear: landing?.lastArrivalYear ?? saved?.lastArrivalYear,
        disasters: saved?.disasters,
      },
    );
    this.syncPeopleArt();
    if (saved || landing) {
      this.drawSettlement();
      this.syncStableAnimals();
      this.syncGroundItems();
    }
    this.peopleSignature = '';
    this.notifyPeople();
    this.resetWaves();
    this.drawMinimapBase();
    this.fit();
    this.hooks.ready(this.world);
    this.hooks.select(null);
    this.hooks.settlement(this.settlement);
  }

  private resetWaves() {
    this.waves = [];
    const random = randomFrom(this.world.seed ^ 0xabcd);
    for (let i = 0; i < 120; i++) {
      const x = (random() - 0.5) * 9000;
      const y = (random() - 0.5) * 5200;
      const tile = toTile(x, y);
      const terrain = this.world.tileAt(tile.x, tile.y)?.terrain;
      if (!terrain || terrain === 'sea' || terrain === 'shallows' || terrain === 'pond')
        this.waves.push({ x, y, length: 10 + random() * 22, phase: random() * Math.PI * 2 });
    }
    this.lastWaterFrame = -1;
  }

  private drawTerrain() {
    for (const image of this.terrainImages) image.destroy();
    this.terrainImages = [];
    this.terrain.setVisible(true);
    this.terrain.clear();
    this.grid.clear();
    const land = this.world.tiles.filter(
      (tile) => tile.terrain === 'grass' || tile.terrain === 'sand',
    );
    const positions = land.map((tile) => toWorld(tile.x, tile.y));
    this.bounds = {
      minX: Math.min(...positions.map((p) => p.x)) - 40,
      maxX: Math.max(...positions.map((p) => p.x)) + 40,
      minY: Math.min(...positions.map((p) => p.y)) - 85,
      maxY: Math.max(...positions.map((p) => p.y)) + 50,
    };
    const biome = this.options.mission;
    const sandColors =
      biome === 7
        ? [0xb3d4de, 0x9acae6, 0xa6c8dd, 0xbedde7]
        : [0xe3cd8c, 0xdec887, 0xe7d294, 0xe0ca8c];
    const grassColors =
      biome === 7
        ? [0xeef9ff, 0xf7fbff, 0xd7e9f4, 0xe3f0fa]
        : biome === 6
          ? [0x809844, 0x749044, 0x709445, 0x879a50]
          : biome === 5
            ? [0x989d85, 0xb4ac95, 0xb4b399, 0x9d9f8b]
            : biome === 4
              ? [0x589747, 0x68a74d, 0x5da14a, 0x539540]
              : [0x89b857, 0x8dbb5b, 0x93bf61, 0x84b252];
    const random = randomFrom(this.world.seed ^ 0x11223);
    for (const tile of [...this.world.tiles].sort((a, b) => a.x + a.y - b.x - b.y)) {
      const { x, y } = toWorld(tile.x, tile.y);
      if (tile.terrain === 'sea') continue;
      const points = [x, y - 20, x + 40, y, x, y + 20, x - 40, y];
      if (tile.terrain === 'shallows' || tile.terrain === 'pond') {
        poly(
          this.terrain,
          points,
          biome === 6
            ? [0x457679, 0x468274, 0x54897a, 0x447b71][tile.variant]
            : biome === 7
              ? 0x76bdce
              : tile.terrain === 'pond'
                ? 0x64aaa0
                : [0x55a7a5, 0x59aba7, 0x5caeaa, 0x57a9a7][tile.variant],
        );
        this.terrain.lineStyle(1, 0x8bc3b2, 0.15);
        this.terrain.strokePoints(
          [
            { x, y: y - 20 },
            { x: x + 40, y },
            { x, y: y + 20 },
            { x: x - 40, y },
          ],
          true,
        );
        continue;
      }
      const sand = tile.terrain === 'sand';
      // All land has the same height. Its shallow brick edge is purely visual.
      poly(
        this.terrain,
        [x - 40, y, x, y + 20, x, y + 28, x - 40, y + 8],
        biome === 7 ? 0x86b9d1 : sand ? 0xc3ac73 : 0x789354,
      );
      poly(
        this.terrain,
        [x, y + 20, x + 40, y, x + 40, y + 8, x, y + 28],
        biome === 7 ? 0x709aad : sand ? 0xb49f6b : 0x6d894f,
      );
      poly(this.terrain, points, (sand ? sandColors : grassColors)[tile.variant]);
      if (tile.elevation) {
        const height = tile.elevation;
        poly(this.terrain, points, [0, 0x829958, 0x8c9472, 0x898c79][height]);
        if (height === 3) {
          poly(this.terrain, [x - 37, y + 1, x - 5, y - 43, x + 1, y + 19], 0x9ca49a);
          poly(this.terrain, [x - 5, y - 43, x + 38, y, x + 1, y + 19], 0x687a77);
          poly(
            this.terrain,
            [x - 5, y - 43, x + 8, y - 30, x - 10, y - 27, x - 17, y - 28],
            0xd5ded4,
          );
        }
      }
      this.terrain.lineStyle(0.7, sand ? 0xf1dfae : 0xbfce91, 0.21);
      this.terrain.strokePoints(
        [
          { x, y: y - 20 },
          { x: x + 40, y },
          { x, y: y + 20 },
          { x: x - 40, y },
        ],
        true,
      );
      if (!sand && biome !== 7 && random() < 0.12) {
        const px = x + (random() - 0.5) * 34,
          py = y + (random() - 0.5) * 10;
        this.terrain.lineStyle(1.3, 0x5b8b4c, 0.6);
        this.terrain.lineBetween(px, py, px - 2, py - 5);
        this.terrain.lineBetween(px, py, px + 3, py - 4);
        if (random() < 0.4) {
          this.terrain.fillStyle(0xefe3aa);
          this.terrain.fillCircle(px + 2, py - 5, 1.8);
        }
      }
      this.grid.lineStyle(1.1, 0xf3edc0, 0.6);
      this.grid.strokePoints(
        [
          { x, y: y - 20 },
          { x: x + 40, y },
          { x, y: y + 20 },
          { x: x - 40, y },
        ],
        true,
      );
    }
    // Bake the static island once rather than replaying thousands of drawing commands each frame.
    const left = Math.floor(this.bounds.minX - 100),
      top = Math.floor(this.bounds.minY - 30);
    const width = Math.ceil(this.bounds.maxX - left + 100),
      height = Math.ceil(this.bounds.maxY - top + 60);
    // Overlap one pixel at the borders to prevent filtering seams when zoomed out.
    for (let y = 0; y < height; y += 2046)
      for (let x = 0; x < width; x += 2046) {
        const image = this.add
          .renderTexture(
            left + x - 1,
            top + y - 1,
            Math.min(2046, width - x) + 2,
            Math.min(2046, height - y) + 2,
          )
          .setOrigin(0, 0)
          .setDepth(-10000);
        image.draw(this.terrain, -left - x + 1, -top - y + 1);
        this.terrainImages.push(image);
      }
    this.terrain.setVisible(false);
  }

  private setupInput() {
    const canvas = this.game.canvas;
    const holder = document.querySelector('#game')!;
    this.input.addPointer(2);
    let rightPress: {
      id: number;
      x: number;
      y: number;
      lastX: number;
      lastY: number;
      dragged: boolean;
    } | null = null;
    const endDrag = () => {
      holder.classList.remove('dragging');
      canvas.style.cursor = this.placementKind ? 'crosshair' : '';
    };
    const pan = (dx: number, dy: number) => {
      holder.classList.add('dragging');
      canvas.style.cursor = 'grabbing';
      this.cameras.main.scrollX -= dx / this.cameras.main.zoom;
      this.cameras.main.scrollY -= dy / this.cameras.main.zoom;
      this.clampCamera();
      this.hooks.hover(null);
    };
    const cancelGesture = () => {
      rightPress = null;
      this.pointers.clear();
      this.commandPointer = null;
      this.hooks.hover(null);
      this.dragged = true;
      this.hadPinch = true;
      endDrag();
    };
    window.addEventListener('blur', cancelGesture);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) cancelGesture();
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('pointerdown', (event) => {
      this.commandPointer = null;
      if (event.button === 2) {
        if (this.pointers.size) return;
        const pos = this.pointerPosition(event);
        rightPress = { id: event.pointerId, ...pos, lastX: pos.x, lastY: pos.y, dragged: false };
        canvas.setPointerCapture(event.pointerId);
        (holder as HTMLElement).focus({ preventScroll: true });
        this.hooks.hover(null);
        return;
      }
      if (event.button !== 0 || rightPress) return;
      canvas.setPointerCapture(event.pointerId);
      (holder as HTMLElement).focus({ preventScroll: true });
      const pos = this.pointerPosition(event);
      this.pointers.set(event.pointerId, pos);
      this.placementPointer = pos;
      if (this.pointers.size === 1) {
        this.pointerStart = pos;
        this.dragged = false;
        this.hadPinch = false;
      }
      if (this.pointers.size === 2) {
        this.hadPinch = true;
        this.dragged = true;
        this.pinchDistance = this.pointerDistance();
        this.pinchZoom = this.cameras.main.zoom;
      }
      this.hooks.hover(null);
    });
    canvas.addEventListener('pointermove', (event) => {
      const pos = this.pointerPosition(event);
      this.placementPointer = pos;
      if (rightPress?.id === event.pointerId) {
        if (Math.hypot(pos.x - rightPress.x, pos.y - rightPress.y) > 5) rightPress.dragged = true;
        if (rightPress.dragged) pan(pos.x - rightPress.lastX, pos.y - rightPress.lastY);
        rightPress.lastX = pos.x;
        rightPress.lastY = pos.y;
        return;
      }
      const previous = this.pointers.get(event.pointerId);
      if (this.placementKind && !previous) {
        canvas.style.cursor = 'crosshair';
        if (this.placementKind === 'mine') {
          const point = this.cameras.main.getWorldPoint(pos.x, pos.y);
          const tile = toTile(point.x, point.y);
          const label = this.world.tileAt(tile.x, tile.y)
            ? 'Důl · ' +
              mineProducts(tile)
                .map((kind) => ITEMS[kind])
                .join(' + ')
            : null;
          this.hooks.hover(label, pos.x, pos.y);
        }
      }
      if (previous) {
        const before = [...this.pointers.values()].slice(0, 2);
        this.pointers.set(event.pointerId, pos);
        if (this.pointers.size > 1) {
          const distance = this.pointerDistance();
          const points = [...this.pointers.values()].slice(0, 2);
          const center = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
          pan(
            center.x - (before[0].x + before[1].x) / 2,
            center.y - (before[0].y + before[1].y) / 2,
          );
          // Measure from the gesture's start: hitting a zoom limit temporarily
          // must not change the final zoom of a two-finger translation.
          if (this.pinchDistance > 0)
            this.zoomBy(
              (this.pinchZoom * distance) / this.pinchDistance / this.cameras.main.zoom,
              center.x,
              center.y,
            );
        } else {
          if (Math.hypot(pos.x - this.pointerStart.x, pos.y - this.pointerStart.y) > 5)
            this.dragged = true;
        }
      } else if (event.pointerType === 'mouse' && !this.placementKind) {
        this.commandPointer = pos;
        this.refreshCursorHint();
      }
    });
    const release = (event: PointerEvent) => {
      if (rightPress?.id === event.pointerId) {
        const pos = this.pointerPosition(event),
          start = rightPress;
        rightPress = null;
        endDrag();
        if (
          event.type === 'pointerup' &&
          !start.dragged &&
          Math.hypot(pos.x - start.x, pos.y - start.y) <= 5
        ) {
          if (this.placementKind) this.startPlacement(null);
          else this.commandAt(pos.x, pos.y);
        }
        if (event.type === 'pointerup' && event.pointerType === 'mouse') {
          this.commandPointer = pos;
          this.refreshCursorHint();
        }
        return;
      }
      if (!this.pointers.has(event.pointerId)) return;
      const pos = this.pointerPosition(event);
      this.pointers.delete(event.pointerId);
      if (event.type === 'pointerup' && event.button === 0 && !this.dragged && !this.hadPinch) {
        const point = this.cameras.main.getWorldPoint(pos.x, pos.y);
        const tile = toTile(point.x, point.y);
        if (this.placementKind) {
          if (this.placeBuilding(this.placementKind, tile.x, tile.y)) this.startPlacement(null);
        } else {
          const building = this.pickBuilding(pos.x, pos.y);
          const person = this.pickPerson(pos.x, pos.y);
          const drop = this.pickDrop(pos.x, pos.y);
          // Left click only inspects; commands use the right button.
          if (person) this.selectPerson(person.id);
          else if (drop) {
            this.selectPerson(null);
            this.selectObject(null);
            this.hooks.drop(drop.index);
          } else if (building) this.inspectBuilding(building);
          else {
            const object = this.pickObject(pos.x, pos.y);
            if (object) this.selectObject(object);
            else {
              this.selectPerson(null);
              this.selectObject(null);
              this.hooks.site(tile.x, tile.y);
            }
          }
        }
      }
      if (this.pointers.size < 2) endDrag();
      if (event.type === 'pointerup' && event.pointerType === 'mouse') {
        this.commandPointer = pos;
        this.refreshCursorHint();
      }
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('lostpointercapture', release);
    canvas.addEventListener('pointerleave', () => {
      this.commandPointer = null;
      this.hooks.hover(null);
      this.placementPointer = null;
      this.placementPreview.clear();
    });
    canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        const pos = this.pointerPosition(event);
        this.zoomBy(Math.exp(-event.deltaY * 0.0012), pos.x, pos.y);
        this.hooks.hover(null);
      },
      { passive: false },
    );
  }

  private pointerPosition(event: MouseEvent) {
    const rect = this.game.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * this.scale.width) / rect.width,
      y: ((event.clientY - rect.top) * this.scale.height) / rect.height,
    };
  }
  private pickBuilding(x: number, y: number) {
    const point = this.cameras.main.getWorldPoint(x, y);
    return [...this.settlement.buildings]
      .sort((a, b) => b.x + b.y + 2 * FOOTPRINTS[b.kind] - a.x - a.y - 2 * FOOTPRINTS[a.kind])
      .find((b) => {
        if (b.kind === 'stable') {
          const tile = toTile(point.x, point.y),
            cells = [...stableBase(b.x, b.y), ...(b.corral ?? [])];
          if (cells.some((c) => c.x === tile.x && c.y === tile.y)) return true;
          const center = toWorld(b.x + 1.5, b.y + 1);
          return (
            Math.abs(center.x - point.x) < 115 &&
            point.y > center.y - 184 &&
            point.y < center.y + 35
          );
        }
        const size = FOOTPRINTS[b.kind],
          p = toWorld(b.x + (size - 1) / 2, b.y + (size - 1) / 2);
        if (b.progress <= 0) {
          const tile = toTile(point.x, point.y);
          return (
            (tile.x >= b.x && tile.x < b.x + size && tile.y >= b.y && tile.y < b.y + size) ||
            !!this.buildingLabels.get(b.id)?.getBounds().contains(point.x, point.y)
          );
        }
        return (
          Math.abs(p.x - point.x) < (b.kind === 'tower' ? 80 : 44 * size) &&
          point.y >
            p.y -
              (b.kind === 'warehouse'
                ? warehouseArtHeight(b.progress)
                : b.kind === 'pantry'
                  ? pantryArtHeight(b.progress)
                  : b.kind === 'harbor'
                    ? harborArtHeight(b)
                    : b.kind === 'market'
                      ? marketArtHeight(b.progress)
                      : isFactory(b.kind) ||
                          b.kind === 'school' ||
                          b.kind === 'mine' ||
                          b.kind === 'herbalist'
                        ? factoryArtHeight(
                            b.kind === 'school' && b.upgraded ? 'academy' : b.kind,
                            b.progress,
                          )
                        : b.kind === 'tower'
                          ? 245
                          : houseArtHeight(b.progress)) &&
          point.y < p.y + 24 * size
        );
      });
  }

  private refreshCursorHint() {
    if (!this.commandPointer || this.placementKind) return;
    const { x, y } = this.commandPointer;
    if (this.selectedPerson) {
      const command = this.contextCommands.contextCommandAt(x, y);
      this.hooks.hover(null, x, y, command?.hint);
      this.game.canvas.style.cursor = command?.hint.available ? 'crosshair' : 'not-allowed';
    } else {
      const person = this.pickPerson(x, y),
        object = this.pickObject(x, y),
        building = this.pickBuilding(x, y);
      this.hooks.hover(
        person?.name ??
          (object?.kind === 'wreck' && this.world.highlands
            ? 'Loď'
            : object
              ? objectName(object)
              : building
                ? buildingName(building)
                : null),
        x,
        y,
      );
      this.game.canvas.style.cursor = person || object || building ? 'pointer' : '';
    }
  }
  private commandAt(x: number, y: number) {
    const person = this.selectedPerson,
      command = this.contextCommands.contextCommandAt(x, y);
    if (!person || !command) return;
    switch (command.kind) {
      case 'blocked':
        this.hooks.message(command.message);
        break;
      case 'drop':
        this.settlement.targetDrop(person, command.index);
        break;
      case 'takeEquipment':
        if (!this.settlement.takeEquipment(person, command.item, command.index))
          this.hooks.message('K výzbroji se nelze dostat.');
        break;
      case 'resource':
        this.setAction(command.action);
        this.settlement.target(person, command.object);
        break;
      case 'catch':
        this.setAction('catch');
        this.settlement.target(person, command.object);
        break;
      case 'hunt':
        this.settlement.hunt(person, command.object);
        break;
      case 'build':
        this.setAction('build');
        this.settlement.targetBuilding(person, command.building);
        break;
      case 'supply':
        if (command.building.shipCargo) {
          if (!this.settlement.loadShip(person, command.building))
            this.hooks.message('K přístavišti se nepodařilo dojít.');
        } else this.settlement.targetBuilding(person, command.building);
        break;
      case 'shelter':
        if (!this.settlement.enter(person, command.building))
          this.hooks.message('K budově není cesta.');
        break;
      case 'move':
        this.movePerson(command.tile.x, command.tile.y);
        break;
      case 'terrain':
        this.settlement.targetTerrain(person, command.tile);
        break;
    }
    this.notifyPeople();
    this.refreshCursorHint();
  }
  private showBowShot(person: Settler, animal: WorldObject, poisoned: boolean) {
    const from = toWorld(person.x, person.y),
      to = toWorld(animal.x, animal.y),
      startY = from.y - 42,
      endY = to.y - 32;
    const arrow = this.add
      .rectangle(
        from.x,
        startY,
        poisoned ? 23 : 15,
        poisoned ? 4 : 2,
        poisoned ? 0xbd48e6 : 0xf3db9b,
      )
      .setRotation(Math.atan2(endY - startY, to.x - from.x))
      .setDepth(Math.max(from.y, to.y) + 1);
    this.tweens.add({
      targets: arrow,
      x: to.x,
      y: endY,
      duration: 100 + Math.hypot(person.x - animal.x, person.y - animal.y) * 35,
      onComplete: () => arrow.destroy(),
    });
    if (iceGuard(animal.kind)) {
      if (animal.tamedBy) this.hooks.message('Kouzlo je zlomené! Medvěd vás následuje.');
      else if (animal.health === 0) this.hooks.message(objectName(animal) + ' je poražen!');
    } else if (animal.kind === 'snake' && this.options.mission === 6 && animal.health === 0)
      this.hooks.message('Hadí kůže zůstala na zemi. Nosič ji odnese ke krejčímu.');
    else if (animal.health === 0)
      this.hooks.message(`${person.name} dokončil lov. Maso zůstalo na zemi.`);
  }
  private pointerDistance() {
    const p = [...this.pointers.values()];
    return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
  }

  private pickObject(screenX: number, screenY: number): WorldObject | null {
    const pos = this.cameras.main.getWorldPoint(screenX, screenY);
    const objects = [...this.world.objects].sort(
      (a, b) => this.sprites.get(b.id)!.depth - this.sprites.get(a.id)!.depth,
    );
    for (const object of objects) {
      const sprite = this.sprites.get(object.id)!;
      if (object.category === 'trees' && sprite.alpha < 1) {
        const occupant = this.world.objects.find(
          (o) =>
            (o.category === 'animals' || o.category === 'predators') &&
            Math.round(o.x) === object.x &&
            Math.round(o.y) === object.y &&
            this.imageHit(this.sprites.get(o.id)!, pos.x, pos.y),
        );
        if (occupant) return occupant;
      }
      if (this.imageHit(sprite, pos.x, pos.y)) return object;
    }
    return null;
  }
  private objectTexture(object: WorldObject) {
    if (object.category === 'minerals')
      return {
        key: `mineral-${object.kind}-${object.variant}-${mineralRemaining(object)}`,
        frame: undefined,
      };
    if (object.category === 'animals' || object.category === 'predators')
      return animalTexture(object);
    if (object.category === 'berries')
      return {
        key: `berries-${Math.max(0, Math.min(BERRY_MAX, Math.floor(object.berries ?? 0)))}`,
        frame: undefined,
      };
    return { key: `${object.kind}-${object.variant}`, frame: undefined };
  }
  private syncWildlifeArt(dt = 0) {
    const sleeping = new Set<string>(),
      hearts = new Set<string>();
    for (const agent of this.wildlife.agents) {
      const object = agent.object,
        p = toWorld(object.x, object.y);
      const visual = advanceAnimalVisual(agent, this.animalVisuals.get(object.id), dt);
      this.animalVisuals.set(object.id, visual);
      const art = animalTexture(object, visual);
      let sprite = this.sprites.get(object.id);
      if (!sprite) {
        sprite = this.add.image(p.x, p.y, art.key, art.frame).setOrigin(0.5, 1);
        this.sprites.set(object.id, sprite);
      }
      const scale =
        0.55 +
        0.45 * Math.min(1, (object.age ?? juvenileAge(object.kind)) / juvenileAge(object.kind));
      const sleep = agent.state === 'sleeping',
        sy = scale * (visual.rest === 1 ? 1 + Math.sin(this.simulationTime * 1.8) * 0.008 : 1);
      sprite
        .setTexture(art.key, art.frame)
        .setFlipX(art.flip)
        .setScale(scale, sy)
        .setPosition(p.x, p.y + ANIMAL_GROUND_OFFSET * sy)
        .setDepth(p.y)
        .setVisible(!this.hidden.has(object.category));
      this.wading.apply(sprite, this.world, object, ANIMAL_GROUND_OFFSET, 6, this.simulationTime);
      const artTop = (sprite.frame.customData as { silhouetteTop: number }).silhouetteTop;
      const bubbleY = sprite.y - (sprite.height - artTop) * sy - 8;
      if (agent.state === 'attacking') sprite.setTint(0xffbf99);
      else if (object.variant === 1) sprite.setTint(0xfff1de);
      else if (object.variant === 2) sprite.setTint(0xeaf0ff);
      else sprite.clearTint();
      if (agent.hearts > 0 && !sleep) {
        hearts.add(object.id);
        let bubble = this.heartBubbles.get(object.id);
        if (!bubble) {
          const background = this.add
            .graphics()
            .fillStyle(0xfff0e2, 0.96)
            .fillRoundedRect(-25, -36, 50, 33, 10)
            .fillTriangle(-10, -4, -5, 4, 0, -4);
          const heart = this.add.graphics().fillStyle(0xe66580);
          heart.fillCircle(-6, -24, 7);
          heart.fillCircle(6, -24, 7);
          heart.fillTriangle(-12, -22, 12, -22, 0, -9);
          bubble = this.add.container(p.x, p.y - 80 * scale, [background, heart]).setDepth(9993);
          this.heartBubbles.set(object.id, bubble);
        }
        bubble.setPosition(p.x, bubbleY).setVisible(!this.hidden.has(object.category));
      }
      if (sleep) {
        sleeping.add(object.id);
        let bubble = this.sleepBubbles.get(object.id);
        if (!bubble) {
          const background = this.add
            .graphics()
            .fillStyle(0xf2f1d9, 0.96)
            .fillRoundedRect(-31, -31, 62, 28, 8)
            .fillTriangle(-12, -4, -7, 4, -2, -4);
          const text = this.add
            .text(0, -29, 'Zzzz', { fontFamily: 'Segoe UI', fontSize: '18px', color: '#32505a' })
            .setOrigin(0.5, 0);
          bubble = this.add.container(p.x, p.y - 65, [background, text]).setDepth(9993);
          this.sleepBubbles.set(object.id, bubble);
        }
        bubble.setPosition(p.x, bubbleY).setVisible(!this.hidden.has(object.category));
      }
    }
    for (const [id, bubble] of this.heartBubbles)
      if (!hearts.has(id)) {
        bubble.destroy();
        this.heartBubbles.delete(id);
      }
    for (const [id, bubble] of this.sleepBubbles)
      if (!sleeping.has(id)) {
        bubble.destroy();
        this.sleepBubbles.delete(id);
      }
    const live = new Set(this.wildlife.agents.map((a) => a.object.id));
    for (const id of this.animalVisuals.keys()) if (!live.has(id)) this.animalVisuals.delete(id);
  }

  private syncBerryArt() {
    for (const object of this.world.objects) {
      if (!['berries', 'minerals', 'rocks'].includes(object.category)) continue;
      const sprite = this.sprites.get(object.id);
      if (!sprite) continue;
      const key = this.objectTexture(object).key;
      if (sprite.texture.key !== key) sprite.setTexture(key);
    }
  }

  focusObject(object: WorldObject) {
    this.startPlacement(null);
    const camera = this.cameras.main;
    if (camera.zoom < 0.95) this.zoomBy(0.95 / camera.zoom);
    const p = toWorld(object.x, object.y);
    camera.centerOn(p.x, p.y);
    this.clampCamera();
    this.selectObject(object);
  }
  selectObject(object: WorldObject | null) {
    if (object) this.selectPerson(null);
    this.inspectedTower = null;
    this.selected = object;
    this.selectedTile = object ? `${Math.round(object.x)},${Math.round(object.y)}` : '';
    this.hooks.select(object);
    this.drawSelection();
  }
  inspectBuilding(building: Building) {
    this.selectPerson(null);
    this.selected = null;
    this.selection.clear();
    this.inspectedTower = building.kind === 'tower' ? building.id : null;
    this.drawPlacement();
    this.hooks.building(building);
  }

  private drawSelection() {
    this.selection.clear();
    if (this.selectedPerson) {
      const person = this.selectedPerson,
        pos = toWorld(person.x, person.y);
      this.selection.lineStyle(
        2 / this.cameras.main.zoom,
        person.health <= 0
          ? 0x879395
          : person.sheltered ||
              (!this.wildlife.hostileAnimals &&
                (isProtected(person, this.people) ||
                  inTowerZone(person, towerZones(this.settlement.buildings, this.people))))
            ? 0xb9ed96
            : 0xf2a36f,
        0.95,
      );
      this.selection.strokeEllipse(pos.x, pos.y, 48, 25);
      if (person.path.length) {
        const points = [pos, ...person.path.map((cell) => toWorld(cell.x, cell.y))];
        this.selection.lineStyle(2 / this.cameras.main.zoom, 0xfff0a6, 0.65);
        this.selection.strokePoints(points, false);
        const end = points[points.length - 1];
        this.selection.strokeCircle(end.x, end.y, 10);
      }
      return;
    }
    if (!this.selected || this.hidden.has(this.selected.category)) return;
    const pos = toWorld(this.selected.x, this.selected.y);
    this.selection.lineStyle(2.5 / this.cameras.main.zoom, 0xf5ecb4, 0.9);
    this.selection.strokePoints(
      [
        { x: pos.x, y: pos.y - 20 },
        { x: pos.x + 39, y: pos.y },
        { x: pos.x, y: pos.y + 20 },
        { x: pos.x - 39, y: pos.y },
      ],
      true,
    );
    const sprite = this.sprites.get(this.selected.id)!;
    const artTop = (sprite.frame.customData as { silhouetteTop?: number }).silhouetteTop;
    const height =
      artTop !== undefined
        ? sprite.height - artTop
        : this.selected.kind === 'wreck'
          ? 127
          : this.selected.category === 'trees'
            ? 132
            : 72;
    const tip = sprite.y - height * sprite.scaleY;
    this.selection.fillStyle(0xf5ecb4);
    this.selection.fillTriangle(pos.x - 5, tip - 9, pos.x + 5, tip - 9, pos.x, tip - 3);
  }

  fit() {
    if (!this.world) return;
    const camera = this.cameras.main;
    const width = this.bounds.maxX - this.bounds.minX;
    const height = this.bounds.maxY - this.bounds.minY;
    this.fitZoom = Math.max(
      0.1,
      Math.min((this.scale.width - 100) / width, (this.scale.height - 230) / height),
    );
    camera.setZoom(this.fitZoom);
    camera.centerOn(
      (this.bounds.minX + this.bounds.maxX) / 2,
      (this.bounds.minY + this.bounds.maxY) / 2 - 12 / this.fitZoom,
    );
    this.hooks.zoom(100);
    this.drawSelection();
    this.drawMinimap();
  }

  zoomBy(factor: number, screenX = this.scale.width / 2, screenY = this.scale.height / 2) {
    const camera = this.cameras.main;
    const previous = camera.zoom;
    const next = Phaser.Math.Clamp(
      previous * factor,
      this.fitZoom * 0.7,
      Math.max(1.8, this.fitZoom * 4),
    );
    // Keep the same world location beneath the pointer without relying on a stale camera matrix.
    camera.scrollX += (screenX - camera.width / 2) * (1 / previous - 1 / next);
    camera.scrollY += (screenY - camera.height / 2) * (1 / previous - 1 / next);
    camera.setZoom(next);
    this.clampCamera();
    this.hooks.zoom(Math.round((next / this.fitZoom) * 100));
    this.drawSelection();
  }

  private clampCamera() {
    const camera = this.cameras.main;
    camera.scrollX = Phaser.Math.Clamp(
      camera.scrollX,
      this.bounds.minX - camera.width / 2,
      this.bounds.maxX - camera.width / 2,
    );
    camera.scrollY = Phaser.Math.Clamp(
      camera.scrollY,
      this.bounds.minY - camera.height / 2,
      this.bounds.maxY - camera.height / 2,
    );
  }

  setLayer(category: Category, visible: boolean) {
    if (visible) this.hidden.delete(category);
    else this.hidden.add(category);
    for (const object of this.world.objects)
      if (object.category === category) this.sprites.get(object.id)!.setVisible(visible);
    if (!visible && this.selected?.category === category) this.selectObject(null);
    this.hooks.hover(null);
    this.drawMinimapBase();
    this.drawMinimap();
  }

  setGrid(visible: boolean) {
    this.grid.setVisible(visible);
  }
  setMotion(paused: boolean) {
    this.motionPaused = paused;
  }
  get secretModes() {
    return { hostileAnimals: this.wildlife.hostileAnimals, autoHunt: this.settlement.autoHunt };
  }
  toggleSecretMode(mode: keyof IslandScene['secretModes']) {
    const active = !this.secretModes[mode];
    if (mode === 'autoHunt') this.settlement.setAutoHunt(active);
    else this.wildlife.setHostileAnimals(active);
    return active;
  }
  get paused() {
    return this.gamePaused;
  }
  setPaused(paused: boolean) {
    this.gamePaused = paused;
    if (paused) this.tweens?.pauseAll();
    else this.tweens?.resumeAll();
  }
  cycleSpeed() {
    this.gameSpeed = (this.gameSpeed % 5) + 1;
    this.tweens.timeScale = this.gameSpeed;
    return this.gameSpeed;
  }

  selectPerson(id: string | null, focus = false) {
    this.inspectedTower = null;
    this.selectedPerson = this.people.find((person) => person.id === id) ?? null;
    if (this.selectedPerson) {
      this.selected = null;
      if (focus) {
        if (this.cameras.main.zoom < 0.9) this.zoomBy(0.9 / this.cameras.main.zoom);
        const p = toWorld(this.selectedPerson.x, this.selectedPerson.y);
        this.cameras.main.centerOn(p.x, p.y);
        this.clampCamera();
      }
      this.hooks.personSelected();
    }
    this.notifyPeople();
    this.drawSelection();
  }

  movePerson(x: number, y: number) {
    const person = this.selectedPerson;
    if (!person) return false;
    if (person.health <= 0) {
      this.hooks.message('Trosečník se právě vrací k lodi.');
      return false;
    }
    if (person.tower) this.settlement.setAction(person, 'move');
    // Finish the current edge when redirecting, so a new order never cuts a corner.
    const moving = !Number.isInteger(person.x) || !Number.isInteger(person.y);
    const start = moving ? person.path[0] : { x: person.x, y: person.y };
    const route = findPath(this.world, this.blocked, start, { x, y }, bodySize(person));
    if (!route) {
      this.hooks.message('Tudy to nejde. Vyber volné místo na dostupné souši.');
      return false;
    }
    this.settlement.setAction(person, 'move');
    person.path = moving ? [start, ...route] : route;
    this.notifyPeople();
    this.drawSelection();
    return true;
  }

  stopPerson() {
    const person = this.selectedPerson;
    if (!person) return;
    this.settlement.setAction(person, 'move');
    person.path =
      Number.isInteger(person.x) && Number.isInteger(person.y) ? [] : person.path.slice(0, 1);
    this.notifyPeople();
  }

  private notifyPeople() {
    const signature = JSON.stringify([
      this.selectedPerson?.id,
      this.wildlife.hostileAnimals,
      this.selectedPerson && SKILLS.map((skill) => practicedDays(this.selectedPerson!, skill)),
      this.people.map((p) => [
        p.id,
        Math.round(p.x),
        Math.round(p.y),
        p.path.length,
        p.health,
        isProtected(p, this.people),
        p.action,
        p.workStatus,
        p.sheltered,
        p.inventory,
        p.equipment,
        p.tower,
      ]),
    ]);
    if (signature !== this.peopleSignature) {
      this.peopleSignature = signature;
      this.hooks.people(this.people, this.selectedPerson?.id ?? null);
    }
  }

  private syncPeopleArt() {
    const live = new Set(this.people.map((p) => p.id));
    for (const [id, sprite] of this.peopleSprites)
      if (!live.has(id)) {
        sprite.destroy();
        this.peopleSprites.delete(id);
        this.nameLabels.get(id)?.destroy();
        this.nameLabels.delete(id);
        for (const item of this.heldItems.get(id) ?? []) item.destroy();
        this.heldItems.delete(id);
        this.carrierVisuals.delete(id);
        this.personVisuals.delete(id);
        if (this.selectedPerson?.id === id) this.selectPerson(null);
      }
    for (const person of this.people)
      if (!this.peopleSprites.has(person.id)) {
        if (!isCarrier(person)) createPersonTextures(this, person);
        const p = toWorld(person.x, person.y),
          art = isCarrier(person) ? carrierTexture() : humanTexture(person);
        if (!isCarrier(person))
          this.personVisuals.set(person.id, advancePersonVisual(person, undefined, 0));
        this.peopleSprites.set(
          person.id,
          this.add
            .image(p.x, p.y + (isCarrier(person) ? ANIMAL_GROUND_OFFSET : 21), art.key, art.frame)
            .setOrigin(0.5, 1)
            .setDepth(p.y),
        );
        this.heldItems.set(
          person.id,
          Array.from({ length: 2 }, () => this.add.image(p.x, p.y, 'held-wood').setVisible(false)),
        );
        this.nameLabels.set(
          person.id,
          this.add
            .text(p.x, p.y - 118, person.name, {
              fontFamily: 'Segoe UI',
              fontSize: '20px',
              color: '#fff4cc',
              backgroundColor: '#15383ccc',
              padding: { x: 5, y: 2 },
            })
            .setOrigin(0.5, 1)
            .setDepth(9998),
        );
      }
  }
  private respawnDeadPeople() {
    for (const person of [...this.people]) {
      if (isCarrier(person)) {
        if (person.health <= 0) this.settlement.removeCarrier(person.id);
        continue;
      }
      const site = respawnSettler(person);
      if (!site) continue;
      this.deathSites.push(site);
      this.settlement.setAction(person, person.action ?? 'move');
      if (person.lives === 0) {
        this.people.splice(this.people.indexOf(person), 1);
        continue;
      }
      const pos = toWorld(person.x, person.y);
      this.peopleSprites
        .get(person.id)!
        .setPosition(pos.x, pos.y + 21)
        .setDepth(pos.y)
        .clearTint()
        .setAlpha(1);
      this.nameLabels.get(person.id)!.setPosition(pos.x, pos.y - 118);
      if (this.selectedPerson?.id === person.id) {
        this.cameras.main.centerOn(pos.x, pos.y);
        this.clampCamera();
      }
    }
    this.syncPeopleArt();
    this.notifyPeople();
  }

  private pickPerson(x: number, y: number) {
    const pos = this.cameras.main.getWorldPoint(x, y);
    const object = this.pickObject(x, y);
    for (const person of [...this.people].sort((a, b) => b.x + b.y - a.x - a.y)) {
      const sprite = this.peopleSprites.get(person.id)!;
      if (
        person.health <= 0 ||
        person.sheltered ||
        (object &&
          !(
            object.category === 'trees' &&
            Math.round(person.x) === object.x &&
            Math.round(person.y) === object.y
          ) &&
          this.sprites.get(object.id)!.depth > sprite.depth)
      )
        continue;
      if (this.heldItems.get(person.id)?.some((image) => this.imageHit(image, pos.x, pos.y)))
        return person;
      if (this.imageHit(sprite, pos.x, pos.y)) return person;
    }
    return null;
  }
  private imageHit(image: Phaser.GameObjects.Image, x: number, y: number) {
    if (!image.visible || !image.getBounds().contains(x, y)) return false;
    const local = image.getWorldTransformMatrix().applyInverse(x, y);
    let px = Math.floor(local.x + image.displayOriginX),
      py = Math.floor(local.y + image.displayOriginY);
    if (
      px < 0 ||
      py < 0 ||
      px >= image.width ||
      py >= image.height ||
      !this.wading.isAboveWater(image, py)
    )
      return false;
    if (image.flipX) px = image.width - 1 - px;
    return (this.textures.getPixelAlpha(px, py, image.texture.key, image.frame.name) ?? 0) > 100;
  }
  private pickDrop(x: number, y: number) {
    const pos = this.cameras.main.getWorldPoint(x, y);
    for (const image of [...this.groundItems.values()].sort((a, b) => b.depth - a.depth)) {
      if (image.getData('dropIndex') !== undefined && this.imageHit(image, pos.x, pos.y))
        return {
          index: image.getData('dropIndex') as number,
          item: image.getData('item') as string,
        };
    }
    return null;
  }
  private syncGroundItems() {
    const signature = JSON.stringify([
      this.deathSites,
      this.settlement.buildings.map((b) => [b.id, b.upgraded, constructionWork(b)?.materials]),
    ]);
    if (signature === this.groundSignature) return;
    this.groundSignature = signature;
    const used = new Set<string>(),
      groups = new Map<
        string,
        { key: string; kind: string; dropIndex?: number; x: number; y: number }[]
      >();
    this.deathSites.forEach((pile, index) => {
      const key = `${Math.round(pile.x)},${Math.round(pile.y)}`;
      const pieces = groups.get(key) ?? [];
      for (const item of pile.items)
        for (let n = 0; n < item.quantity; n++)
          pieces.push({
            key: `drop-${index}-${item.kind}-${n}`,
            kind: item.kind,
            dropIndex: index,
            x: pile.x,
            y: pile.y,
          });
      groups.set(key, pieces);
    });
    for (const building of this.settlement.buildings) {
      const work = constructionWork(building);
      if (work) {
        const size = FOOTPRINTS[building.kind],
          pieces: { key: string; kind: string; x: number; y: number }[] = [];
        for (const [kind, quantity] of Object.entries(work.materials))
          for (let n = 0; n < quantity; n++)
            pieces.push({
              key: `site-${building.id}-${kind}-${n}`,
              kind,
              x: building.x + (size - 1) / 2,
              y: building.y + (size - 1) / 2,
            });
        groups.set(`site-${building.id}`, pieces);
      }
    }
    for (const [group, pieces] of groups)
      pieces.forEach((piece, index) => {
        const p = toWorld(piece.x, piece.y),
          columns = Math.min(3, pieces.length),
          row = Math.floor(index / columns),
          column = index % columns;
        const x = p.x + (column - (columns - 1) / 2) * 27 + (row % 2 ? 7 : 0),
          y =
            p.y +
            row * 20 +
            (group.startsWith('site-')
              ? FOOTPRINTS[this.settlement.buildings.find((b) => group === `site-${b.id}`)!.kind] *
                17
              : 0);
        let image = this.groundItems.get(piece.key);
        if (!image) {
          image = this.add
            .image(x, y, `item-${ITEM_KINDS.includes(piece.kind) ? piece.kind : 'wood'}`)
            .setOrigin(0.5, 1)
            .setScale(0.7);
          this.groundItems.set(piece.key, image);
        }
        image.setPosition(x, y).setDepth(y + 0.3);
        if (piece.dropIndex !== undefined)
          image.setData({ dropIndex: piece.dropIndex, item: piece.kind });
        used.add(piece.key);
      });
    for (const [key, image] of this.groundItems)
      if (!used.has(key)) {
        image.destroy();
        this.groundItems.delete(key);
      }
  }
  private syncHeldItems(person: Settler, time: number) {
    const body = this.peopleSprites.get(person.id)!,
      pieces = isCarrier(person)
        ? person.inventory
            .flatMap((item) => Array.from({ length: item.quantity }, () => item.kind))
            .slice(0, 2)
        : this.settlement.autoHunt
          ? ['bow']
          : personPieces(person);
    // Keep a single tool in the right hand and cargo in the other one.
    pieces.sort((a, b) => Number(isToolItem(a)) - Number(isToolItem(b)));
    const images = this.heldItems.get(person.id)!,
      working = !!this.settlement.jobs.get(person.id)?.working && !person.path.length;
    images.forEach((image, index) => {
      const kind = pieces[index];
      image.setVisible(!!kind && !person.sheltered && person.health > 0);
      if (!kind) return;
      if (isCarrier(person)) {
        const offset = carrierCargoOffset(index, this.carrierVisuals.get(person.id));
        image
          .setTexture(`held-${ITEM_KINDS.includes(kind) ? kind : 'wood'}`)
          .setOrigin(0.5, 0.5)
          .setScale(0.45)
          .setPosition(body.x + offset.x, body.y + offset.y)
          .setDepth(body.depth + 0.3 + index * 0.01)
          .setRotation(0)
          .setFlipX(false);
        return;
      }
      const tool = isToolItem(kind),
        side = pieces.length === 1 ? 1 : index === 0 ? -1 : 1,
        flip = side < 0 !== body.flipX;
      const hand = personHandOffsets(body.frame)[side < 0 ? 0 : 1];
      image
        .setTexture(`held-${ITEM_KINDS.includes(kind) ? kind : 'wood'}`)
        .setOrigin(0.5, tool ? 0.75 : 0.6)
        .setScale(tool ? 1 : 0.7);
      image
        .setPosition(body.x + hand.x * (body.flipX ? -1 : 1), body.y + hand.y)
        .setDepth(body.depth + (hand.y > -50 ? 0.2 : -0.1) + index * 0.01)
        .setFlipX(flip);
      image.setRotation(
        tool && working ? (flip ? -1 : 1) * (-0.65 + (Math.sin(time / 100) + 1) * 0.7) : 0,
      );
    });
  }

  private drawMinimapBase() {
    const width = this.minimap.width,
      height = this.minimap.height;
    this.minimapBase.width = width;
    this.minimapBase.height = height;
    const ctx = this.minimapBase.getContext('2d')!;
    const scale = this.minimapScale();
    const cx = (this.bounds.minX + this.bounds.maxX) / 2,
      cy = (this.bounds.minY + this.bounds.maxY) / 2;
    for (const tile of this.world.tiles) {
      if (tile.terrain === 'sea') continue;
      const p = toWorld(tile.x, tile.y),
        x = (p.x - cx) * scale + width / 2,
        y = (p.y - cy) * scale + height / 2;
      ctx.fillStyle =
        tile.elevation === 3
          ? '#969e93'
          : {
              grass:
                this.options.mission === 7
                  ? '#e7f6ff'
                  : this.options.mission === 5
                    ? '#b4ac95'
                    : this.options.mission === 6
                      ? '#769343'
                      : '#a3bf76',
              sand: '#dfcf94',
              shallows: '#57a49e',
              pond: '#579b90',
            }[tile.terrain];
      ctx.beginPath();
      ctx.moveTo(x, y - (TILE_H / 2) * scale);
      ctx.lineTo(x + (TILE_W / 2) * scale, y);
      ctx.lineTo(x, y + (TILE_H / 2) * scale);
      ctx.lineTo(x - (TILE_W / 2) * scale, y);
      ctx.closePath();
      ctx.fill();
    }
    for (const object of this.world.objects) {
      if (
        this.hidden.has(object.category) ||
        object.category === 'animals' ||
        object.category === 'predators'
      )
        continue;
      const p = toWorld(object.x, object.y);
      ctx.fillStyle =
        object.kind === 'poison'
          ? '#9422c9'
          : object.category === 'trees'
            ? '#3d7750'
            : object.category === 'minerals'
              ? '#ece3a0'
              : object.kind === 'wreck'
                ? '#f1e4bb'
                : '#7b8a64';
      ctx.fillRect((p.x - cx) * scale + width / 2 - 1, (p.y - cy) * scale + height / 2 - 1, 2, 2);
    }
  }

  private minimapScale() {
    return Math.min(
      (this.minimap.width - 8) / (this.bounds.maxX - this.bounds.minX),
      (this.minimap.height - 10) / (this.bounds.maxY - this.bounds.minY),
    );
  }

  private drawMinimap() {
    if (!this.world) return;
    const ctx = this.minimap.getContext('2d')!;
    const width = this.minimap.width,
      height = this.minimap.height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(this.minimapBase, 0, 0);
    const scale = this.minimapScale(),
      camera = this.cameras.main;
    const cx = (this.bounds.minX + this.bounds.maxX) / 2,
      cy = (this.bounds.minY + this.bounds.maxY) / 2;
    const viewWidth = camera.width / camera.zoom,
      viewHeight = camera.height / camera.zoom;
    const centerX = camera.scrollX + camera.width / 2,
      centerY = camera.scrollY + camera.height / 2;
    ctx.strokeStyle = '#f3edc5';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      (centerX - viewWidth / 2 - cx) * scale + width / 2,
      (centerY - viewHeight / 2 - cy) * scale + height / 2,
      viewWidth * scale,
      viewHeight * scale,
    );
    ctx.fillStyle = '#f3edc5';
    ctx.beginPath();
    ctx.arc(
      (centerX - cx) * scale + width / 2,
      (centerY - cy) * scale + height / 2,
      1.5,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    if (!this.hidden.has('predators'))
      for (const agent of this.wildlife.agents) {
        if (agent.object.category !== 'predators') continue;
        const p = toWorld(agent.object.x, agent.object.y);
        ctx.fillStyle = '#f99578';
        ctx.fillRect(
          (p.x - cx) * scale + width / 2 - 1.5,
          (p.y - cy) * scale + height / 2 - 1.5,
          3,
          3,
        );
      }
    for (const person of this.people)
      if (person.health > 0) {
        const p = toWorld(person.x, person.y);
        ctx.fillStyle = '#e5f4b7';
        ctx.fillRect(
          (p.x - cx) * scale + width / 2 - 1.5,
          (p.y - cy) * scale + height / 2 - 1.5,
          3,
          3,
        );
      }
  }

  private panFromMinimap(x: number, y: number) {
    const scale = this.minimapScale();
    this.cameras.main.centerOn(
      (x - this.minimap.width / 2) / scale + (this.bounds.minX + this.bounds.maxX) / 2,
      (y - this.minimap.height / 2) / scale + (this.bounds.minY + this.bounds.maxY) / 2,
    );
    this.clampCamera();
    this.drawMinimap();
  }

  update(_time: number, delta: number) {
    if (!this.world || !this.cursors || this.settlement.voyageComplete) return;
    if (_time >= this.nextCursorUpdate) {
      this.nextCursorUpdate = _time + 150;
      this.refreshCursorHint();
    }
    if (this.fpsWindowStart === null) this.fpsWindowStart = _time;
    else this.fpsFrames++;
    const fpsElapsed = _time - this.fpsWindowStart;
    if (fpsElapsed >= 500) {
      const label = document.querySelector('#fps-counter'),
        fps = (this.fpsFrames * 1000) / fpsElapsed;
      if (label)
        label.textContent = `${Number.isFinite(fps) ? Math.round(Math.max(0, fps)) : 0} FPS`;
      this.fpsWindowStart = _time;
      this.fpsFrames = 0;
    }
    const frameSeconds = Math.min(delta, 50) / 1000;
    const dt = frameSeconds * this.gameSpeed;
    if (!this.gamePaused) {
      this.respawnDeadPeople();
      const date = this.simulation.advanceSettlement(
          dt,
          this.motionPaused,
          (person, animal, poisoned) => this.showBowShot(person, animal, poisoned),
          (person) => {
            this.hooks.message(`Na ostrov dorazila nová posila · ${person.name}.`);
            this.hooks.population();
          },
          (report) => {
            if (
              report.kind === 'earthquake' &&
              !window.matchMedia('(prefers-reduced-motion: reduce)').matches
            )
              this.cameras.main.shake(700, 0.003);
            this.hooks.disaster(report);
            this.hooks.population();
          },
        ),
        dateLabel = document.querySelector('#game-date');
      if (dateLabel && dateLabel.textContent !== date) dateLabel.textContent = date;
      if (this.renderedTerrainRevision !== this.settlement.terrainRevision) {
        this.renderedTerrainRevision = this.settlement.terrainRevision;
        this.drawTerrain();
        this.resetWaves();
        this.drawMinimapBase();
      }
    }
    this.syncPeopleArt();
    this.syncStableAnimals(this.gamePaused || this.motionPaused ? 0 : dt);
    this.syncReleasedAnimals();
    const liveIds = new Set(this.world.objects.map((o) => o.id));
    let removed = false;
    for (const [id, sprite] of this.sprites)
      if (!liveIds.has(id)) {
        sprite.destroy();
        this.sprites.delete(id);
        this.animalVisuals.delete(id);
        if (this.selected?.id === id) this.selectObject(null);
        removed = true;
      }
    if (removed) {
      this.wildlife.agents = this.wildlife.agents.filter((a) => liveIds.has(a.object.id));
      for (const bubbles of [this.sleepBubbles, this.heartBubbles])
        for (const [id, bubble] of bubbles)
          if (!liveIds.has(id)) {
            bubble.destroy();
            bubbles.delete(id);
          }
      this.drawMinimapBase();
      this.hooks.population();
    }
    this.healthBars.clear();
    for (const animal of this.world.objects)
      if (animal.ledBy) {
        const handler = this.people.find((p) => p.id === animal.ledBy);
        if (handler) {
          const from = toWorld(handler.x, handler.y),
            to = toWorld(animal.x, animal.y);
          this.healthBars.lineStyle(1.5, 0xc9a76b, 0.9);
          this.healthBars.beginPath();
          this.healthBars.moveTo(from.x + 9, from.y - 43);
          this.healthBars.lineTo(to.x, to.y - 27);
          this.healthBars.strokePath();
        }
      }
    for (const person of this.people) {
      if (!this.gamePaused) this.simulation.advancePerson(person, dt);
      const pos = toWorld(person.x, person.y),
        sprite = this.peopleSprites.get(person.id)!;
      const carrier = isCarrier(person);
      if (carrier) {
        const previous = this.carrierVisuals.get(person.id);
        const visual =
          (this.gamePaused && previous) ||
          advanceAnimalVisual(
            {
              object: {
                id: person.id,
                kind: 'donkey',
                category: 'animals',
                x: person.x,
                y: person.y,
                variant: 0,
              },
              state: 'wandering',
            },
            previous,
            this.gamePaused ? 0 : dt,
          );
        this.carrierVisuals.set(person.id, visual);
        const art = carrierTexture(visual);
        sprite.setTexture(art.key, art.frame).setFlipX(art.flip);
      } else {
        const previous = this.personVisuals.get(person.id);
        const visual = (this.gamePaused && previous) || advancePersonVisual(person, previous, dt);
        const job = this.settlement.jobs.get(person.id);
        if (job?.kind === 'hunt' && job.working) {
          const target = this.settlement.huntPrey(job.target);
          if (target)
            visual.heading =
              (Math.round(Math.atan2(target.y - person.y, target.x - person.x) / (Math.PI / 4)) +
                8) %
              8;
        }
        this.personVisuals.set(person.id, visual);
        createPersonTextures(this, person);
        const art = humanTexture(person, visual);
        sprite.setTexture(art.key, art.frame).setFlipX(art.flip);
      }
      sprite.setVisible(!person.sheltered);
      const towerLift = person.tower ? -160 : 0,
        guards = this.people.filter((p) => person.tower && p.tower === person.tower),
        towerSide = guards.length > 1 ? (guards.indexOf(person) ? 17 : -17) : 0;
      sprite
        .setPosition(pos.x + towerSide, pos.y + (carrier ? ANIMAL_GROUND_OFFSET : 21) + towerLift)
        .setDepth(pos.y + (person.tower ? 0.6 : 0));
      const sink = this.wading.apply(
          sprite,
          this.world,
          person,
          carrier ? ANIMAL_GROUND_OFFSET : 21,
          carrier ? 6 : 8,
          this.calendar.elapsed,
        ),
        rise = carrier ? 82 : 118,
        maxHealth = actorMaxHealth(person);
      this.syncHeldItems(person, this.calendar.elapsed * 1000);
      this.nameLabels
        .get(person.id)!
        .setPosition(sprite.x, pos.y - rise + sink + towerLift)
        .setVisible(this.selectedPerson?.id === person.id && !person.sheltered);
      if (person.health <= 0) sprite.setTint(0x78827b).setAlpha(0.4);
      else if (person.health < maxHealth || this.selectedPerson?.id === person.id) {
        this.healthBars.fillStyle(0x18373b, 0.9);
        this.healthBars.fillRect(sprite.x - 19, pos.y - rise + 6 + sink + towerLift, 38, 5);
        this.healthBars.fillStyle(person.health < maxHealth * 0.35 ? 0xe77862 : 0xb3d987);
        this.healthBars.fillRect(
          sprite.x - 18,
          pos.y - rise + 7 + sink + towerLift,
          (36 * person.health) / maxHealth,
          3,
        );
      }
    }
    for (const tree of this.world.objects)
      if (tree.category === 'trees') {
        const occupied =
          this.people.some(
            (p) => !p.sheltered && Math.round(p.x) === tree.x && Math.round(p.y) === tree.y,
          ) ||
          this.wildlife.agents.some(
            (a) => Math.round(a.object.x) === tree.x && Math.round(a.object.y) === tree.y,
          );
        this.sprites.get(tree.id)?.setAlpha(occupied ? 0.45 : 1);
      }
    this.syncGroundItems();
    this.notifyPeople();
    this.drawPlacement();
    if (this.selectedPerson) this.drawSelection();
    const camera = this.cameras.main;
    if (!document.querySelector('dialog[open]')) {
      const horizontal =
        Number(this.cursors.right.isDown || this.wasd.D.isDown) -
        Number(this.cursors.left.isDown || this.wasd.A.isDown);
      const vertical =
        Number(this.cursors.down.isDown || this.wasd.S.isDown) -
        Number(this.cursors.up.isDown || this.wasd.W.isDown);
      if (horizontal || vertical) {
        camera.scrollX += (horizontal * 520 * frameSeconds) / camera.zoom;
        camera.scrollY += (vertical * 520 * frameSeconds) / camera.zoom;
        this.clampCamera();
        this.hooks.hover(null);
      }
    }
    if (!this.gamePaused && !this.motionPaused) {
      this.simulationTime += dt;
      const events = this.simulation.advanceWildlife(dt);
      this.syncWildlifeArt(dt);
      for (const event of events) {
        if (event.type === 'born') {
          this.hooks.population();
          continue;
        }
        if (event.type === 'arrived') {
          this.hooks.population();
          this.hooks.message(`${objectName(event.animal)} dorazilo z okolí ostrova.`);
          continue;
        }
        if (event.type === 'left') {
          this.hooks.population();
          this.hooks.message(`${objectName(event.animal)} opustilo ostrov.`);
          continue;
        }
        if (event.type === 'starved') {
          this.hooks.population();
          this.hooks.message(`${objectName(event.victim)} uhynulo.`);
          continue;
        }
        if (event.type === 'eaten') {
          if (this.selected?.id === event.victimId) this.selectObject(null);
          this.sprites.get(event.victimId)?.destroy();
          this.sprites.delete(event.victimId);
          this.hooks.population();
        } else if (event.type === 'died' || _time - this.lastWarning > 4000) {
          this.lastWarning = _time;
          const victim = this.people.find((person) => person.id === event.victimId)!;
          this.hooks.message(
            isCarrier(victim)
              ? event.type === 'died'
                ? `${victim.name} uhynul. Náklad zůstal na zemi.`
                : `${objectName(event.hunter)} útočí na oslíka nosiče!`
              : event.type === 'died'
                ? victim.lives === 1
                  ? `${victim.name} ztratil poslední život.`
                  : `${victim.name} se po smrti vrací k lodi.`
                : this.wildlife.hostileAnimals ||
                    iceGuard(event.hunter.kind) ||
                    event.hunter.kind === 'cobra'
                  ? `${objectName(event.hunter)} útočí na postavu ${victim.name}!`
                  : `${objectName(event.hunter)} útočí! ${victim.name} potřebuje poblíž dalšího trosečníka.`,
          );
        }
      }
      this.respawnDeadPeople();
    } else if (!this.gamePaused && this.world.objects.some((object) => object.ledBy)) {
      // When only wildlife is stopped, escorted animals still follow their handlers.
      this.syncWildlifeArt(0);
    }
    const waterFrame = Math.floor(this.simulationTime * 12);
    if (waterFrame !== this.lastWaterFrame) {
      this.lastWaterFrame = waterFrame;
      this.water.clear();
      for (const wave of this.waves) {
        const offset = Math.sin(this.simulationTime * 0.4 + wave.phase) * 6;
        const alpha = 0.1 + (Math.sin(this.simulationTime * 0.7 + wave.phase) + 1) * 0.06;
        this.water.lineStyle(2, 0xc4e3cd, alpha);
        this.water.lineBetween(
          wave.x + offset,
          wave.y,
          wave.x + wave.length + offset,
          wave.y - wave.length * 0.12,
        );
      }
    }
    if (this.selected) {
      this.drawSelection();
      const tile = `${Math.round(this.selected.x)},${Math.round(this.selected.y)}`;
      if (tile !== this.selectedTile) {
        this.selectedTile = tile;
        this.hooks.position(Math.round(this.selected.x), Math.round(this.selected.y));
      }
    }
    const frame = Math.floor(_time / 80);
    if (Math.floor(_time / 250) !== this.settlementFrame) {
      this.settlementFrame = Math.floor(_time / 250);
      this.drawSettlement();
      this.hooks.settlement(this.settlement);
    }
    if (frame !== this.lastMinimapFrame) {
      this.lastMinimapFrame = frame;
      this.drawMinimap();
      this.syncBerryArt();
      const agent =
        this.selected &&
        this.wildlife.agents.find((agent) => agent.object.id === this.selected!.id);
      const time = formatDuration;
      if (agent) {
        const object = agent.object,
          traits = animalTraits(object.kind),
          adultAge = juvenileAge(object.kind);
        const states = {
          wandering: 'Prochází se',
          foraging: 'Hledá potravu',
          grazing: 'Pase se',
          drinking: 'Pije',
          'going-water': 'Jde k vodě',
          hunting: 'Na lovu',
          attacking: 'Útočí',
          eating: 'Požírá kořist',
          sleeping: 'Spí',
          fleeing: 'Utíká před šelmou',
          'seeking-mate': 'Hledá partnera',
          mating: 'Setkání s partnerem',
        };
        const age = isJuvenile(object)
          ? `Mládě (${object.sex === 'female' ? 'samička' : 'sameček'}) · dospěje za ${time(adultAge - (object.age ?? 0))}`
          : object.sex === 'female'
            ? 'Dospělá samice'
            : 'Dospělý samec';
        const sleep = agent.sleeping > 0 ? ` · probudí se za ${time(agent.sleeping)}` : '';
        const pregnancy =
          agent.pregnancy !== null
            ? ` · ${agent.pregnancy > 0 ? 'Mládě za ' + time(agent.pregnancy) : 'Mládě se brzy narodí'}`
            : '';
        this.hooks.activity({
          age,
          state: states[agent.state],
          sleep,
          pregnancy,
          health: object.health!,
          maxHealth: traits.maxHealth,
          hunger: agent.hunger,
          thirst: agent.thirst,
          fear: agent.fear,
          fatigue: agent.fatigue,
          endurance: traits.endurance,
          strength: this.wildlife.strength(agent),
        });
      } else this.hooks.activity(null);
    }
  }

  setAction(action: WorkAction) {
    if (this.selectedPerson) {
      this.settlement.setAction(this.selectedPerson, action);
      this.notifyPeople();
    }
  }
  placeBuilding(kind: Building['kind'], x: number, y: number) {
    const objects = this.world.objects;
    const building = this.settlement.place(kind, x, y);
    if (!building) {
      this.hooks.message(
        kind === 'harbor'
          ? 'Přístaviště potřebuje čtyři volná políčka vody u přístupného pobřeží a spojení s mořem.'
          : 'Celý půdorys musí být volný, bez vody a písku, překážek a cest panáčků.',
      );
      return false;
    }
    if (this.world.objects !== objects) this.wildlife.refreshHabitat();
    if (this.selectedPerson?.action === 'build')
      this.settlement.targetBuilding(this.selectedPerson, building);
    this.drawSettlement();
    this.inspectBuilding(building);
    return true;
  }
  demolishBuilding(id: string) {
    const building = this.settlement.buildings.find((b) => b.id === id);
    if (!building || !this.settlement.demolish(id)) return false;
    this.drawSettlement();
    this.drawPlacement();
    this.notifyPeople();
    this.hooks.site(building.x, building.y);
    this.hooks.settlement(this.settlement);
    this.hooks.population();
    this.hooks.message(
      building.kind === 'stable'
        ? 'Stáj byla zbourána a zvířata se vrátila do divočiny.'
        : 'Stavba byla zbourána.',
    );
    return true;
  }
  expandCorral(id: string) {
    if (!this.settlement.expandCorral(id)) return false;
    this.drawSettlement();
    this.drawPlacement();
    this.hooks.settlement(this.settlement);
    this.hooks.population();
    return true;
  }
  private syncReleasedAnimals() {
    if (!this.settlement.released.length) return;
    for (const animal of this.settlement.released.splice(0)) {
      this.world.objects.push(animal);
      this.wildlife.adopt(animal);
    }
    this.syncWildlifeArt();
    this.hooks.population();
  }
  releaseAnimal(buildingId: string, animalId: string) {
    if (!this.settlement.releaseAnimal(buildingId, animalId)) return false;
    this.syncStableAnimals(0);
    this.syncReleasedAnimals();
    this.drawSettlement();
    this.hooks.settlement(this.settlement);
    return true;
  }
  startPlacement(kind: Building['kind'] | null) {
    if (kind && this.settlement && !this.settlement.allowsBuilding(kind)) {
      this.hooks.message('Tuto stavbu odemkneš postupem v kampani.');
      return;
    }
    this.placementKind = kind;
    this.placementPreview?.clear();
    if (kind) this.inspectedTower = null;
    this.coverageKey = '';
    this.coverageRenderKey = '';
    this.towerCoverageArt?.clear();
    if (this.settlement) this.drawPlacement();
    this.hooks.placement?.(kind);
    this.game.canvas.style.cursor = kind ? 'crosshair' : '';
    this.hooks.hover(null);
  }
  private drawPlacement() {
    this.drawTowerBoundary();
    this.placementPreview.clear();
    const selected = this.settlement.buildings.find((b) => b.id === this.inspectedTower);
    const pointer = this.placementPointer
      ? this.cameras.main.getWorldPoint(this.placementPointer.x, this.placementPointer.y)
      : null;
    const hovered = this.placementKind === 'tower' && pointer ? toTile(pointer.x, pointer.y) : null;
    const center = this.wildlife.hostileAnimals
        ? null
        : (hovered ?? (!this.placementKind ? selected : null)),
      key = center ? `${center.x},${center.y}` : '';
    const zones = this.wildlife.hostileAnimals
        ? []
        : towerZones(this.settlement.buildings, this.people),
      zoom = this.cameras.main.zoom;
    if (center) zones.push({ id: 'tower-preview', x: center.x, y: center.y, radius: TOWER_RADIUS });
    const renderKey = center ? JSON.stringify([this.world.seed, key, zoom, zones]) : '';
    this.coverageKey = key;
    // Hide the old boundary inside the prospective union, so there are no interior lines.
    this.towerBoundaryArt.setVisible(!center);
    if (renderKey !== this.coverageRenderKey) {
      this.coverageRenderKey = renderKey;
      this.towerCoverageArt.clear();
      if (center) {
        this.towerCoverageArt.lineStyle(2 / zoom, 0xf9a33d, 0.95);
        for (const edge of towerPerimeter(this.world, zones)) {
          const a = toWorld(edge.a.x, edge.a.y),
            b = toWorld(edge.b.x, edge.b.y);
          this.towerCoverageArt.lineBetween(a.x, a.y, b.x, b.y);
        }
      }
    }
    if (!this.placementKind || !this.placementPointer) return;
    const point = this.cameras.main.getWorldPoint(this.placementPointer.x, this.placementPointer.y),
      tile = toTile(point.x, point.y);
    for (const cell of this.settlement.placementCells(this.placementKind, tile.x, tile.y)) {
      const p = toWorld(cell.x, cell.y),
        color = cell.valid ? 0x9bd06e : 0xf05e58;
      poly(
        this.placementPreview,
        [p.x, p.y - 19, p.x + 38, p.y, p.x, p.y + 19, p.x - 38, p.y],
        color,
        0.55,
      );
      this.placementPreview.lineStyle(2, color).strokePoints(
        [
          { x: p.x, y: p.y - 19 },
          { x: p.x + 38, y: p.y },
          { x: p.x, y: p.y + 19 },
          { x: p.x - 38, y: p.y },
        ],
        true,
      );
    }
  }
  private drawTowerBoundary() {
    const zones = this.wildlife.hostileAnimals
        ? []
        : towerZones(this.settlement.buildings, this.people),
      zoom = this.cameras.main.zoom;
    const key = JSON.stringify([this.world.seed, zoom, zones]);
    if (key === this.towerBoundaryKey) return;
    this.towerBoundaryKey = key;
    this.towerBoundaryArt.clear();
    if (!zones.length) return;
    this.towerBoundaryArt.lineStyle(2 / zoom, 0xf9a33d, 0.95);
    for (const edge of towerPerimeter(this.world, zones)) {
      const a = toWorld(edge.a.x, edge.a.y),
        b = toWorld(edge.b.x, edge.b.y);
      this.towerBoundaryArt.lineBetween(a.x, a.y, b.x, b.y);
    }
  }
  private drawSettlement() {
    const live = new Set(this.settlement.buildings.map((b) => b.id));
    for (const [id, art] of this.buildingArt)
      if (!live.has(id)) {
        art.destroy();
        this.stableGround.get(id)?.destroy();
        this.stableGround.delete(id);
        for (const fence of this.stableFences.get(id) ?? []) fence.destroy();
        this.stableFences.delete(id);
        this.stableSignatures.delete(id);
        this.buildingArt.delete(id);
        this.buildingLabels.get(id)?.destroy();
        this.buildingLabels.delete(id);
      }
    for (const b of this.settlement.buildings) {
      const stable = b.kind === 'stable',
        size = FOOTPRINTS[b.kind];
      const p = stable
        ? toWorld(b.x + 1.5, b.y + 1)
        : toWorld(b.x + (size - 1) / 2, b.y + (size - 1) / 2);
      let g = this.buildingArt.get(b.id);
      if (!g) {
        g = this.add.graphics({ x: p.x, y: p.y }).setDepth(p.y);
        this.buildingArt.set(b.id, g);
        this.buildingLabels.set(b.id, new BuildingLabel(this));
      }
      g.setScale(stable ? 1 : size).setDepth(p.y + (size - 1) * 20);
      const stages = Math.ceil(b.progress * 6);
      const top = stable
        ? b.progress <= 0
          ? 30
          : b.progress >= 1
            ? 184
            : Math.round(130 * b.progress + 25)
        : b.progress <= 0
          ? 20 * size + 4
          : b.kind === 'tower'
            ? b.progress >= 1
              ? 245
              : stages >= 5
                ? 190
                : stages * 31 + 30
            : houseArtHeight(b.progress);
      this.buildingLabels
        .get(b.id)!
        .updateBuilding(
          b,
          p.x,
          p.y -
            (b.kind === 'warehouse'
              ? warehouseArtHeight(b.progress)
              : b.kind === 'pantry'
                ? pantryArtHeight(b.progress)
                : b.kind === 'harbor'
                  ? harborArtHeight(b)
                  : b.kind === 'market'
                    ? marketArtHeight(b.progress)
                    : isFactory(b.kind) ||
                        b.kind === 'school' ||
                        b.kind === 'mine' ||
                        b.kind === 'herbalist'
                      ? factoryArtHeight(
                          b.kind === 'school' && b.upgraded ? 'academy' : b.kind,
                          b.progress,
                        )
                      : top) -
            12,
        );
      g.clear();
      if (stable) {
        this.drawStable(g, b);
        continue;
      }
      if (b.progress < 1) drawFoundation(g, size);
      if (b.kind === 'harbor') {
        drawHarbor(g, b);
        continue;
      }
      if (isFactory(b.kind) || b.kind === 'school' || b.kind === 'mine' || b.kind === 'herbalist') {
        drawFactory(g, b.kind === 'school' && b.upgraded ? 'academy' : b.kind, b.progress);
        continue;
      }
      if (b.kind === 'warehouse') {
        drawWarehouse(g, b.progress);
        continue;
      }
      if (b.kind === 'pantry') {
        drawPantry(g, b.progress);
        continue;
      }
      if (b.kind === 'market') {
        drawMarket(g, b.progress);
        continue;
      }
      if (b.kind === 'house') {
        drawHouse(g, b.progress);
        continue;
      }
      if (b.progress <= 0) continue;
      if (b.kind === 'tower') {
        drawTower(g, b.progress);
        continue;
      }
    }
    this.syncGroundItems();
    this.syncStableAnimals();
  }
  private drawStable(g: Phaser.GameObjects.Graphics, b: Building) {
    const signature = `${b.progress >= 1}:${b.corral?.length ?? 0}`;
    if (this.stableSignatures.get(b.id) !== signature) {
      this.stableSignatures.set(b.id, signature);
      let floor = this.stableGround.get(b.id);
      if (!floor) {
        floor = this.add.graphics().setDepth(-9997);
        this.stableGround.set(b.id, floor);
      }
      floor.clear();
      const water = new Set(wateringCells(b).map((c) => `${c.x},${c.y}`));
      for (const cell of [...stableBase(b.x, b.y), ...(b.corral ?? [])]) {
        const p = toWorld(cell.x, cell.y),
          wet = b.progress >= 1 && water.has(`${cell.x},${cell.y}`);
        poly(
          floor,
          [p.x, p.y - 20, p.x + 40, p.y, p.x, p.y + 20, p.x - 40, p.y],
          wet ? 0x72b5b3 : b.progress >= 1 ? 0x9ebd71 : 0x9a8a66,
          wet ? 1 : 0.75,
        );
        if (wet) {
          floor.lineStyle(1.5, 0xc9e7d2, 0.7);
          floor.lineBetween(p.x - 14, p.y - 3, p.x + 9, p.y - 1);
          floor.lineBetween(p.x - 3, p.y + 6, p.x + 17, p.y + 4);
        } else if (b.progress < 1) {
          floor.lineStyle(1, 0x7e7255, 0.6);
          floor.strokePoints(
            [
              { x: p.x, y: p.y - 19 },
              { x: p.x + 39, y: p.y },
              { x: p.x, y: p.y + 19 },
              { x: p.x - 39, y: p.y },
            ],
            true,
          );
        }
      }
      for (const fence of this.stableFences.get(b.id) ?? []) fence.destroy();
      const fences: Phaser.GameObjects.Graphics[] = [];
      if (b.progress >= 1)
        for (const edge of corralFenceEdges(b.corral ?? [])) {
          const a = toWorld(edge.a.x, edge.a.y),
            c = toWorld(edge.b.x, edge.b.y);
          const fence = this.add.graphics().setDepth((a.y + c.y) / 2 + 1);
          fences.push(fence);
          fence.lineStyle(3, 0x8a6a43);
          fence.lineBetween(a.x, a.y - 15, c.x, c.y - 15);
          fence.lineBetween(a.x, a.y - 6, c.x, c.y - 6);
          for (const post of [a, c]) {
            fence.fillStyle(0x6f5436);
            fence.fillRect(post.x - 2, post.y - 22, 4, 23);
            fence.fillStyle(0xb08a55);
            fence.fillRect(post.x - 1, post.y - 22, 2, 23);
          }
        }
      this.stableFences.set(b.id, fences);
    }
    drawStableShelter(g, b.progress);
  }
  private syncStableAnimals(dt = 0) {
    const live = new Set<string>();
    for (const b of this.settlement.buildings) {
      if (b.kind !== 'stable' || b.progress < 1) continue;
      const corral = this.settlement.corralSimulation(b);
      for (const agent of corral.sync()) {
        const animal = agent.object;
        live.add(animal.id);
        const previous = this.stableVisuals.get(animal.id);
        const visual = dt > 0 || !previous ? advanceAnimalVisual(agent, previous, dt) : previous;
        this.stableVisuals.set(animal.id, visual);
        const p = toWorld(animal.x, animal.y),
          art = animalTexture(animal, visual);
        let sprite = this.stableAnimals.get(animal.id);
        if (!sprite) {
          sprite = this.add.image(p.x, p.y, art.key, art.frame).setOrigin(0.5, 1);
          this.stableAnimals.set(animal.id, sprite);
        }
        const scale =
          0.55 +
          0.45 * Math.min(1, (animal.age ?? juvenileAge(animal.kind)) / juvenileAge(animal.kind));
        sprite
          .setTexture(art.key, art.frame)
          .setFlipX(art.flip)
          .setScale(scale)
          .setPosition(p.x, p.y + ANIMAL_GROUND_OFFSET * scale)
          .setDepth(p.y + 0.2)
          .setVisible(true);
        this.wading.apply(
          sprite,
          corral.world,
          animal,
          ANIMAL_GROUND_OFFSET,
          6,
          this.simulationTime,
        );
        const bubbleText = agent.hearts > 0 ? '♥' : agent.sleeping > 0 ? 'Zzz' : '';
        let bubble = this.stableBubbles.get(animal.id);
        if (bubbleText && !bubble) {
          bubble = this.add
            .text(0, 0, bubbleText, {
              fontFamily: 'Segoe UI',
              fontSize: '22px',
              color: '#f9a4ac',
              stroke: '#21423b',
              strokeThickness: 3,
            })
            .setOrigin(0.5, 1)
            .setDepth(9993);
          this.stableBubbles.set(animal.id, bubble);
        }
        if (bubble)
          bubble
            .setText(bubbleText)
            .setPosition(
              sprite.x,
              sprite.y -
                (sprite.height -
                  (sprite.frame.customData as { silhouetteTop: number }).silhouetteTop) *
                  scale -
                5,
            )
            .setVisible(!!bubbleText);
      }
    }
    for (const [id, sprite] of this.stableAnimals)
      if (!live.has(id)) {
        sprite.destroy();
        this.stableAnimals.delete(id);
        this.stableVisuals.delete(id);
        this.stableBubbles.get(id)?.destroy();
        this.stableBubbles.delete(id);
      }
  }
}

export function createGame(
  seed: number,
  hooks: MapHooks,
  options: GameOptions = { predators: true },
  save?: GameSave,
) {
  const scene = new IslandScene(seed, hooks, options, save);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#398c96',
    antialias: true,
    scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
    input: { activePointers: 3, touch: { capture: false } },
    scene,
    render: { roundPixels: false },
    audio: { noAudio: true },
    fps: { target: 30, limit: 30, min: 20 },
    banner: false,
  });
  return { game, scene };
}
