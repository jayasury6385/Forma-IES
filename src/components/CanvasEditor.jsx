import { MaterialPattern } from "../utils/textMaterials";
import { useEffect, useRef } from "react";
import {
  Canvas,
  StaticCanvas,
  util,
  FabricObject,
  ActiveSelection,
  Shadow,
} from "fabric";
import { Frame, LoaderCircle } from "lucide-react";
import { useEditorStore } from "../store/useEditorStore";
import {
  FIELDS,
  LOCAL_KEY,
  validateProject,
  serializeScene,
  validSize,
} from "../editor/project";
import { snapObject } from "../editor/snap";

import {
  addLayers,
  makeText,
  makePair,
  makeShape,
  readImage,
  linearGradient,
} from "../editor/assets";
import { ensureFont, loadSceneFonts } from "../editor/fonts";
import { installFaces, readFont } from "../editor/customFonts";
import { protect, setFilter, orderLayers } from "../editor/inspector";

import { applyTextStyle, textGradient } from "../editor/textAppearance";
import { replaceBackground } from "../utils/bgRemover";

import {
  applyImageEffect,
  applyTextEffect,
  cornerRadius,
  setCorners,
} from "../editor/effects";
import {
  premiumPalette,
  imageEffects,
  textEffects,
  canvasPresets,
} from "../data/presets";

const state = useEditorStore.getState;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
FabricObject.ownDefaults.cornerColor = "#ffffff";
FabricObject.ownDefaults.cornerStrokeColor = "#6d50de";
FabricObject.ownDefaults.borderColor = "#6d50de";
FabricObject.ownDefaults.transparentCorners = false;
FabricObject.ownDefaults.cornerSize = 9;

