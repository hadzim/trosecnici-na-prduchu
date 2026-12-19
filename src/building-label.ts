import Phaser from 'phaser';
import { buildingName, constructionCost, constructionWork, type Building } from './definitions';

/** A map label anchored above the building, with one line per material. */
export class BuildingLabel extends Phaser.GameObjects.Container {
  private background: Phaser.GameObjects.Graphics;
  private title: Phaser.GameObjects.Text;
  private progress: Phaser.GameObjects.Text;
  private materials: {
    icon: Phaser.GameObjects.Image;
    count: Phaser.GameObjects.Text;
  }[];

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0);
    const style = { fontFamily: 'Segoe UI', fontSize: '17px', color: '#f0e2b2' };
    this.background = scene.add.graphics();
    this.title = scene.add.text(0, 0, '', style).setOrigin(0.5, 0);
    this.progress = scene.add.text(0, 0, '', style).setOrigin(0.5, 0);
    this.materials = Array.from({ length: 3 }, () => ({
      icon: scene.add.image(0, 0, 'material-wood').setOrigin(0, 0.5),
      count: scene.add.text(0, 0, '', style).setOrigin(0, 0.5),
    }));
    this.add([
      this.background,
      this.title,
      this.progress,
      ...this.materials.flatMap((row) => [row.icon, row.count]),
    ]);
    scene.add.existing(this);
    this.setDepth(9995);
  }

  updateBuilding(building: Building, x: number, y: number) {
    this.setPosition(x, y);
    const work = constructionWork(building);
    const waiting = work?.progress === 0;
    const buildingNow = !!work && work.progress > 0;
    const costs = Object.entries(constructionCost(building));
    const shipWork = !!work && work === building.ship;
    this.title.setText(
      shipWork
        ? 'Stavba velké lodi'
        : buildingName(building) + (building.upgrade ? ' · Vylepšení' : ''),
    );
    this.progress.setText(`${Math.round((work?.progress ?? 1) * 100)} %`).setVisible(buildingNow);
    for (const [index, row] of this.materials.entries()) {
      const cost = costs[index];
      row.count.setVisible(waiting && !!cost);
      row.icon.setVisible(waiting && !!cost);
      if (waiting && cost) {
        const [kind, needed] = cost;
        row.count.setText(`${work.materials[kind] ?? 0}/${needed}`);
        row.icon
          .setTexture(kind === 'wood' || kind === 'stone' ? `material-${kind}` : `item-${kind}`)
          .setDisplaySize(24, 24);
      }
    }
    const height = waiting ? 36 + costs.length * 26 : buildingNow ? 59 : 34;
    const width = Math.max(
      112,
      this.title.width + 24,
      ...this.materials.map((row) => row.count.width + 58),
    );
    this.background
      .clear()
      .fillStyle(0x173a3e, 0.94)
      .fillRoundedRect(-width / 2, -height, width, height, 6);
    this.title.setY(-height + 7);
    this.progress.setY(-height + 32);
    this.materials.forEach((row, i) => {
      const rowWidth = 24 + 7 + row.count.width,
        y = -height + 43 + i * 26;
      row.icon.setPosition(-rowWidth / 2, y);
      row.count.setPosition(-rowWidth / 2 + 31, y);
    });
  }
}
