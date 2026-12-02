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
  // jsdom provides dialog elements but does not implement their native modal methods.
  env.window.HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  env.window.HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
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
    async function inputValue(input, value) {
      await act(async () => {
        Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          "value",
        ).set.call(input, value);
        input.dispatchEvent(new window.Event("input", { bubbles: true }));
      });
    }
    const viewport = mount.querySelector(".viewport");
    Object.defineProperties(viewport, {
      clientWidth: { value: 920 },
      clientHeight: { value: 800 },
    });
    await click("Resize canvas");
    await inputValue(
      mount.querySelector('input[aria-label="Search canvas sizes"]'),
      "3508",
    );
    assert.equal(mount.querySelectorAll(".size-option").length, 1);
    await act(async () => mount.querySelector(".size-option").click());
    assert.deepEqual(store.getState().size, { width: 2480, height: 3508 });
    assert.ok(Math.abs(store.getState().zoom - 644 / 3508) < 1e-6);
    await click("Resize canvas");
    await click("Lock aspect ratio");
    const [w, h] = mount.querySelectorAll(".custom-dims input");
    await inputValue(w, "1240");
    assert.equal(h.value, "1754");
    await click("Apply custom size");
    assert.deepEqual(store.getState().size, { width: 1240, height: 1754 });
    await run("travel", "undo");
    assert.equal(store.getState().presetName, "Poster A4");
    await run("travel", "undo");
    await click("Text", "[role=tab]");
    await click("Heading");
    assert.equal(canvas.getActiveObject().text, "Heading");
    assert.equal(
      document.head.querySelectorAll('link[href*="fonts.googleapis.com"]')
        .length,
      0,
    );
    await click("Font family: Arial");
    assert.equal(mount.querySelectorAll(".font-list > button").length, 40);
    await click("Normal 60");
    assert.equal(mount.querySelectorAll(".font-list > button").length, 60);
    const option = mount.querySelector('[data-family="Poppins"]');
    assert.equal(
      option.style.fontFamily.replaceAll('"', ""),
      "Poppins, sans-serif",
    );
    await click("Font family: Arial");
    await click("Bold");
    await click("Underline");
    assert.equal(canvas.getActiveObject().underline, true);
    const heading = canvas.getActiveObject();
    heading.setSelectionStyles({ fill: "#ff0000", fontStyle: "italic" }, 0, 2);
    await click("Set text color #3576df");
    assert.equal(heading.getStyleAtPosition(0, true).fill, "#3576df");
    assert.equal(heading.getStyleAtPosition(0, true).fontStyle, "italic");
    assert.equal(mount.querySelector("input[aria-invalid]").value, "#3576df");
    await click("Gradient");
    assert.equal(heading.fill.type, "linear");
    await click("Text highlight");
    assert.ok(heading.textBackgroundColor);
    await click("Clear highlight");
    assert.equal(heading.textBackgroundColor, "");
    await click("Solid");
    assert.equal(heading.fill, "#3576df");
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
    await click("Background", "[role=tab]");
    await click("Champagne Gold");
    const colors = canvas.backgroundColor.colorStops.map((s) => s.color);
    assert.deepEqual(colors, ["#F5E6CC", "#EAD39B", "#D4AF37"]);
    await run("resize", 1080, 1920, "Story / Reel Cover");
    assert.deepEqual(
      canvas.backgroundColor.colorStops.map((s) => s.color),
      colors,
    );
    assert.equal(store.getState().presetName, "Story / Reel Cover");
    await run("travel", "undo");
    await run("travel", "redo");
    assert.equal(store.getState().presetName, "Story / Reel Cover");
    await run("gradient", "#ff5533", "#6655ff", "horizontal");
    const styled = commands.document();
    await run("select", canvas.getObjects().at(-1).id);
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
    await click("Cool Moody");
    assert.equal(canvas.getActiveObject().filters.at(-1).type, "Vignette");
    await click("Original");
    assert.equal(canvas.getActiveObject().filters.length, 0);
    await run("corners", 4);
    await click("Flip horizontal");
    await run("imageFilter", "brightness", 0.2);
    await run("imageFilter", "contrast", 0.3);
    await run("imageFilter", "saturation", -0.5);
    await run("properties", {
      left: 103.4,
      top: 89.1,
      scaleX: 1.25,
      scaleY: 0.6,
      angle: 27,
      opacity: 0.8,
    });
    await run("crop", 1);
    const before = commands.document();
    const original = canvas.getActiveObject(),
      index = canvas.getObjects().indexOf(original),
      historyStart = store.getState().cursor;
    let worker;
    const priorWorker = globalThis.Worker;
    globalThis.Worker = class {
      constructor() {
        worker = this;
      }
      postMessage(source) {
        assert.equal(source, original.getSrc());
        this.onmessage({
          data: {
            type: "progress",
            key: "compute:inference",
            current: 1,
            total: 4,
          },
        });
      }
      terminate() {
        this.terminated = true;
      }
    };
    try {
      await click("Remove Background");
      assert.equal(store.getState().busy, true);
      assert.ok(mount.textContent.includes("Separating subject"));
      await act(async () => {
        worker.onmessage({
          data: { type: "error", message: "Model download interrupted" },
        });
        await settle();
      });
      assert.equal(canvas.getActiveObject(), original);
      assert.equal(store.getState().cursor, historyStart);
      assert.ok(worker.terminated);
      await click("Remove Background");
      await click("Cancel processing");
      assert.ok(worker.terminated);
      assert.equal(store.getState().cursor, historyStart);
      assert.equal(canvas.getActiveObject(), original);
      await click("Remove Background");
      imageCanvas.getContext("2d").fillRect(5, 5, 10, 10);
      const cutout = new window.Blob(
        [
          Buffer.from(
            imageCanvas.toDataURL("image/png").split(",")[1],
            "base64",
          ),
        ],
        { type: "image/png" },
      );
      await act(async () => {
        worker.onmessage({ data: { type: "result", png: cutout } });
        await settle();
      });
      assert.equal(store.getState().cursor, historyStart + 1);
      const after = commands.document();
      const { src: oldSrc, ...oldProps } = before.scene.objects[index],
        { src: newSrc, ...newProps } = after.scene.objects[index];
      assert.notEqual(newSrc, oldSrc);
      assert.deepEqual(newProps, oldProps);
      assert.equal(canvas.getActiveObject(), canvas.getObjects()[index]);
      await run("travel", "undo");
      assert.deepEqual(commands.document(), before);
      await run("travel", "redo");
      assert.deepEqual(commands.document(), after);
    } finally {
      if (priorWorker) globalThis.Worker = priorWorker;
      else delete globalThis.Worker;
    }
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
