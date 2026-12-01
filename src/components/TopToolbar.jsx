import { useState, useEffect, useRef } from "react";
import {
  ChevronDown,
  CloudCheck,
  Download,
  Eye,
  FileDown,
  FolderOpen,
  Pencil,
  Redo2,
  Scaling,
  Undo2,
  Maximize,
  Minus,
  Plus,
} from "lucide-react";
import { IconButton } from "./Controls";
import { download, validateProject } from "../editor/project";
import { useEditorStore } from "../store/useEditorStore";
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
export default function TopToolbar({ modal, notify }) {
  const {
    commands,
    execute: run,
    title,
    zoom,
    entries,
    cursor,
    busy,
    storageStatus,
  } = useEditorStore();
  const ready = !!commands && !busy;
  const [draft, setDraft] = useState(title),
    [menu, setMenu] = useState(false);
  const fileInput = useRef(null),
    menuRoot = useRef(null),
    titleInput = useRef(null);
  useEffect(() => setDraft(title), [title]);
  useEffect(() => {
    const outside = (e) => {
      if (!menuRoot.current?.contains(e.target)) setMenu(false);
    };
    const escape = (e) => {
      if (e.key === "Escape") setMenu(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", escape);
    };
  }, []);
  function save() {
    const doc = commands.document();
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
      await commands.load(validateProject(JSON.parse(await file.text())));
      notify("Project opened");
    } catch (err) {
      notify(
        err instanceof SyntaxError
          ? "This file is not valid JSON."
          : err.message,
      );
    }
  }
  const changeTitle = () => {
    if (draft.trim() !== title) run("rename", draft);
    setDraft(draft.trim() || "Untitled design");
  };
  return (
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
              <button
                onClick={() => {
                  setMenu(false);
                  run("fit");
                }}
              >
                <Maximize />
                Fit to screen
              </button>
              <button
                onClick={() => {
                  setMenu(false);
                  run("zoomBy", 1.25);
                }}
              >
                <Plus />
                Zoom in
              </button>
              <button
                onClick={() => {
                  setMenu(false);
                  run("zoomBy", 0.8);
                }}
              >
                <Minus />
                Zoom out
              </button>
              {import.meta.env.VITE_SOURCE_ARCHIVE_URL && (
                <a
                  className="source-download"
                  href={import.meta.env.VITE_SOURCE_ARCHIVE_URL}
                  download
                >
                  <FileDown size={16} />
                  Download editor source
                </a>
              )}
              <button
                className="mobile-resize"
                onClick={() => {
                  setMenu(false);
                  modal("resize");
                }}
              >
                <Scaling />
                Resize canvas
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
        <div className="top-zoom">
          <IconButton
            label="Zoom out"
            icon={Minus}
            disabled={!ready}
            onClick={() => run("zoomBy", 0.8)}
          />
          <button
            title="Fit artboard to screen"
            disabled={!ready}
            onClick={() => run("fit")}
          >
            {Math.round(zoom * 100)}%
          </button>
          <IconButton
            label="Zoom in"
            icon={Plus}
            disabled={!ready}
            onClick={() => run("zoomBy", 1.25)}
          />
        </div>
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
  );
}
