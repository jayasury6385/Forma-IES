import { useEffect, useRef } from "react";
import { Canvas, StaticCanvas, FabricObject, ActiveSelection } from "fabric";
import { Frame, LoaderCircle } from "lucide-react";
import { useEditorStore } from "../store/useEditorStore";
import { createSample } from "../editor/sample";
import {
  FIELDS,
  LOCAL_KEY,
  validateProject,
  validSize,
} from "../editor/project";
import { snapObject } from "../editor/snap";

const state = useEditorStore.getState;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
FabricObject.ownDefaults.cornerColor = "#ffffff";
FabricObject.ownDefaults.cornerStrokeColor = "#6d50de";
FabricObject.ownDefaults.borderColor = "#6d50de";
FabricObject.ownDefaults.transparentCorners = false;
FabricObject.ownDefaults.cornerSize = 9;

// Fabric owns object geometry. React and Zustand only observe committed document changes.
export default function CanvasEditor({ api, notify }) {
  const host = useRef(null),
    surface = useRef(null),
    frame = useRef(null);
  const guideX = useRef(null),
    guideY = useRef(null);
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
      width,
      height,
      scene: canvas.toObject(FIELDS),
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
        paperColor: canvas.backgroundColor,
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
        await staging.loadFromJSON(doc.scene, undefined, {
          signal: abort.signal,
        });
        abort.signal.throwIfAborted();
        const objects = staging.getObjects().slice();
        staging.remove(...objects);
        canvas.discardActiveObject();
        canvas.clear();
        canvas.backgroundColor = doc.scene.background;
        canvas.add(...objects);
        const resized = width !== doc.width || height !== doc.height;
        width = doc.width;
        height = doc.height;
        update({ title: doc.title, size: { width, height } });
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
      if (!objects.length) return;
      canvas.discardActiveObject();
      canvas.remove(...objects);
      commit("Delete selection");
    }
    async function duplicate() {
      const active = canvas.getActiveObject();
      if (!active || state().busy) return;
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
    function resize(w, h) {
      if (!validSize(w) || !validSize(h))
        throw new Error("Use whole numbers between 64 and 4096 pixels.");
      finishText();
      width = w;
      height = h;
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
      guideX.current?.removeAttribute("style");
      guideY.current?.removeAttribute("style");
    }
    canvas.on("object:moving", ({ target, e }) => {
      clearGuides();
      if (!state().snap || e.altKey) return;
      const { x, y } = snapObject(canvas, target, { width, height }, zoom);
      if (x !== undefined)
        Object.assign(guideX.current.style, {
          display: "block",
          left: x * zoom + "px",
        });
      if (y !== undefined)
        Object.assign(guideY.current.style, {
          display: "block",
          top: y * zoom + "px",
        });
    });
    canvas.on("mouse:up", clearGuides);
    canvas.on("selection:created", selectChanged);
    canvas.on("selection:updated", selectChanged);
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
      } else if (offsets[e.key] && canvas.getActiveObject()) {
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
    const controller = {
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
      if (!saved) canvas.add(...(await createSample(abort.signal)));
      abort.signal.throwIfAborted();
      initialized = true;
      fit();
      api.current = controller;
      commit(saved ? "Open local project" : "Create document", true);
    }
    start().catch(error);
    return () => {
      initialized = false;
      api.current = null;
      abort.abort();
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
  }, [api, notify]);

  return (
    <div
      className={
        "viewport " +
        (grid ? "dotted " : "") +
        (tool === "hand" ? "hand-tool" : "")
      }
      ref={host}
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
        <i className="guide vertical" ref={guideX} />
        <i className="guide horizontal" ref={guideY} />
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
