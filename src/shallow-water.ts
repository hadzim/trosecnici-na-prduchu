import Phaser from 'phaser';
import type { Cell } from './settlers';
import { toWorld, type World } from './world';

/** Blend neighbouring tile centres so entering and leaving water does not pop. */
export function shallowWaterDepth(world: World, { x, y }: Cell) {
  const left = Math.floor(x),
    top = Math.floor(y),
    u = x - left,
    v = y - top;
  const wet = (dx: number, dy: number) =>
    world.tileAt(left + dx, top + dy)?.terrain === 'shallows' ? 1 : 0;
  return (
    wet(0, 0) * (1 - u) * (1 - v) +
    wet(1, 0) * u * (1 - v) +
    wet(0, 1) * (1 - u) * v +
    wet(1, 1) * u * v
  );
}

type Image = Phaser.GameObjects.Image;
interface Waterline {
  ripple: Phaser.GameObjects.Graphics;
  bottom: number;
}

export class ShallowWaterEffect {
  private waterlines = new Map<Image, Waterline>();

  /** Apply after positioning the body; all measurements are in texture pixels. */
  apply(sprite: Image, world: World, cell: Cell, groundOffset: number, immersion = 8, time = 0) {
    const depth = shallowWaterDepth(world, cell);
    let waterline = this.waterlines.get(sprite);
    if (depth <= 0.001) {
      if (sprite.isCropped) sprite.setCrop();
      if (waterline) {
        waterline.ripple.setVisible(false);
        waterline.bottom = Infinity;
      }
      return 0;
    }
    const sink = immersion * depth * sprite.scaleY;
    sprite.y += sink;
    const bottom = sprite.height - depth * (groundOffset + immersion);
    sprite.setCrop(0, 0, sprite.width, bottom);
    if (!waterline) {
      const ripple = sprite.scene.add.graphics();
      ripple.lineStyle(1.5, 0xc0e5d7, 0.6);
      ripple.strokeEllipse(0, 0, 43, 10);
      ripple.lineStyle(1, 0xe2f3df, 0.35);
      ripple.lineBetween(-17, 5, -8, 7);
      ripple.lineBetween(9, -6, 18, -4);
      waterline = { ripple, bottom };
      this.waterlines.set(sprite, waterline);
      sprite.once(Phaser.GameObjects.Events.DESTROY, () => {
        this.waterlines.get(sprite)?.ripple.destroy();
        this.waterlines.delete(sprite);
      });
    }
    waterline.bottom = bottom;
    const ground = toWorld(cell.x, cell.y),
      pulse = 1 + Math.sin(time * 2.5 + cell.x + cell.y) * 0.04;
    waterline.ripple
      .setPosition(sprite.x, sprite.y - (sprite.height - bottom) * sprite.scaleY)
      .setScale(sprite.scaleX * pulse, sprite.scaleY)
      .setDepth(ground.y + 0.1)
      .setAlpha(depth)
      .setVisible(sprite.visible);
    return sink;
  }

  /** Hidden legs must not remain clickable below the waterline. */
  isAboveWater(sprite: Image, textureY: number) {
    return textureY < (this.waterlines.get(sprite)?.bottom ?? Infinity);
  }
}
