import { Pattern, classRegistry } from "fabric";

const tau = Math.PI * 2;
const clamp = (x) => Math.max(0, Math.min(1, x));
const fract = (x) => x - Math.floor(x);
function hash(x, y) {
  let n = Math.imul(x + 13579, 374761393) + Math.imul(y + 11223, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y, cols, rows = cols) {
  const u = fract(x) * cols,
    v = fract(y) * rows,
    i = Math.floor(u),
    j = Math.floor(v);
  const fx = fract(u),
    fy = fract(v),
    a = fx * fx * (3 - 2 * fx),
    b = fy * fy * (3 - 2 * fy);
  const at = (dx, dy) => hash((i + dx) % cols, (j + dy) % rows);
  return (
    (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) +
    (at(0, 1) * (1 - a) + at(1, 1) * a) * b
  );
}
const wave = (t) => 0.5 + 0.5 * Math.cos(t * tau);
const vein = (t) => Math.exp(-38 * Math.abs(Math.sin(t * tau)));
function fracture(x, y) {
  const i = Math.floor(x * 7),
    j = Math.floor(y * 7);
  let nearest = 9,
    next = 9;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const a = (i + dx + 7) % 7,
        b = (j + dy + 7) % 7;
      const d =
        (i + dx + hash(a, b) - x * 7) ** 2 +
        (j + dy + hash(b, a + 9) - y * 7) ** 2;
      if (d < nearest) {
        next = nearest;
        nearest = d;
      } else next = Math.min(next, d);
    }
  return Math.exp(-14 * (next - nearest));
}
const metal = (x, y, n, g) =>
  0.08 +
  0.72 * wave(2 * y + 0.17 * Math.sin(tau * x)) ** 3 +
  0.13 * n +
  0.07 * g;
