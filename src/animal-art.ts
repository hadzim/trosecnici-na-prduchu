import Phaser from 'phaser';

type AnimalKind = 'sheep' | 'boar' | 'deer' | 'wolf' | 'bear' | 'tiger' | 'jaguar';
type Point = [number, number];

// Draw on a small, integer grid. Each art pixel becomes exactly 2×2 texture
// pixels; the rest of the island can keep its own rendering style.
class Pixels {
  readonly width = 64;
  readonly height = 60;
  readonly colors = new Uint32Array(this.width * this.height);

  dot(x: number, y: number, color: number) {
    if (x >= 0 && y >= 0 && x < this.width && y < this.height) this.colors[y * this.width + x] = color;
  }
  rect(x: number, y: number, width: number, height: number, color: number) {
    for (let row = y; row < y + height; row++) for (let col = x; col < x + width; col++) this.dot(col, row, color);
  }
  oval(x: number, y: number, rx: number, ry: number, color: number) {
    for (let row = Math.ceil(y - ry); row <= y + ry; row++) for (let col = Math.ceil(x - rx); col <= x + rx; col++) {
      if (((col - x) / rx) ** 2 + ((row - y) / ry) ** 2 <= 1) this.dot(col, row, color);
    }
  }
  line(from: Point, to: Point, color: number, width = 1) {
    const steps = Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]));
    for (let i = 0; i <= steps; i++) {
      const ratio = steps ? i / steps : 0;
      this.rect(Math.round(from[0] + (to[0] - from[0]) * ratio), Math.round(from[1] + (to[1] - from[1]) * ratio), width, width, color);
    }
  }
  polygon(points: Point[], color: number) {
    const ys = points.map(p => p[1]), xs = points.map(p => p[0]);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) for (let x = Math.min(...xs); x <= Math.max(...xs); x++) {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ax, ay] = points[i], [bx, by] = points[j];
        if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
      }
      if (inside) this.dot(x, y, color);
    }
  }
}

const ink = 0x403e40, cream = 0xf6e8cd, light = 0xfff6df;

function eye(p: Pixels, x: number, y: number, feline = false) {
  p.rect(x - 1, y - 1, 4, 4, ink);
  p.rect(x, y, 2, 2, feline ? 0xe7be63 : 0x201e29);
  p.dot(x, y - 1, light);
}

function hoof(p: Pixels, x: number, y: number, fur: number, dark: number, long = false) {
  p.polygon([[x, y], [x + 4, y], [x + 3, y + 5], [x + 2, y + (long ? 13 : 7)], [x - 1, y + (long ? 13 : 7)]], fur);
  p.rect(x - 1, y + (long ? 12 : 6), 4, 2, dark);
}

function sheep(p: Pixels, ram: boolean) {
  // Far legs, round tufts of fleece, then the two nearer legs.
  hoof(p, 20, 45, 0x797470, ink); hoof(p, 38, 44, 0x797470, ink);
  p.oval(12, 39, 3, 4, 0xd7d3b9);
  p.oval(27, 38, 16, 10, 0xc3bfa8);
  for (const [x, y, r] of [[15, 36, 5], [18, 30, 5], [26, 29, 6], [34, 30, 6], [39, 34, 5], [17, 41, 5], [25, 43, 6], [33, 42, 6]]) p.oval(x, y, r, r, 0xeee7d0);
  for (const [x, y] of [[18, 32], [26, 30], [34, 32], [21, 39], [30, 38]]) {
    p.oval(x, y, 3, 2, light); p.line([x - 2, y + 3], [x, y + 4], 0xd7d1b9);
  }
  hoof(p, 16, 46, 0xa39a84, ink); hoof(p, 34, 46, 0xa39a84, ink);
  p.oval(44, 36, 6, 8, 0x615e58);
  p.oval(46, 34, 4, 5, 0x807b6b);
  p.polygon([[39, 30], [35, 29], [36, 33], [41, 34]], 0x8e8477);
  p.polygon([[48, 30], [53, 29], [52, 33], [48, 34]], 0x8e8477);
  p.oval(48, 41, 4, 3, 0x494b48); p.dot(50, 41, ink);
  eye(p, 46, 35);
  if (ram) {
    p.oval(39, 32, 4, 5, 0xa6875b); p.oval(39, 32, 2, 3, 0xd9bf88);
    p.rect(39, 30, 2, 4, 0x7d684f); p.dot(38, 29, light);
  } else {
    p.oval(43, 29, 4, 2, light);
  }
}

