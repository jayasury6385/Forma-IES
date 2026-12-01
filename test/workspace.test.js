import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { getEnv as nodeEnv } from "fabric/node";
import { setEnv, config } from "fabric";
import { templates } from "../src/editor/templates.js";
import { validateProject, LOCAL_KEY } from "../src/editor/project.js";

test("mounted workspace shares one canvas across assets, inspector, project history and export", async () => {
  const env = nodeEnv();
  setEnv(env);
  config.enableGLFiltering = false;
  globalThis.window = env.window;
  globalThis.document = env.document;
  globalThis.FileReader = env.window.FileReader;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const storage = new Map([[LOCAL_KEY, JSON.stringify(templates[0].project)]]);
  globalThis.localStorage = {
    getItem: (k) => storage.get(k) || null,
    setItem: (k, v) => storage.set(k, v),
  };
  const { act, createElement } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const directory = await mkdtemp(resolve(".test-workspace-"));
  const mount = document.createElement("div");
  document.body.append(mount);
  const root = createRoot(mount);
  try {
    const entry = join(directory, "entry.js");
    await writeFile(
      entry,
      "export {default as App} from '../src/App.jsx';export {useEditorStore as store} from '../src/store/useEditorStore.js';",
    );
    await build({
      logLevel: "silent",
      build: {
        ssr: entry,
        outDir: join(directory, "build"),
        emptyOutDir: true,
        rolldownOptions: { output: { codeSplitting: false } },
      },
    });
    const { App, store } = await import(
      pathToFileURL(join(directory, "build/entry.js"))
    );
    await act(async () => {
      root.render(createElement(App));
    });
    const { canvas, commands, execute } = store.getState();
    assert.ok(canvas && commands);
    const run = async (name, ...args) =>
      act(async () => {
        await execute(name, ...args);
      });
    const click = async (label, role = "button") => {
      const target = [...mount.querySelectorAll(role)].find(
        (n) =>
          n.textContent.trim() === label ||
          n.getAttribute("aria-label") === label,
      );
      assert.ok(target, "Missing control " + label);
      await act(async () => target.click());
    };
    await click("Text", "[role=tab]");
    await click("Heading");
    assert.equal(canvas.getActiveObject().text, "Heading");
    assert.ok(mount.querySelector('select option[value="Poppins"]'));
    await click("Bold");
    await click("Underline");
    assert.equal(canvas.getActiveObject().underline, true);
    await click("Lock selection");
    const count = canvas.size();
    await run("removeSelected");
    assert.equal(canvas.size(), count);
    await click("Unlock selection");
    for (const label of ["Editorial", "Modern", "Monograph"]) {
      await click("Add " + label + " combination");
      assert.equal(canvas.getActiveObjects().length, 2);
      await run("removeSelected");
    }
    await run("select", canvas.getObjects().at(-1).id);
    await run("shadow", { color: "#262323", blur: 9, offsetX: 4, offsetY: 6 });
    assert.equal(canvas.getActiveObject().shadow.blur, 9);
    await run("order", "bottom");
    assert.equal(canvas.getObjects()[0], canvas.getActiveObject());
    await run("order", "front");
    assert.equal(canvas.getObjects().at(-1), canvas.getActiveObject());
    await click("Elements", "[role=tab]");
    for (const shape of ["Rectangle", "Circle", "Triangle", "Star", "Line"])
      await click(shape);
    await run("gradient", "#ff5533", "#6655ff", "horizontal");
    const styled = commands.document();
    validateProject(styled);
    await run("duplicate");
    assert.equal(canvas.size(), count + 6);
    await run("travel", "undo");
    assert.equal(canvas.size(), count + 5);
    assert.equal(typeof canvas.backgroundColor.toLive, "function");
    for (const t of templates) {
      await run("applyTemplate", t.project);
      assert.equal(store.getState().title, t.project.title);
      assert.equal(canvas.size(), t.project.scene.objects.length);
    }
    await run("travel", "undo");
    assert.equal(store.getState().title, templates[2].project.title);
    await run("load", styled);
    assert.equal(canvas.size(), count + 5);
    const imageCanvas = document.createElement("canvas");
    imageCanvas.width = 50;
    imageCanvas.height = 25;
    const imageFile = new window.File(
      [Buffer.from(imageCanvas.toDataURL("image/png").split(",")[1], "base64")],
      "photo.png",
      { type: "image/png" },
    );
    await click("Uploads", "[role=tab]");
    const input = mount.querySelector(
      'input[accept="image/png,image/jpeg,image/webp"]',
    );
    Object.defineProperty(input, "files", {
      value: [imageFile],
      configurable: true,
    });
    async function settle() {
      for (let i = 0; i < 80 && store.getState().busy; i++)
        await new Promise((r) => setTimeout(r, 10));
      assert.equal(store.getState().busy, false);
    }
    await act(async () => {
      input.dispatchEvent(new window.Event("change", { bubbles: true }));
      await settle();
    });
    assert.equal(canvas.getActiveObject().name, "photo.png");
    const beforeDrop = canvas.size(),
      drop = new window.MouseEvent("drop", {
        bubbles: true,
        clientX: 10,
        clientY: 15,
      });
    Object.defineProperty(drop, "dataTransfer", {
      value: { files: [imageFile], types: ["Files"] },
    });
    await act(async () => {
      mount.querySelector(".viewport").dispatchEvent(drop);
      await settle();
    });
    assert.equal(canvas.size(), beforeDrop + 1);
    await click("Flip horizontal");
    await run("imageFilter", "brightness", 0.2);
    await run("imageFilter", "contrast", 0.3);
    await run("imageFilter", "saturation", -0.5);
    const imageDoc = commands.document();
    await run("load", imageDoc);
    assert.equal(canvas.getObjects().at(-1).filters.length, 3);
    assert.equal(canvas.getObjects().at(-1).flipX, true);
    const png = Buffer.from(
      (await commands.bitmap("png", 2)).split(",")[1],
      "base64",
    );
    assert.equal(png.readUInt32BE(16), imageDoc.width * 2);
    assert.equal(png.readUInt32BE(20), imageDoc.height * 2);
  } finally {
    await act(async () => root.unmount());
    mount.remove();
    await rm(directory, { recursive: true, force: true });
  }
});