// Each field is periodic in both axes; palette stops encode its material response.
const recipes = {
  "Brushed Steel": [
    "333a44 697683 d2dbdf ffffff",
    (x, y, n, g) => metal(x, y, n, g) + 0.12 * noise(x, y, 3, 220),
  ],
  "Fire & Flames": [
    "390c22 931320 eb370c ff9817 ffff8d",
    (x, y, n) =>
      wave(y + 0.38 * noise(x, y, 9, 3) + 0.13 * Math.sin(tau * x * 9)) *
      (0.52 + 0.55 * n),
  ],
  "Snow-Capped Steel": [
    "202833 647385 a3bcc8 e7f7ff ffffff",
    (x, y, n, g) =>
      Math.cos(y * tau) > 0.65 - 0.6 * n
        ? 0.82 + 0.18 * g
        : 0.52 * metal(x, y, n, g),
  ],
  "Rusted Iron": [
    "252927 652d19 b35327 db945a 464541",
    (x, y, n, g) => n * 0.79 + 0.21 * g,
  ],
  "Molten Lava": [
    "141016 302126 7d2010 ff5807 fff28e",
    (x, y, n, g) => 0.12 * n + 0.07 * g + 0.87 * fracture(x, y),
  ],
  "Cracked Glacier Ice": [
    "197fa1 58c9dd b9eff3 ffffff",
    (x, y, n) => 0.48 * n + 0.57 * fracture(x, y),
  ],
  "24K Liquid Gold": ["64300b b97511 fbd660 fff7bf", metal],
  "Chrome Mirror": [
    "192738 936b50 e4ddc3 384456 92c4df ffffff",
    (x, y, n) => fract(y + 0.08 * Math.sin(tau * x) + 0.04 * n),
  ],
  "Cyberpunk Neon Plasma": [
    "180f48 632389 ff32c7 294baf 53fffa",
    (x, y, n) => wave(2 * x + 3 * y + 0.9 * n),
  ],
  "Camouflage Tactical": [
    "343631 596940 9a9769 b9aa79",
    (x, y, n) => Math.min(3, Math.floor(n * 4)) / 3,
  ],
  "Carbon Fiber Weave": [
    "111318 242a31 565b62",
    (x, y) => {
      const a = fract((x + y) * 12),
        b = fract((x - y) * 12);
      return a < 0.5 === b < 0.5 ? 0.7 * wave(2 * a) : 0.4 * wave(2 * b);
    },
  ],
  "Rose Gold Foil": [
    "6f3a39 c47b70 f4b8a3 fff0dd",
    (x, y, n, g) => metal(x, y, n, g) + 0.1 * noise(x, y, 48),
  ],
  "Emerald Jade": [
    "09392e 138569 65b69a d4f0c8",
    (x, y, n) => 0.64 * n + 0.47 * vein(x + 2 * y + n),
  ],
  "Electric Lightning": [
    "151439 36357d 637dff e7ffff",
    (x, y, n) => 0.2 * n + 0.86 * vein(x + 2 * y + n * 0.8),
  ],
  "Weathered Wood": [
    "452f26 8a5537 ba8759 dfba8d",
    (x, y, n, g) => 0.28 * n + 0.54 * wave(12 * y + 1.7 * n) + 0.17 * g,
  ],
  "White Carrara Marble": [
    "81838c b9bbc2 e2e1e2 fbfaf8",
    (x, y, n) => 0.81 + 0.18 * n - 0.76 * vein(2 * x + y + n),
  ],
  "Toxic Acid Slime": [
    "2e680f 6db30f aced19 e8ff75",
    (x, y, n) => 0.4 * n + 0.55 * wave(noise(x, y, 9) * 1.6),
  ],
  "Galaxy Nebula": [
    "0c102a 242758 59337d a65bb4 f9eaff",
    (x, y, n, g) => (g > 0.997 ? 1 : 0.82 * n * n),
  ],
  "Holographic Prism": [
    "ba9ce0 8ce4dd dbe8ff f6d9a4 eea8ca ba9ce0",
    (x, y, n) => fract(x + 2 * y + 0.18 * n),
  ],
  "Charred Ember Coal": [
    "111212 323133 54413a c94311 fd9e30",
    (x, y, n, g) => 0.22 * n + 0.12 * g + 0.67 * fracture(x, y) ** 2,
  ],
};
export const materials = Object.keys(recipes);
const tiles = new Map();
export function materialTile(name, size = 384) {
  const key = name + size;
  if (tiles.has(key)) return tiles.get(key);
  const [stops, field] = recipes[name];
  const palette = stops
    .split(" ")
    .map((hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  const tile = document.createElement("canvas");
  tile.width = tile.height = size;
  const ctx = tile.getContext("2d"),
    pixels = ctx.createImageData(size, size);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = i / size,
        y = j / size,
        n = 0.68 * noise(x, y, 5) + 0.32 * noise(x, y, 18);
      const p = clamp(field(x, y, n, hash(i, j))) * (palette.length - 1),
        a = Math.floor(p),
        b = Math.min(a + 1, palette.length - 1);
      for (let c = 0; c < 3; c++)
        pixels.data[(j * size + i) * 4 + c] =
          palette[a][c] + (p - a) * (palette[b][c] - palette[a][c]);
      pixels.data[(j * size + i) * 4 + 3] = 255;
    }
  ctx.putImageData(pixels, 0, 0);
  tiles.set(key, tile);
  return tile;
}
export class MaterialPattern extends Pattern {
  static type = "FormaMaterial";
  constructor(name, period = 96) {
    if (!materials.includes(name)) throw new Error("Unknown text material");
    const tile = materialTile(name);
    const scale = period / tile.width;
    super({
      source: tile,
      repeat: "repeat",
      patternTransform: [scale, 0, 0, scale, 0, 0],
    });
    this.material = name;
    this.period = period;
  }
  toObject() {
    return {
      type: MaterialPattern.type,
      material: this.material,
      period: this.period,
    };
  }
  static async fromObject(data) {
    return new MaterialPattern(data.material, data.period);
  }
}
classRegistry.setClass(MaterialPattern);
