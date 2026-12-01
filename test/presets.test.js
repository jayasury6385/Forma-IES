import test from "node:test";
import assert from "node:assert/strict";
import { setEnv, FabricImage, StaticCanvas, IText, config } from "fabric";
import { getEnv } from "fabric/node";
import {
  applyImageEffect,
  applyTextEffect,
  setCorners,
  cornerRadius,
} from "../src/editor/effects.js";
import {
  canvasPresets,
  premiumPalette,
  imageEffects,
  textEffects,
} from "../src/data/presets.js";
import { normal, premium } from "../src/data/fonts.js";
import { FIELDS } from "../src/editor/project.js";

test("editor catalogs contain 100 unique fonts, 14 named sizes and 10 palette options", () => {
  assert.equal(premium.length, 40);
  assert.equal(normal.length, 60);
  assert.equal(new Set([...premium, ...normal]).size, 100);
  assert.equal(canvasPresets.length, 14);
  assert.equal(premiumPalette.length, 10);
  assert.equal(premiumPalette.filter((p) => p.colors.length === 1).length, 2);
});

test("all image presets produce distinct pixels while preserving alpha and round-trip through Fabric JSON", async () => {
  setEnv(getEnv());
  config.enableGLFiltering = false;
  const element = getEnv().document.createElement("canvas");
  element.width = 64;
  element.height = 48;
  const ctx = element.getContext("2d");
  ctx.fillStyle = "#c27e51";
  ctx.fillRect(0, 0, 64, 48);
  ctx.fillStyle = "#337a9a";
  ctx.fillRect(16, 12, 30, 20);
  ctx.clearRect(0, 0, 2, 2);
  const image = await FabricImage.fromURL(element.toDataURL());
  const scene = new StaticCanvas(null, { width: 64, height: 48 });
  const restored = new StaticCanvas(null, { width: 64, height: 48 });
  image.set({ originX: "left", originY: "top", left: 0, top: 0 });
  scene.add(image);
  const images = new Set();
  try {
    for (const preset of imageEffects) {
      applyImageEffect(image, preset);
      const png = scene.toDataURL();
      images.add(png);
      await restored.loadFromJSON(scene.toObject(FIELDS));
      assert.equal(restored.toDataURL(), png);
      restored.renderAll();
      assert.equal(restored.getContext().getImageData(0, 0, 1, 1).data[3], 0);
    }
    assert.equal(images.size, 7);
    setCorners(image, 12);
    await restored.loadFromJSON(scene.toObject(FIELDS));
    assert.equal(cornerRadius(restored.item(0)), 12);
    restored.renderAll();
    assert.ok(restored.getContext().getImageData(1, 2, 1, 1).data[3] < 10);
    setCorners(image, 0);
    assert.equal(cornerRadius(image), 0);
  } finally {
    await scene.dispose();
    await restored.dispose();
  }
});

test("six heading effects preserve their editable styles and rendered appearance after reopening", async () => {
  setEnv(getEnv());
  const scene = new StaticCanvas(null, { width: 270, height: 110 }),
    restored = new StaticCanvas(null, { width: 270, height: 110 });
  const obj = new IText("Forma", {
    fontSize: 64,
    originX: "left",
    originY: "top",
    left: 12,
    top: 8,
  });
  scene.add(obj);
  const pngs = new Set();
  try {
    for (const effect of textEffects) {
      applyTextEffect(obj, effect);
      const png = scene.toDataURL();
      pngs.add(png);
      await restored.loadFromJSON(scene.toObject(FIELDS));
      const copy = restored.item(0);
      assert.equal(copy.text, "Forma");
      assert.deepEqual(copy.toObject(), obj.toObject());
      scene.renderAll();
      restored.renderAll();
      const a = scene.getContext().getImageData(0, 0, 270, 110).data,
        b = restored.getContext().getImageData(0, 0, 270, 110).data;
      // Rebuilding a Fabric glyph cache can shift subpixel antialiasing.
      let delta = 0;
      for (let i = 0; i < a.length; i += 4) {
        delta += Math.abs(a[i + 3] - b[i + 3]);
        for (let c = 0; c < 3; c++)
          delta += Math.abs(a[i + c] * a[i + 3] - b[i + c] * b[i + 3]) / 255;
      }
      assert.ok(delta / (255 * a.length) < 0.01, effect.name);
    }
    assert.equal(pngs.size, 6);
  } finally {
    await scene.dispose();
    await restored.dispose();
  }
});