// Fabric owns object geometry. React and Zustand only observe committed document changes.
export default function CanvasEditor({ notify }) {
  const host = useRef(null),
    surface = useRef(null),
    frame = useRef(null);

  const grid = useEditorStore((s) => s.grid);
  const tool = useEditorStore((s) => s.tool);
  const size = useEditorStore((s) => s.size);
  const busy = useEditorStore((s) => s.busy);
  const loading = useEditorStore((s) => s.cursor === -1);

  useEffect(() => {
    const abort = new AbortController();
    const canvas = new Canvas(surface.current, {
      preserveObjectStacking: true,
      selection: true,
      backgroundColor: "#f5f3eb",
      renderOnAddRemove: false,
    });
    let width = 1080,
      height = 1350,
      zoom = 1,
      panX = 0,
      panY = 0;
    let removalJob = null;
    let magnetic = {};
    let customFonts = [];
    let autoFit = true,
      space = false,
      drag = null,
      initialized = false;
    const viewport = host.current,
      board = frame.current;
    const update = (values) => state().update(values);
    const error = (e) => {
      if (!abort.signal.aborted)
        notify(e.message || "The action could not be completed.");
    };
    const getDocument = () => ({
      format: "forma",
      version: 1,
      title: state().title,
      presetName: state().presetName,
      width,
      height,
      scene: serializeScene(canvas),
      fonts: customFonts,
    });
    function saveLocal(doc) {
      try {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(doc));
        update({ storageStatus: "Saved locally" });
      } catch {
        update({ storageStatus: "Download to save" });
      }
    }
    function paintView() {
      const w = Math.max(1, Math.round(width * zoom)),
        h = Math.max(1, Math.round(height * zoom));
      if (
        canvas.width !== w ||
        canvas.height !== h ||
        canvas.getZoom() !== zoom
      ) {
        canvas.setDimensions({ width: w, height: h });
        canvas.setZoom(zoom);
      }
      board.style.width = w + "px";
      board.style.height = h + "px";
      board.style.left = (viewport.clientWidth - w) / 2 + panX + "px";
      board.style.top = (viewport.clientHeight - h) / 2 + panY + "px";
      canvas.calcOffset();
      canvas.requestRenderAll();
      update({ zoom });
    }
    function fit() {
      const margin = viewport.clientWidth < 430 ? 42 : 92;
      zoom = clamp(
        Math.min(
          (viewport.clientWidth - margin) / width,
          (viewport.clientHeight - 156) / height,
        ),
        0.035,
        2,
      );
      panX = 0;
      panY = -9;
      autoFit = true;
      paintView();
    }
    function zoomTo(
      next,
      x = viewport.clientWidth / 2,
      y = viewport.clientHeight / 2,
    ) {
      const previous = zoom;
      zoom = clamp(next, 0.035, Math.min(3, 5000 / Math.max(width, height)));
      panX += (x - viewport.clientWidth / 2 - panX) * (1 - zoom / previous);
      panY += (y - viewport.clientHeight / 2 - panY) * (1 - zoom / previous);
      autoFit = false;
      paintView();
    }
    function selectChanged() {
      const active = canvas.getActiveObject();
      if (active instanceof ActiveSelection)
        protect(
          active,
          canvas.getActiveObjects().some((o) => o.locked),
        );
      update({ selection: canvas.getActiveObjects().map((o) => o.id) });
    }
    function refresh() {
      const layers = canvas
        .getObjects()
        .slice()
        .reverse()
        .map((o) => ({
          id: o.id,
          name: o.name,
          type: o.type,
          visible: o.visible,
        }));
      const thumbnail = canvas.toDataURL({
        format: "png",
        multiplier: 100 / canvas.width,
      });
      update({
        layers,
        thumbnail,
        paperColor:
          typeof canvas.backgroundColor === "string"
            ? canvas.backgroundColor
            : canvas.backgroundColor.colorStops[0].color,
        size: { width, height },
      });
      selectChanged();
    }
    function commit(label, reset = false) {
      if (!initialized || abort.signal.aborted) return;
      const doc = getDocument();
      state().commit(doc, label, reset);
      refresh();
      saveLocal(doc);
      canvas.requestRenderAll();
    }
    function finishText() {
      const active = canvas.getActiveObject();
      if (active?.isEditing) active.exitEditing();
    }
    async function restore(doc) {
      validateProject(doc);
      const staging = new StaticCanvas(null, { renderOnAddRemove: false });
      try {
        await installFaces(doc.fonts || []);
        const unavailable = await loadSceneFonts(doc.scene.objects);
        if (unavailable.length)
          notify(
            "Using fallback type for " +
              unavailable.join(", ") +
              ". Reopen online to load the original fonts.",
          );
        await staging.loadFromJSON(doc.scene, undefined, {
          signal: abort.signal,
        });
        abort.signal.throwIfAborted();
        const objects = staging.getObjects().slice();
        staging.remove(...objects);
        canvas.discardActiveObject();
        canvas.clear();
        canvas.backgroundColor = staging.backgroundColor;
        canvas.backgroundImage = staging.backgroundImage;
        if (canvas.backgroundImage) canvas.backgroundImage.canvas = canvas;
        staging.backgroundImage = undefined;
        customFonts = doc.fonts || [];
        update({ customFonts });
        canvas.add(...objects);
        const resized = width !== doc.width || height !== doc.height;
        width = doc.width;
        height = doc.height;
        const matching = canvasPresets.filter(
          (p) => p.width === width && p.height === height,
        );
        const presetName =
          doc.presetName === "Custom size"
            ? "Custom size"
            : (matching.find((p) => p.name === doc.presetName) || matching[0])
                ?.name || "Custom size";
        update({ title: doc.title, presetName, size: { width, height } });
        if (resized || !initialized) fit();
        canvas.requestRenderAll();
        refresh();
        saveLocal(doc);
      } finally {
        await staging.dispose();
      }
    }
    async function travel(direction) {
      finishText();
      if (typeof direction === "number")
        return state().travel(direction, restore);
      return state()[direction](restore);
    }
    function removeSelected() {
      const objects = canvas.getActiveObjects();
      if (!objects.length || objects.some((o) => o.locked)) return;
      canvas.discardActiveObject();
      canvas.remove(...objects);
      commit("Delete selection");
    }
    async function duplicate() {
      const active = canvas.getActiveObject();
      if (
        !active ||
        state().busy ||
        canvas.getActiveObjects().some((o) => o.locked)
      )
        return;
      ensureRoom(canvas.getActiveObjects().length);
      update({ busy: true });
      try {
        const copy = await active.clone(FIELDS);
        if (abort.signal.aborted) return;
        canvas.discardActiveObject();
        copy.set({ left: copy.left + 18, top: copy.top + 18 });
        const copies =
          copy instanceof ActiveSelection ? copy.removeAll() : [copy];
        for (const object of copies) {
          object.set({ id: crypto.randomUUID(), name: object.name + " copy" });
          canvas.add(object);
        }
        canvas.setActiveObject(
          copies.length === 1
            ? copies[0]
            : new ActiveSelection(copies, { canvas }),
        );
        commit("Duplicate selection");
      } finally {
        if (!abort.signal.aborted) update({ busy: false });
      }
    }
    function resize(w, h, name = "Custom size") {
      if (!validSize(w) || !validSize(h))
        throw new Error("Use whole numbers between 64 and 4096 pixels.");
      finishText();
      const bg = canvas.backgroundColor;
      if (typeof bg !== "string" && bg?.coords) {
        if (bg.gradientUnits === "pixels") {
          const c = bg.coords;
          bg.coords = {
            x1: (c.x1 * w) / width,
            y1: (c.y1 * h) / height,
            x2: (c.x2 * w) / width,
            y2: (c.y2 * h) / height,
          };
        }
      }
      if (canvas.backgroundImage) coverBackground(canvas.backgroundImage, w, h);
      width = w;
      height = h;
      update({ presetName: name });
      fit();
      commit("Resize artboard");
    }
    function select(id) {
      const object = canvas.getObjects().find((o) => o.id === id);
      if (!object?.visible) return;
      update({ tool: "select" });
      canvas.setActiveObject(object);
      canvas.requestRenderAll();
    }
    function visibility(id) {
      const object = canvas.getObjects().find((o) => o.id === id);
      if (!object) return;
      canvas.discardActiveObject();
      object.set("visible", !object.visible);
      commit(object.visible ? "Show layer" : "Hide layer");
    }
    function clearGuides() {
      magnetic = {};
      canvas.requestRenderAll();
    }
    canvas.on("object:moving", ({ target, e }) => {
      magnetic =
        state().snap && !e?.altKey
          ? snapObject(canvas, target, { width, height }, zoom)
          : {};
    });
    canvas.on("after:render", ({ ctx }) => {
      // Export and thumbnail renders use a different canvas context.
      if (
        ctx !== canvas.contextContainer ||
        (magnetic.x === undefined && magnetic.y === undefined)
      )
        return;
      ctx.save();
      ctx.transform(...canvas.viewportTransform);
      ctx.lineWidth = 1 / zoom;
      ctx.strokeStyle = "#cf3dba";
      ctx.setLineDash([5 / zoom, 3 / zoom]);
      ctx.beginPath();
      if (magnetic.x !== undefined) {
        ctx.moveTo(magnetic.x, 0);
        ctx.lineTo(magnetic.x, height);
      }
      if (magnetic.y !== undefined) {
        ctx.moveTo(0, magnetic.y);
        ctx.lineTo(width, magnetic.y);
      }
      ctx.stroke();
      ctx.restore();
    });
    canvas.on("mouse:up", clearGuides);
    canvas.on("selection:created", selectChanged);
    canvas.on("selection:updated", selectChanged);
    canvas.on("text:changed", selectChanged);
    canvas.on("selection:cleared", selectChanged);
    canvas.on("object:modified", ({ target }) =>
      commit("Edit " + (target.name || "selection")),
    );
    canvas.on("text:editing:exited", () => commit("Edit text"));
    function onDown(event) {
      if (state().busy || !initialized) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (event.button !== 1 && !space && state().tool !== "hand") return;
      if (event.target.closest("button")) return;
      event.preventDefault();
      event.stopPropagation();
      drag = { x: event.clientX - panX, y: event.clientY - panY };
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add("grabbing");
    }
    function onMove(event) {
      if (!drag) return;
      panX = event.clientX - drag.x;
      panY = event.clientY - drag.y;
      autoFit = false;
      paintView();
    }
    function onUp() {
      drag = null;
      viewport.classList.remove("grabbing");
    }
    function wheel(event) {
      event.preventDefault();
      if (state().busy || !initialized) return;
      if (event.ctrlKey || event.metaKey) {
        const rect = viewport.getBoundingClientRect();
        zoomTo(
          zoom * Math.exp(-event.deltaY * 0.006),
          event.clientX - rect.left,
          event.clientY - rect.top,
        );
      } else {
        panX -= event.shiftKey ? event.deltaY : event.deltaX;
        panY -= event.shiftKey ? 0 : event.deltaY;
        autoFit = false;
        paintView();
      }
    }
    const offsets = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    function keydown(e) {
      if (
        !initialized ||
        state().busy ||
        document.querySelector("dialog[open]") ||
        e.target.closest?.('input,textarea,select,[contenteditable="true"]') ||
        canvas.getActiveObject()?.isEditing
      )
        return;
      const mod = e.ctrlKey || e.metaKey,
        key = e.key.toLowerCase();
      if (mod && (key === "z" || key === "y")) {
        e.preventDefault();
        travel(key === "y" || e.shiftKey ? "redo" : "undo").catch(error);
      } else if (mod && key === "d") {
        e.preventDefault();
        duplicate().catch(error);
      } else if (mod) return;
      else if (key === "backspace" || key === "delete") {
        e.preventDefault();
        removeSelected();
      } else if (
        offsets[e.key] &&
        canvas.getActiveObject() &&
        !canvas.getActiveObjects().some((o) => o.locked)
      ) {
        e.preventDefault();
        const active = canvas.getActiveObject(),
          [dx, dy] = offsets[e.key],
          step = e.shiftKey ? 10 : 1;
        active.set({
          left: active.left + dx * step,
          top: active.top + dy * step,
        });
        active.setCoords();
        commit("Nudge selection");
      } else if (key === " " && !e.target.closest("button")) {
        e.preventDefault();
        space = true;
        viewport.classList.add("hand");
      } else if (key === "v" || key === "h")
        update({ tool: key === "v" ? "select" : "hand" });
      else if (key === "escape") {
        canvas.discardActiveObject();
        canvas.requestRenderAll();
      }
    }
    function releaseSpace(e) {
      if (e.type === "blur" || e.key === " ") {
        space = false;
        viewport.classList.remove("hand");
        onUp();
      }
    }
    async function bitmap(format = "png", multiplier = 1) {
      finishText();
      const out = new StaticCanvas(null, {
        width,
        height,
        enableRetinaScaling: false,
        renderOnAddRemove: false,
      });
      try {
        await out.loadFromJSON(getDocument().scene, undefined, {
          signal: abort.signal,
        });
        return out.toDataURL({ format, multiplier, quality: 0.95 });
      } finally {
        await out.dispose();
      }
    }
    function ensureRoom(count) {
      if (canvas.size() + count > 500)
        throw new Error("A project supports up to 500 layers.");
    }
    function insert(objects, label) {
      ensureRoom(objects.length);
      finishText();
      addLayers(canvas, objects);
      update({ tool: "select" });
      commit(label);
    }
    function editableObjects() {
      const objects = canvas.getActiveObjects();
      return objects.some((o) => o.locked) ? [] : objects;
    }
    function edit(label, apply, preview = false) {
      const objects = editableObjects();
      if (!objects.length) return;
      objects.forEach((o) => {
        apply(o);
        o.setCoords();
      });
      canvas.requestRenderAll();
      if (!preview) commit(label);
    }
    async function transaction(job) {
      if (state().busy) return;
      update({ busy: true });
      try {
        await job();
      } finally {
        if (!abort.signal.aborted) update({ busy: false });
      }
    }
    function coverBackground(image, w, h) {
      const scale = Math.max(w / image.width, h / image.height);
      image.set({
        originX: "center",
        originY: "center",
        left: w / 2,
        top: h / 2,
        scaleX: scale,
        scaleY: scale,
      });
    }
    async function upload(files, point, background = false) {
      if (!files.length) return;
      await transaction(async () => {
        const objects = [];
        if (!background) ensureRoom(files.length);
        try {
          for (const file of files)
            objects.push(
              await readImage(file, { width, height }, point, abort.signal),
            );
          abort.signal.throwIfAborted();
        } catch (e) {
          objects.forEach((o) => o.dispose());
          throw e;
        }
        if (background) {
          const image = objects[0];
          coverBackground(image, width, height);
          canvas.backgroundImage = image;
          image.canvas = canvas;
          commit("Set background image");
        } else {
          objects.forEach((o, i) =>
            o.set({ left: o.left + i * 16, top: o.top + i * 16 }),
          );
          insert(objects, "Add image" + (objects.length > 1 ? "s" : ""));
        }
      });
    }
    const controller = {
      report: error,
      addText: (name) =>
        insert([makeText(name, { width, height })], "Add " + name),
      addPair: (pair) =>
        insert(makePair(pair, { width, height }), "Add " + pair.name + " text"),
      addShape: (name) =>
        insert([makeShape(name, { width, height })], "Add " + name),
      upload,
      gradient(first, last, direction) {
        canvas.backgroundImage = undefined;
        canvas.backgroundColor = linearGradient(
          { width, height },
          first,
          last,
          direction,
        );
        commit("Change gradient");
      },
      palette(name) {
        const entry = premiumPalette.find((p) => p.name === name);
        if (!entry) return;
        canvas.backgroundImage = undefined;
        const { colors } = entry;
        if (colors.length === 1) canvas.backgroundColor = colors[0];
        else {
          const gradient = linearGradient(
            { width, height },
            colors[0],
            colors.at(-1),
          );
          gradient.colorStops = colors.map((color, i) => ({
            offset: i / (colors.length - 1),
            color,
          }));
          canvas.backgroundColor = gradient;
        }
        commit("Apply " + name);
      },
      imageEffect(name) {
        const preset = imageEffects.find((item) => item.name === name);
        if (preset && canvas.getActiveObject()?.type === "image")
          edit("Apply " + name, (o) => applyImageEffect(o, preset));
      },
      textEffect(name) {
        const preset = textEffects.find((item) => item.name === name);
        if (
          preset &&
          typeof canvas.getActiveObject()?.removeStyle === "function"
        )
          edit("Apply " + name, (o) => applyTextEffect(o, preset));
      },
      corners(value, preview = false) {
        edit("Round image corners", (o) => setCorners(o, value), preview);
      },
      imageShadow(amount, preview = false) {
        edit(
          "Adjust image shadow",
          (o) => {
            const edge = Math.min(o.width, o.height);
            o.set(
              "shadow",
              amount > 0
                ? new Shadow({
                    color: "rgba(0,0,0," + amount + ")",
                    blur: edge * 0.06,
                    offsetX: 0,
                    offsetY: edge * 0.025,
                  })
                : null,
            );
          },
          preview,
        );
      },
      applyTemplate: (doc) =>
        transaction(async () => {
          finishText();
          await restore(doc);
          fit();
          commit("Apply " + doc.title);
        }),
      cancelRemoval() {
        removalJob?.abort();
      },
      material(name) {
        edit("Apply text material", (o) => {
          if ("fontFamily" in o)
            applyTextStyle(o, {
              fill: new MaterialPattern(name, Math.max(12, o.fontSize)),
            });
        });
      },
      creativeText(field, value, preview = false) {
        if (!["backdrop", "textShape", "frontOverlay"].includes(field)) return;
        edit(
          "Change text appearance",
          (o) => {
            if (!("fontFamily" in o)) return;
            o.set(field, value);
            o.dirty = true;
          },
          preview,
        );
      },
      replaceImage(file) {
        const image = canvas.getActiveObject();
        if (image?.type !== "image" || image.locked) return;
        return transaction(async () => {
          const incoming = await readImage(
            file,
            { width, height },
            null,
            abort.signal,
          );
          const copy = await image.clone(FIELDS);
          try {
            await copy.setSrc(incoming.getSrc(), { signal: abort.signal });
            if (canvas.getActiveObject() !== image)
              throw new Error("Select the original image and try again.");
            const ratioX = copy.width / image.width,
              ratioY = copy.height / image.height;
            copy.set({
              left: image.left,
              top: image.top,
              angle: image.angle,
              cropX: 0,
              cropY: 0,
              scaleX: image.scaleX / ratioX,
              scaleY: image.scaleY / ratioY,
            });
            if (copy.clipPath && !copy.clipPath.absolutePositioned) {
              util.applyTransformToObject(
                copy.clipPath,
                util.multiplyTransformMatrices(
                  [ratioX, 0, 0, ratioY, 0, 0],
                  copy.clipPath.calcOwnMatrix(),
                ),
              );
            }
            const index = canvas.getObjects().indexOf(image);
            canvas.discardActiveObject();
            canvas.remove(image);
            canvas.insertAt(index, copy);
            canvas.setActiveObject(copy);
            copy.setCoords();
            image.dispose();
            commit("Replace image");
          } finally {
            incoming.dispose();
            if (!copy.canvas) copy.dispose();
          }
        });
      },
      splitPoster() {
        return controller.removeBackground(true);
      },
      removeBackground(split = false) {
        const image = canvas.getActiveObject();
        if (!image || image.type !== "image" || image.locked) return;
        return transaction(async () => {
          const job = new AbortController();
          removalJob = job;
          const onProgress = (progress) => {
            if (!abort.signal.aborted) update({ removalProgress: progress });
          };
          onProgress({ stage: "Starting image engine", percent: null });
          try {
            if (split) {
              const { decomposePoster } =
                await import("../utils/posterDecomposer");
              const layers = await decomposePoster(image, {
                signal: job.signal,
                onProgress,
                capacity: 501 - canvas.size(),
              });
              const index = canvas.getObjects().indexOf(image);
              if (
                canvas.getActiveObject() !== image ||
                index < 0 ||
                job.signal.aborted
              ) {
                layers.forEach((layer) => layer.dispose());
                throw new Error("Select the original poster and try again.");
              }
              canvas.discardActiveObject();
              canvas.remove(image);
              canvas.insertAt(index, ...layers);
              canvas.setActiveObject(layers.at(-1));
              image.dispose();
              commit("Split poster");
              return;
            }
            await replaceBackground(canvas, image, {
              signal: job.signal,
              onProgress,
              fields: FIELDS,
            });
            commit("Remove background");
          } catch (e) {
            if (!job.signal.aborted)
              throw new Error(
                (split
                  ? "Poster split failed. "
                  : "Background removal failed. ") + e.message,
              );
          } finally {
            removalJob = null;
            if (!abort.signal.aborted) update({ removalProgress: null });
          }
        });
      },
      textStyle(values, preview = false) {
        edit(
          "Style text",
          (o) => {
            if (typeof o.removeStyle === "function") applyTextStyle(o, values);
          },
          preview,
        );
      },
      textGradient(first, last) {
        edit("Change text gradient", (o) =>
          applyTextStyle(o, { fill: textGradient(first, last) }),
        );
      },
      properties(values, preview = false) {
        edit("Change properties", (o) => o.set(values), preview);
      },
      dimension(key, value) {
        edit("Resize layer", (o) => {
          const base = key === "width" ? o.width : o.height;
          if (base) o.set(key === "width" ? "scaleX" : "scaleY", value / base);
        });
      },
      shadow(values, preview = false) {
        edit(
          "Change text shadow",
          (o) => o.set("shadow", values ? new Shadow(values) : null),
          preview,
        );
      },
      fontStyle(values) {
        return transaction(async () => {
          const o = canvas.getActiveObject();
          if (!o || o.locked || !("fontFamily" in o)) return;
          await ensureFont(
            o.fontFamily,
            values.fontWeight ?? o.fontWeight,
            values.fontStyle ?? o.fontStyle,
            o.text,
          );
          abort.signal.throwIfAborted();
          edit("Change type style", (o) => applyTextStyle(o, values));
        });
      },
      setFont(family) {
        return transaction(async () => {
          const active = canvas.getActiveObject();
          if (!active || active.locked || !("fontFamily" in active)) return;
          await ensureFont(
            family,
            active.fontWeight,
            active.fontStyle,
            active.text,
          );
          abort.signal.throwIfAborted();
          applyTextStyle(active, { fontFamily: family });
          commit("Change font");
        });
      },
      addFont(file) {
        return transaction(async () => {
          const font = await readFont(file);
          await installFaces([font]);
          abort.signal.throwIfAborted();
          customFonts = [...customFonts, font];
          update({ customFonts });
          edit("Import font", (o) =>
            applyTextStyle(o, { fontFamily: font.family }),
          );
        });
      },
      imageFilter(key, value, preview = false) {
        edit("Adjust " + key, (o) => setFilter(o, key, value), preview);
      },
      crop(ratio) {
        edit("Crop image", (o) => {
          const radius = cornerRadius(o);
          const original = o.getOriginalSize(),
            w = ratio
              ? Math.min(original.width, original.height * ratio)
              : original.width;
          const h = ratio ? w / ratio : original.height;
          o.set({
            width: w,
            height: h,
            cropX: (original.width - w) / 2,
            cropY: (original.height - h) / 2,
          });
          if (radius) setCorners(o, radius);
        });
      },
      finalize: (label) => commit(label),
      order(direction) {
        const objects = editableObjects();
        if (!objects.length) return;
        orderLayers(canvas, objects, direction);
        commit("Reorder layers");
      },
      lock() {
        const objects = canvas.getActiveObjects(),
          locked = !objects.every((o) => o.locked);
        finishText();
        objects.forEach((o) => {
          o.set("locked", locked);
          protect(o, locked);
        });
        selectChanged();
        commit(locked ? "Lock selection" : "Unlock selection");
      },

      fit,
      zoomBy: (ratio) => zoomTo(zoom * ratio),
      zoomTo,
      travel,
      resize,
      select,
      visibility,
      duplicate,
      removeSelected,
      bitmap,
      document: () => {
        finishText();
        return getDocument();
      },
      rename: (title) => {
        update({ title: title.trim().slice(0, 120) || "Untitled design" });
        commit("Rename design");
      },
      color: (color) => {
        canvas.backgroundImage = undefined;
        canvas.backgroundColor = color;
        commit("Change paper color");
      },
      async load(doc) {
        if (state().busy) return;
        finishText();
        update({ busy: true });
        try {
          await restore(doc);
          commit("Open project", true);
        } finally {
          update({ busy: false });
        }
      },
    };
    const observer = new ResizeObserver(() => (autoFit ? fit() : paintView()));
    observer.observe(viewport);
    viewport.addEventListener("pointerdown", onDown, true);
    viewport.addEventListener("pointermove", onMove);
    viewport.addEventListener("lostpointercapture", onUp);
    viewport.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", releaseSpace);
    window.addEventListener("blur", releaseSpace);
    async function start() {
      let saved;
      try {
        saved = localStorage.getItem(LOCAL_KEY);
      } catch {
        /* Storage can be disabled by the browser. */
      }
      if (saved) {
        try {
          await restore(JSON.parse(saved));
        } catch (e) {
          if (abort.signal.aborted) return;
          saved = null;
          notify(
            "Local project could not be opened. Showing the sample poster.",
          );
        }
      }
      if (!saved) {
        const { createSample } = await import("../editor/sample");
        canvas.add(...(await createSample(abort.signal)));
      }
      abort.signal.throwIfAborted();
      initialized = true;
      fit();
      update({ canvas, commands: controller });
      commit(saved ? "Open local project" : "Create document", true);
    }
    start().catch(error);
    return () => {
      initialized = false;
      update({
        canvas: null,
        commands: null,
        removalProgress: null,
        busy: false,
      });
      abort.abort();
      removalJob?.abort();
      observer.disconnect();
      viewport.removeEventListener("pointerdown", onDown, true);
      viewport.removeEventListener("pointermove", onMove);
      viewport.removeEventListener("lostpointercapture", onUp);
      viewport.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", releaseSpace);
      window.removeEventListener("blur", releaseSpace);
      void canvas.dispose();
    };
  }, [notify]);

  return (
    <div
      className={
        "viewport " +
        (grid ? "dotted " : "") +
        (tool === "hand" ? "hand-tool" : "")
      }
      ref={host}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        const { canvas, execute } = state();
        if (!canvas) return;
        const pt = canvas.getScenePoint(e.nativeEvent);
        if (pt.x < 0 || pt.y < 0 || pt.x > size.width || pt.y > size.height) {
          pt.x = size.width / 2;
          pt.y = size.height / 2;
        }
        execute("upload", Array.from(e.dataTransfer.files), pt);
      }}
      aria-label="Design canvas"
    >
      <div
        ref={frame}
        className="artboard"
        style={{ visibility: loading ? "hidden" : "visible" }}
      >
        <div className="board-label">
          <span>
            <Frame size={13} /> Artboard 1
          </span>
          <span>
            {size.width} × {size.height}
          </span>
        </div>
        <canvas
          ref={surface}
          aria-label="Editable poster. Select a layer or double-click text to edit."
        />
      </div>
      {(loading || busy) && (
        <div className="canvas-busy" role="status">
          <LoaderCircle className="spin" />{" "}
          {loading ? "Opening design…" : "Updating…"}
        </div>
      )}
    </div>
  );
}
