import test from "node:test";
import assert from "node:assert/strict";
import { components, inpaint } from "../src/utils/posterDecomposer.js";
import { textShapes, variations } from "../src/data/textShapes.js";

test("shape catalog has 250 unique named layouts", () => {
  assert.equal(new Set(textShapes.map((s) => s.path)).size, 50);
  assert.equal(
    new Set(
      textShapes.flatMap((s) => Object.keys(variations).map((v) => s.name + v)),
    ).size,
    250,
  );
});
test("cutout labeling separates distant subjects and preserves diagonal connectivity", () => {
  const w = 12,
    h = 7,
    pixels = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < 3; y++)
    for (let x = 0; x < 3; x++) {
      for (const n of [y * w + x, (y + 3) * w + x + 3, (y + 2) * w + x + 9])
        pixels[n * 4 + 3] = 255;
    }
  const { parts } = components(pixels, w, h);
  assert.deepEqual(
    parts.map(({ width, height }) => [width, height]),
    [
      [6, 6],
      [3, 3],
    ],
  );
});
test("inpainting extends surrounding RGBA into a masked region without changing its boundary", () => {
  const pixels = new Uint8ClampedArray(25 * 4),
    mask = new Uint8Array(25);
  for (let n = 0; n < 25; n++) {
    mask[n] = n % 5 > 0 && n % 5 < 4 && n >= 5 && n < 20;
    pixels.set(mask[n] ? [0, 0, 0, 255] : [220, 150, 30, 180], 4 * n);
  }
  inpaint(pixels, mask, 5, 5);
  for (let n = 0; n < 25; n++)
    assert.deepEqual([...pixels.slice(4 * n, 4 * n + 4)], [220, 150, 30, 180]);
});