function deer(p: Pixels, antlers: boolean) {
  hoof(p, 21, 43, 0x87634c, ink, true); hoof(p, 39, 42, 0x87634c, ink, true);
  p.polygon([[12, 33], [8, 29], [9, 36], [14, 38]], cream);
  p.oval(27, 36, 16, 9, 0xa66b44);
  p.oval(25, 33, 13, 6, 0xc28b58);
  p.oval(23, 31, 8, 3, 0xdba46a);
  p.oval(28, 41, 10, 3, 0xe2c393);
  p.polygon([[34, 39], [36, 25], [39, 19], [45, 22], [44, 35], [42, 43]], 0xbd8253);
  p.polygon([[41, 25], [44, 25], [43, 38], [40, 42], [39, 36]], cream);
  hoof(p, 15, 45, 0xbc885b, ink, true); hoof(p, 35, 45, 0xbc885b, ink, true);
  p.polygon([[39, 21], [34, 15], [33, 19], [37, 24]], 0xbd8253);
  p.line([35, 18], [37, 21], 0xf0c9a2);
  p.polygon([[43, 20], [48, 13], [50, 15], [48, 22]], 0xc99365);
  p.line([48, 16], [46, 20], 0xf0c9a2);
  p.oval(44, 24, 7, 5, 0xd39b69);
  p.polygon([[46, 24], [54, 27], [54, 30], [48, 30], [43, 27]], 0xc99365);
  p.line([49, 30], [53, 30], cream); p.rect(53, 27, 3, 2, ink);
  eye(p, 46, 24);
  if (antlers) {
    for (const offset of [0, 7]) {
      p.line([39 + offset, 19], [37 + offset, 7], 0x776047, 2);
      p.line([38 + offset, 13], [33 + offset, 9], 0x776047, 2);
      p.line([37 + offset, 10], [40 + offset, 5], 0x776047);
      p.line([34 + offset, 10], [33 + offset, 6], 0x776047);
      p.line([37 + offset, 7], [36 + offset, 3], 0xab8961);
      p.dot(40 + offset, 5, 0xd0b381);
    }
  }
  for (const [x, y] of [[18, 34], [24, 32], [29, 34]]) p.rect(x, y, 2, 1, 0xe6b980);
}

function boar(p: Pixels) {
  hoof(p, 19, 45, 0x605447, ink); hoof(p, 41, 45, 0x605447, ink);
  p.line([12, 37], [7, 35], 0x76604d, 2); p.line([7, 35], [7, 32], 0x76604d);
  p.oval(27, 37, 17, 11, 0x78604c);
  p.polygon([[14, 33], [15, 28], [19, 29], [21, 25], [24, 28], [26, 25], [30, 29], [33, 28], [39, 33]], 0x5b4c42);
  p.oval(23, 35, 10, 5, 0x92755a);
  p.oval(33, 42, 10, 5, 0x665345);
  hoof(p, 15, 46, 0x8e6e52, ink); hoof(p, 36, 47, 0x8e6e52, ink);
  p.polygon([[37, 39], [39, 28], [45, 27], [51, 35], [55, 39], [53, 44], [43, 44]], 0x977659);
  p.polygon([[40, 30], [37, 22], [43, 25], [45, 30]], 0x76604d);
  p.polygon([[45, 28], [47, 22], [51, 25], [49, 32]], 0x76604d);
  p.line([40, 26], [42, 29], 0xbf9a84);
  p.oval(54, 41, 4, 3, 0xc3987b);
  p.dot(55, 40, 0x685447); p.dot(55, 42, 0x685447);
  p.polygon([[48, 43], [48, 38], [46, 43], [46, 45]], cream);
  eye(p, 47, 35);
  for (const [x, y] of [[17, 35], [23, 37], [29, 34], [33, 38]]) p.line([x, y], [x + 1, y + 2], 0xad8a65);
}

