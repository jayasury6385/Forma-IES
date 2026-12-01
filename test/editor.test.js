import { test } from "node:test";
import assert from "node:assert/strict";
import { useEditorStore, HISTORY_LIMIT } from "../src/store/useEditorStore.js";
import { validateProject, FIELDS } from "../src/editor/project.js";
import { snapObject } from "../src/editor/snap.js";
import { StaticCanvas, IText, Rect } from "fabric/node";

const state = useEditorStore.getState;
test("undo and redo restore exact snapshots, then a new edit discards the old future", async () => {
  state().commit({ width: 1080 }, "Create", true);
  state().commit({ width: 1280 }, "Resize");
  state().commit({ width: 1280 }, "Duplicate notification");
  assert.equal(state().entries.length, 2);
  let current;
  const restore = (value) => {
    current = value;
  };
  await state().undo(restore);
  assert.deepEqual(current, { width: 1080 });
  await state().redo(restore);
  assert.deepEqual(current, { width: 1280 });
  await state().undo(restore);
  state().commit({ width: 720 }, "New edit");
  assert.equal(await state().redo(restore), false);
  for (let width = 0; width < 100; width++) state().commit({ width }, "Resize");
  assert.equal(state().entries.length, HISTORY_LIMIT);
  assert.equal(state().cursor, HISTORY_LIMIT - 1);
});
test("a pending or failed restore cannot advance history twice", async () => {
  state().commit({ number: 1 }, "Start", true);
  state().commit({ number: 2 }, "Edit");
  let reject;
  const restore = new Promise((_, fail) => {
    reject = fail;
  });
  const moving = state().undo(() => restore);
  assert.equal(await state().undo(() => {}), false);
  reject(new Error("Invalid scene"));
  await assert.rejects(moving, /Invalid scene/);
  assert.equal(state().cursor, 1);
  assert.equal(state().busy, false);
});
test("versioned Fabric JSON restores text, transforms, layer identities and exact export size", async () => {
  const live = new StaticCanvas(null, {
    width: 320,
    height: 180,
    backgroundColor: "#f5f3eb",
  });
  const restored = new StaticCanvas(null, { width: 320, height: 180 });
  try {
    live.add(
      new IText("Sample", {
        id: "t",
        name: "Heading",
        angle: 20,
        left: 110,
        top: 70,
      }),
    );
    live.setZoom(0.45);
    const doc = validateProject({
      format: "forma",
      version: 1,
      title: "Test",
      width: 320,
      height: 180,
      scene: live.toObject(FIELDS),
    });
    await restored.loadFromJSON(JSON.stringify(doc.scene));
    assert.deepEqual(restored.toObject(FIELDS), doc.scene);
    for (const scale of [1, 2]) {
      const png = Buffer.from(
        restored.toDataURL({ format: "png", multiplier: scale }).split(",")[1],
        "base64",
      );
      assert.equal(png.readUInt32BE(16), 320 * scale);
      assert.equal(png.readUInt32BE(20), 180 * scale);
      const jpeg = restored.toDataURL({ format: "jpeg", multiplier: scale });
      assert.ok(jpeg.startsWith("data:image/jpeg;base64,/9j/"));
    }
    assert.throws(() => validateProject({ ...doc, width: -1 }));
    assert.throws(() => validateProject({ ...doc, version: 2 }));
    assert.throws(() =>
      validateProject({ ...doc, scene: { ...doc.scene, objects: [{}, {}] } }),
    );
  } finally {
    await live.dispose();
    await restored.dispose();
  }
});
test("snaps in artboard units to canvas center and adjacent object edges", async () => {
  const c = new StaticCanvas(null);
  try {
    const moving = new Rect({
      width: 20,
      height: 20,
      left: 102,
      top: 63,
      strokeWidth: 0,
    });
    const target = new Rect({
      width: 30,
      height: 20,
      left: 56,
      top: 40,
      strokeWidth: 0,
    });
    c.add(moving, target);
    const mock = {
      getObjects: () => c.getObjects(),
      getActiveObjects: () => [moving],
    };
    const guides = snapObject(mock, moving, { width: 200, height: 200 }, 1);
    assert.equal(guides.x, 100);
    assert.equal(moving.getCenterPoint().x, 100);
    moving.set({ left: 82, top: 40 });
    const edges = snapObject(mock, moving, { width: 200, height: 200 }, 1);
    assert.equal(edges.x, 71);
    assert.equal(moving.getBoundingRect().left, 71);
  } finally {
    await c.dispose();
  }
});
