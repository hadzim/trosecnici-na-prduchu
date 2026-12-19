import Phaser from 'phaser';
import { BUILDING_NAMES, constructionCost, constructionWork, type Building } from './definitions';

/** A map label anchored above the building, with one line per material. */
export class BuildingLabel extends Phaser.GameObjects.Container {
  private background: Phaser.GameObjects.Graphics;
  private title: Phaser.GameObjects.Text;
  private progress: Phaser.GameObjects.Text;
  private materials: {
    kind: 'wood' | 'stone';
    icon: Phaser.GameObjects.Image;
    count: Phaser.GameObjects.Text;
  }[];

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0);
    const style = { fontFamily: 'Segoe UI', fontSize: '17px', color: '#f0e2b2' };
    this.background = scene.add.graphics();
    this.title = scene.add.text(0, 0, '', style).setOrigin(0.5, 0);
    this.progress = scene.add.text(0, 0, '', style).setOrigin(0.5, 0);
    this.materials = (['wood', 'stone'] as const).map((kind) => ({
      kind,
      icon: scene.add.image(0, 0, `material-${kind}`).setOrigin(0, 0.5),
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
    const costs = constructionCost(building);
    this.title.setText(BUILDING_NAMES[building.kind] + (building.upgrade ? ' · Vylepšení' : ''));
    this.progress.setText(`${Math.round((work?.progress ?? 1) * 100)} %`).setVisible(buildingNow);
    for (const row of this.materials) {
      row.count.setText(`${work?.materials[row.kind] ?? 0}/${costs[row.kind]}`).setVisible(waiting);
      row.icon.setVisible(waiting);
    }
    const height = waiting ? 88 : buildingNow ? 59 : 34;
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