function paw(p: Pixels, x: number, y: number, fur: number, dark: number, near = false) {
  p.polygon([[x, y], [x + 5, y], [x + 4, y + 5], [x + 2, y + 8], [x + 4, y + 11], [x - 1, y + 11], [x - 2, y + 6]], fur);
  p.oval(x + 2, y + 11, 4, 2, fur); p.line([x + 1, y + 12], [x + 5, y + 12], dark);
  if (near) p.dot(x + 3, y + 11, cream);
}

function carnivore(p: Pixels, kind: 'wolf' | 'bear' | 'tiger' | 'jaguar') {
  const wolf = kind === 'wolf', bear = kind === 'bear', tiger = kind === 'tiger';
  const fur = bear ? 0x896044 : wolf ? 0x8d9ba4 : tiger ? 0xe69b46 : 0xd9b15b;
  const dark = bear ? 0x5d4437 : wolf ? 0x596a7b : tiger ? 0xb96c36 : 0xa77b3f;
  const highlight = bear ? 0xb08558 : wolf ? 0xbac7c7 : tiger ? 0xf6be64 : 0xf0cf7d;
  if (wolf) {
    p.polygon([[17, 36], [10, 35], [5, 30], [5, 36], [8, 42], [15, 45], [20, 42]], dark);
    p.polygon([[15, 36], [9, 36], [6, 33], [10, 40], [16, 42]], highlight);
  } else if (!bear) {
    p.line([17, 38], [8, 36], fur, 3); p.line([8, 36], [5, 31], fur, 3);
    p.line([5, 31], [6, 25], fur, 2); p.line([6, 25], [9, 24], dark, 2);
    p.line([9, 36], [8, 34], ink, 2);
  }
  paw(p, 23, 42, dark, ink); paw(p, 44, 40, dark, ink);
  p.oval(29, bear ? 35 : 37, bear ? 19 : 17, bear ? 14 : 9, dark);
  p.oval(29, bear ? 32 : 34, bear ? 17 : 15, bear ? 11 : 6, fur);
  p.oval(25, bear ? 28 : 32, bear ? 11 : 10, 4, highlight);
  if (!bear) {
    p.oval(35, 41, 10, 4, cream);
    p.oval(43, 34, 7, 8, fur);
  }
  paw(p, bear ? 16 : 17, 44, fur, dark, true); paw(p, 39, 44, fur, dark, true);
  if (bear) {
    p.oval(42, 21, 4, 4, dark); p.oval(53, 23, 4, 4, dark);
    p.oval(42, 21, 2, 2, 0xbf9270); p.oval(53, 23, 2, 2, 0xbf9270);
    p.oval(47, 31, 10, 10, fur); p.oval(47, 28, 7, 5, highlight);
    p.oval(53, 36, 7, 5, 0xc2a17b); p.oval(57, 34, 3, 2, ink);
    p.line([56, 37], [54, 39], dark); eye(p, 50, 29);
    p.line([15, 35], [17, 39], highlight); p.line([29, 37], [30, 41], highlight);
    return;
  }
  if (wolf) {
    p.polygon([[36, 34], [38, 21], [40, 15], [45, 23], [50, 17], [52, 27], [49, 37], [44, 40]], fur);
    p.polygon([[38, 31], [33, 34], [37, 35], [34, 38], [39, 39], [42, 42], [45, 34]], highlight);
    p.line([40, 20], [41, 24], 0xc79d94, 2); p.line([49, 22], [49, 26], 0xc79d94);
    p.polygon([[46, 29], [57, 32], [59, 35], [55, 38], [47, 37]], cream);
    p.rect(57, 33, 3, 2, ink); p.line([53, 37], [57, 36], dark);
    p.line([40, 27], [46, 28], dark); eye(p, 48, 29);
  } else {
    p.oval(41, 25, 3, 4, ink); p.oval(51, 25, 3, 4, ink);
    p.dot(41, 24, cream); p.dot(51, 24, cream);
    p.oval(46, 32, 9, 8, fur); p.oval(47, 30, 6, 4, highlight);
    p.oval(45, 37, 4, 3, cream); p.oval(51, 37, 4, 3, cream);
    p.polygon([[48, 35], [51, 35], [49, 37]], 0x75514a);
    p.line([49, 38], [50, 39], ink); eye(p, 43, 31, true); eye(p, 51, 31, true);
    if (tiger) {
      for (const [x, y] of [[18, 32], [25, 30], [32, 31]]) {
        p.polygon([[x, y], [x + 3, y], [x + 2, y + 7], [x + 4, y + 10], [x, y + 8]], ink);
      }
      p.line([39, 32], [41, 34], ink, 2); p.line([53, 32], [55, 34], ink, 2);
      p.line([45, 26], [47, 28], ink, 2);
      p.line([18, 48], [21, 49], ink); p.line([40, 47], [43, 48], ink);
    } else {
      for (const [x, y] of [[16, 36], [23, 31], [25, 39], [33, 33], [36, 39]]) {
        p.oval(x, y, 2, 2, ink); p.dot(x, y, dark);
      }
      for (const [x, y] of [[40, 29], [47, 26], [54, 30], [18, 48], [41, 47]]) p.dot(x, y, ink);
    }
  }
}

