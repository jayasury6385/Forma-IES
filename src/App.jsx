import { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  Frame,
  Hand,
  Layers3,
  Maximize,
  MousePointer2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import CanvasEditor from "./components/CanvasEditor";
import TopToolbar from "./components/TopToolbar";
import LeftSidebar from "./components/LeftSidebar";
import PropertiesPanel from "./components/PropertiesPanel";
import { IconButton, Modal } from "./components/Controls";
import { download, PRESETS, validSize } from "./editor/project";
import { useEditorStore } from "./store/useEditorStore";

const shortcuts = [
  ["Select tool", "V"],
  ["Pan tool", "H"],
  ["Temporary pan", "Space + drag"],
  ["Undo", "Ctrl / ⌘ + Z"],
  ["Redo", "Ctrl / ⌘ + Y"],
  ["Duplicate", "Ctrl / ⌘ + D"],
  ["Delete selection", "Delete / ⌫"],
  ["Nudge 1 px", "Arrow keys"],
  ["Nudge 10 px", "Shift + arrow"],
  ["Zoom at pointer", "Ctrl / ⌘ + scroll"],
  ["Bypass snapping", "Alt + drag"],
];
export default function App() {
  const {
    title,
    size,
    tool,
    update,
    cursor,
    busy,
    selection,
    commands,
    execute: run,
    thumbnail,
  } = useEditorStore();
  const [dialog, setDialog] = useState("");
  const [dims, setDims] = useState(size),
    [format, setFormat] = useState("png"),
    [scale, setScale] = useState(1);
  const [preview, setPreview] = useState(""),
    [rendering, setRendering] = useState(false);
  const [panel, setPanel] = useState(""),
    [toast, setToast] = useState(""),
    timer = useRef(null);
  const previewRequest = useRef(0),
    exportLock = useRef(false);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("forma.theme") || "light";
    } catch {
      return "light";
    }
  });
  const ready = cursor >= 0 && !busy;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("forma.theme", theme);
    } catch {}
  }, [theme]);
  const notify = useCallback((message) => {
    setToast(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 4800);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  function modal(name) {
    setPanel("");
    setDims(size);
    setDialog(name);
    if (name === "preview") {
      const id = ++previewRequest.current;
      setPreview("");
      commands
        .bitmap()
        .then((url) => {
          if (id === previewRequest.current) setPreview(url);
        })
        .catch((e) => {
          notify(e.message);
          setDialog("");
        });
    }
  }
  const close = () => {
    previewRequest.current++;
    setDialog("");
  };
  useEffect(() => {
    function escape(e) {
      if (e.key === "Escape") {
        setPanel("");
      }
      if (
        e.key === "?" &&
        !e.target.closest("input,textarea,select,dialog") &&
        !document.querySelector("dialog[open]")
      )
        setDialog("shortcuts");
    }
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
    };
  }, []);
  async function exportImage() {
    if (exportLock.current) return;
    exportLock.current = true;
    setRendering(true);
    try {
      const url = await commands.bitmap(format, scale);
      download(url, title + "." + (format === "jpeg" ? "jpg" : format));
      close();
      notify("Design exported");
    } catch (e) {
      notify(e.message);
    } finally {
      exportLock.current = false;
      setRendering(false);
    }
  }
  return (
    <div className="app">
      <TopToolbar modal={modal} notify={notify} />
      <main className="workspace">
        {panel && (
          <button
            className="scrim"
            aria-label="Close panel"
            onClick={() => setPanel("")}
          />
        )}
        <LeftSidebar
          modal={modal}
          mobile={panel === "document"}
          close={() => setPanel("")}
        />
        <div className="studio">
          <div className="mobile-panels">
            <IconButton
              label="Open asset library"
              icon={Layers3}
              onClick={() => setPanel("document")}
            />
            <IconButton
              label="Open properties"
              icon={SlidersHorizontal}
              onClick={() => setPanel("settings")}
            />
          </div>
          <CanvasEditor notify={notify} />
          <div className="view-tools" aria-label="Canvas tools" inert={!ready}>
            <IconButton
              label="Select tool (V)"
              icon={MousePointer2}
              active={tool === "select"}
              aria-pressed={tool === "select"}
              onClick={() => update({ tool: "select" })}
            />
            <IconButton
              label="Pan tool (H)"
              icon={Hand}
              active={tool === "hand"}
              aria-pressed={tool === "hand"}
              onClick={() => update({ tool: "hand" })}
            />
            <i className="separator" />
            <IconButton
              label="Fit artboard to screen"
              icon={Maximize}
              onClick={() => run("fit")}
            />
          </div>
        </div>
        <PropertiesPanel
          modal={modal}
          mobile={panel === "settings"}
          close={() => setPanel("")}
          theme={theme}
          setTheme={setTheme}
        />
      </main>
      <footer className="statusbar">
        <span>
          <i className="online-dot" />
          {selection.length ? selection.length + " selected" : "Ready"}
        </span>
        <i className="separator" />
        <span>{tool === "hand" ? "Pan tool" : "Select tool"}</span>
        <span className="status-end">
          <Frame size={12} />1 artboard
          <i className="separator" />
          {size.width} × {size.height} px
        </span>
      </footer>
      {toast && (
        <div className="toast" role="status">
          {toast}
          <IconButton
            label="Dismiss message"
            icon={X}
            onClick={() => setToast("")}
          />
        </div>
      )}
      {dialog === "resize" && (
        <Modal title="Resize artboard" close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (validSize(+dims.width) && validSize(+dims.height)) {
                run("resize", +dims.width, +dims.height);
                close();
              }
            }}
          >
            <label className="field-label">
              Preset
              <select
                value={
                  PRESETS.find(
                    (p) => p.width === +dims.width && p.height === +dims.height,
                  )?.name || "Custom size"
                }
                onChange={(e) => {
                  const p = PRESETS.find((p) => p.name === e.target.value);
                  setDims(p || { width: "", height: "" });
                }}
              >
                {[...PRESETS.map((p) => p.name), "Custom size"].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <div className="two-cols">
              {["width", "height"].map((k) => (
                <label className="field-label capitalize" key={k}>
                  {k} (px)
                  <input
                    required
                    type="number"
                    min="64"
                    max="4096"
                    step="1"
                    value={dims[k]}
                    onChange={(e) => setDims({ ...dims, [k]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <p className="hint">
              Resizing preserves layer positions and sizes.
            </p>
            <button className="primary full">Apply size</button>
          </form>
        </Modal>
      )}
      {dialog === "preview" && (
        <Modal title="Design preview" close={close} wide>
          <div className="preview-area">
            {preview ? (
              <img src={preview} alt={title} />
            ) : (
              <p>Rendering preview…</p>
            )}
          </div>
        </Modal>
      )}
      {dialog === "export" && (
        <Modal title="Export design" close={close}>
          <div className="export-summary">
            <img src={thumbnail} alt="" />
            <div>
              <strong>{title}</strong>
              <small>
                {size.width * scale} × {size.height * scale} px
              </small>
            </div>
          </div>
          <div className="two-cols">
            <label className="field-label">
              File type
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
              >
                <option value="png">PNG</option>
                <option value="jpeg">JPG</option>
              </select>
            </label>
            <label className="field-label">
              Resolution
              <select value={scale} onChange={(e) => setScale(+e.target.value)}>
                <option value="1">1× size</option>
                <option value="2">2× size</option>
              </select>
            </label>
          </div>
          <button
            className="primary full"
            disabled={rendering}
            onClick={exportImage}
          >
            <Download size={16} />
            {rendering
              ? "Exporting…"
              : "Download " + (format === "jpeg" ? "JPG" : "PNG")}
          </button>
        </Modal>
      )}
      {dialog === "shortcuts" && (
        <Modal title="Keyboard shortcuts" close={close}>
          {shortcuts.map(([name, key]) => (
            <div className="shortcut-row" key={name}>
              <span>{name}</span>
              <kbd>{key}</kbd>
            </div>
          ))}
        </Modal>
      )}
    </div>
  );
}
