import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  CloudCheck,
  Download,
  Eye,
  FileDown,
  FolderOpen,
  Frame,
  Hand,
  Layers3,
  Maximize,
  Minus,
  MousePointer2,
  Pencil,
  Plus,
  Redo2,
  Scaling,
  SlidersHorizontal,
  Undo2,
  X,
} from "lucide-react";
import CanvasEditor from "./components/CanvasEditor";
import { DocumentSettings, Navigator } from "./components/DocumentPanels";
import { IconButton, Modal } from "./components/Controls";
import {
  download,
  PRESETS,
  validateProject,
  validSize,
} from "./editor/project";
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
function Brand() {
  return (
    <div className="brand" aria-label="Forma">
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      Forma
    </div>
  );
}
export default function App() {
  const api = useRef(null),
    fileInput = useRef(null),
    menuRoot = useRef(null),
    titleInput = useRef(null);
  const {
    title,
    size,
    zoom,
    tool,
    update,
    entries,
    cursor,
    busy,
    storageStatus,
    selection,
  } = useEditorStore();
  const [draft, setDraft] = useState(title),
    [dialog, setDialog] = useState(""),
    [menu, setMenu] = useState(false);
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
  useEffect(() => setDraft(title), [title]);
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
  function run(method, ...args) {
    if (!api.current || useEditorStore.getState().busy) return;
    try {
      const result = api.current[method](...args);
      if (result?.catch) result.catch((e) => notify(e.message));
      return result;
    } catch (e) {
      notify(e.message);
    }
  }
  function modal(name) {
    setMenu(false);
    setPanel("");
    setDims(size);
    setDialog(name);
    if (name === "preview") {
      const id = ++previewRequest.current;
      setPreview("");
      api.current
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
    function outside(e) {
      if (!menuRoot.current?.contains(e.target)) setMenu(false);
    }
    function escape(e) {
      if (e.key === "Escape") {
        setMenu(false);
        setPanel("");
      }
      if (
        e.key === "?" &&
        !e.target.closest("input,textarea,select,dialog") &&
        !document.querySelector("dialog[open]")
      )
        setDialog("shortcuts");
    }
    document.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", escape);
    };
  }, []);
  function save() {
    const doc = api.current.document();
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }),
    );
    download(url, doc.title + ".forma.json");
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMenu(false);
  }
  async function openFile(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      if (file.size > 16 * 1024 * 1024)
        throw new Error("Choose a project smaller than 16 MB.");
      await api.current.load(validateProject(JSON.parse(await file.text())));
      notify("Project opened");
    } catch (err) {
      notify(
        err instanceof SyntaxError
          ? "This file is not valid JSON."
          : err.message,
      );
    }
  }
  async function exportImage() {
    if (exportLock.current) return;
    exportLock.current = true;
    setRendering(true);
    try {
      const url = await api.current.bitmap(format, scale);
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
  const changeTitle = () => {
    if (draft.trim() !== title) run("rename", draft);
    setDraft(draft.trim() || "Untitled design");
  };
  return (
    <div className="app">
      <header className="topbar">
        <Brand />
        <i className="separator brand-rule" />
        <div className="project-name">
          <input
            aria-label="Project title"
            ref={titleInput}
            maxLength={120}
            value={draft}
            disabled={!ready}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={changeTitle}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.target.blur();
            }}
            style={{
              width: Math.max(6, Math.min(18, draft.length + 0.5)) + "ch",
            }}
          />
          <div className="file-menu" ref={menuRoot}>
            <IconButton
              label="Project menu"
              icon={ChevronDown}
              onClick={() => setMenu(!menu)}
              disabled={!ready}
              aria-expanded={menu}
            />
            {menu && (
              <div className="menu">
                <button
                  onClick={() => {
                    setMenu(false);
                    titleInput.current.focus();
                    titleInput.current.select();
                  }}
                >
                  <Pencil />
                  Rename design
                </button>
                <button onClick={save}>
                  <FileDown />
                  Save project JSON
                </button>
                <button
                  onClick={() => {
                    setMenu(false);
                    fileInput.current.click();
                  }}
                >
                  <FolderOpen />
                  Open project JSON
                </button>
              </div>
            )}
          </div>
        </div>
        <span className="save-state">
          <CloudCheck size={15} />
          {storageStatus}
        </span>
        <div className="toolbar-actions">
          <div className="history-tools">
            <IconButton
              label="Undo"
              icon={Undo2}
              disabled={!ready || cursor === 0}
              onClick={() => run("travel", "undo")}
            />
            <IconButton
              label="Redo"
              icon={Redo2}
              disabled={!ready || cursor === entries.length - 1}
              onClick={() => run("travel", "redo")}
            />
          </div>
          <i className="separator action-rule" />
          <button
            className="action resize"
            disabled={!ready}
            onClick={() => modal("resize")}
            aria-label="Resize canvas"
          >
            <Scaling size={16} />
            <span>Resize</span>
          </button>
          <button
            className="action outlined"
            disabled={!ready}
            onClick={() => modal("preview")}
            aria-label="Preview design"
          >
            <Eye size={16} />
            <span>Preview</span>
          </button>
          <button
            className="primary export"
            disabled={!ready}
            onClick={() => modal("export")}
            aria-label="Export design"
          >
            <Download size={16} />
            <span>Export</span>
          </button>
        </div>
        <input
          className="sr-only"
          tabIndex={-1}
          type="file"
          accept=".json,application/json"
          ref={fileInput}
          onChange={openFile}
          aria-label="Load project file"
        />
      </header>
      <main className="workspace">
        {panel && (
          <button
            className="scrim"
            aria-label="Close panel"
            onClick={() => setPanel("")}
          />
        )}
        <Navigator
          run={run}
          modal={modal}
          mobile={panel === "document"}
          close={() => setPanel("")}
        />
        <div className="studio">
          <div className="mobile-panels">
            <IconButton
              label="Open document panel"
              icon={Layers3}
              onClick={() => setPanel("document")}
            />
            <IconButton
              label="Open canvas settings"
              icon={SlidersHorizontal}
              onClick={() => setPanel("settings")}
            />
          </div>
          <CanvasEditor api={api} notify={notify} />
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
              label="Zoom out"
              icon={Minus}
              onClick={() => run("zoomBy", 0.8)}
            />
            <button
              className="zoom-value"
              title="Reset zoom to 100%"
              onClick={() => run("zoomTo", 1)}
            >
              {Math.round(zoom * 100)}%
            </button>
            <IconButton
              label="Zoom in"
              icon={Plus}
              onClick={() => run("zoomBy", 1.25)}
            />
            <i className="separator" />
            <IconButton
              label="Fit artboard to screen"
              icon={Maximize}
              onClick={() => run("fit")}
            />
          </div>
        </div>
        <DocumentSettings
          run={run}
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
            <img src={useEditorStore.getState().thumbnail} alt="" />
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