function makeTexture(scene: Phaser.Scene, key: string, pixels: Pixels, variant: number) {
  const texture = scene.textures.createCanvas(key, 160, 172)!;
  const context = texture.context, data = context.createImageData(160, 172);
  const put = (x: number, y: number, color: number, alpha = 255) => {
    const warmth = variant === 1 ? 5 : variant === 2 ? -5 : 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const i = ((29 + y * 2 + dy) * 160 + 16 + x * 2 + dx) * 4;
      data.data[i] = Math.max(0, Math.min(255, (color >> 16) + warmth));
      data.data[i + 1] = (color >> 8) & 255;
      data.data[i + 2] = Math.max(0, Math.min(255, (color & 255) - warmth));
      data.data[i + 3] = alpha;
    }
  };
  // A quiet pixel shadow anchors the feet without a hard outline.
  for (let y = 52; y < 60; y++) for (let x = 7; x < 60; x++) {
    if (((x - 32) / 25) ** 2 + ((y - 56) / 3) ** 2 < 1) put(x, y, 0x244a38, 38);
  }
  for (let y = 1; y < pixels.height - 1; y++) for (let x = 1; x < pixels.width - 1; x++) {
    const i = y * pixels.width + x, color = pixels.colors[i];
    if (color) put(x, y, color);
    else if ([i - 1, i + 1, i - pixels.width, i + pixels.width].some(n => pixels.colors[n])) put(x, y, ink);
  }
  context.putImageData(data, 0, 0);
  const firstPixel = pixels.colors.findIndex(color => color !== 0);
  texture.customData = { silhouetteTop: 29 + (Math.floor(firstPixel / pixels.width) - 1) * 2 };
  texture.refresh();
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

export function createAnimalTextures(scene: Phaser.Scene) {
  const kinds: AnimalKind[] = ['sheep', 'boar', 'deer', 'wolf', 'bear', 'tiger', 'jaguar'];
  for (const kind of kinds) for (let variant = 0; variant < 3; variant++) {
    const pixels = new Pixels();
    if (kind === 'sheep') sheep(pixels, false);
    else if (kind === 'deer') deer(pixels, true);
    else if (kind === 'boar') boar(pixels);
    else carnivore(pixels, kind);
    makeTexture(scene, `${kind}-${variant}`, pixels, variant);
    if (kind === 'deer' || kind === 'sheep') {
      const alternate = new Pixels();
      if (kind === 'deer') deer(alternate, false); else sheep(alternate, true);
      makeTexture(scene, `${kind === 'deer' ? 'deer-female' : 'sheep-male'}-${variant}`, alternate, variant);
    }
  }
}
