import { useState } from "react";
import {
  ChevronDown,
  Eye,
  EyeOff,
  Frame,
  Image,
  Keyboard,
  Layers3,
  Spline,
  Type,
  X,
  Check,
  Clock3,
  Square,
  SlidersHorizontal,
  Grid2X2,
  Sun,
  Moon,
} from "lucide-react";
import { useEditorStore } from "../store/useEditorStore";
import { PRESETS } from "../editor/project";
import { Toggle } from "./Controls";

function LayerIcon({ layer }) {
  const Icon =
    layer.type === "image" ? Image : /text/i.test(layer.type) ? Type : Spline;
  return <Icon size={16} strokeWidth={1.65} />;
}
export function Navigator({ run, modal, mobile, close }) {
  const { layers, selection, size, thumbnail, entries, cursor, busy } =
    useEditorStore();
  const [tab, setTab] = useState("Layers");
  const preset = PRESETS.find(
    (p) => p.width === size.width && p.height === size.height,
  );
  return (
    <aside
      className={"panel navigator " + (mobile ? "mobile-open" : "")}
      inert={busy}
    >
      <div className="panel-heading">
        <h2>Document</h2>
        <span className="desktop-only">
          <Layers3 size={17} />
        </span>
        <button
          className="mobile-only icon-button"
          aria-label="Close document panel"
          onClick={close}
        >
          <X size={17} />
        </button>
      </div>
      <section className="artboards-section">
        <div className="section-heading">
          <h3>Artboards</h3>
          <span className="count">1</span>
        </div>
        <button
          className="artboard-card"
          onClick={() => {
            run("fit");
            close();
          }}
        >
          <span className="mini-sheet">
            {thumbnail && <img src={thumbnail} alt="" />}
          </span>
          <span>
            <strong>Artboard 1</strong>
            <small>{preset?.name || "Custom size"}</small>
          </span>
          <span className="selected-dot" />
        </button>
      </section>
      <div className="tab-bar" role="tablist" aria-label="Document navigation">
        {["Layers", "History"].map((t) => (
          <button
            role="tab"
            key={t}
            aria-selected={tab === t}
            className={tab === t ? "chosen" : ""}
            onClick={() => setTab(t)}
          >
            {t}
            {t === "Layers" && <span className="count">{layers.length}</span>}
          </button>
        ))}
      </div>
      <div className="layer-list" role="tabpanel" aria-label={tab}>
        {tab === "Layers"
          ? layers.map((layer) => (
              <div
                key={layer.id}
                className={
                  "layer-row " +
                  (selection.includes(layer.id) ? "selected " : "") +
                  (layer.visible ? "" : "muted-layer")
                }
              >
                <button
                  className="layer-select"
                  disabled={!layer.visible}
                  onClick={() => {
                    run("select", layer.id);
                    close();
                  }}
                >
                  <span className="layer-icon">
                    <LayerIcon layer={layer} />
                  </span>
                  <span>{layer.name}</span>
                </button>
                <button
                  className="visibility"
                  aria-label={(layer.visible ? "Hide " : "Show ") + layer.name}
                  onClick={() => run("visibility", layer.id)}
                >
                  {layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                </button>
              </div>
            ))
          : entries
              .map((entry, i) => (
                <button
                  key={i}
                  className={"history-row " + (cursor === i ? "current" : "")}
                  onClick={() => run("travel", i)}
                >
                  <Clock3 size={15} />
                  <span>{entry.label}</span>
                  {cursor === i && <Check size={14} />}
                </button>
              ))
              .reverse()}
      </div>
      <button className="shortcuts-link" onClick={() => modal("shortcuts")}>
        <Keyboard size={16} />
        Keyboard shortcuts<span>?</span>
      </button>
    </aside>
  );
}
export function DocumentSettings({
  run,
  modal,
  mobile,
  close,
  theme,
  setTheme,
}) {
  const {
    size,
    snap,
    grid,
    update,
    paperColor: color,
    busy,
  } = useEditorStore();
  const preset = PRESETS.find(
    (p) => p.width === size.width && p.height === size.height,
  );
  return (
    <aside
      className={"panel settings " + (mobile ? "mobile-open" : "")}
      inert={busy}
    >
      <div className="panel-heading">
        <h2>Canvas settings</h2>
        <span className="desktop-only">
          <SlidersHorizontal size={16} />
        </span>
        <button
          className="mobile-only icon-button"
          aria-label="Close canvas settings"
          onClick={close}
        >
          <X size={17} />
        </button>
      </div>
      <section>
        <div className="section-heading">
          <h3>Artboard</h3>
          <Frame size={15} />
        </div>
        <label className="field-label" htmlFor="preset">
          Preset
        </label>
        <div className="select-wrap">
          <select
            id="preset"
            value={preset?.name || "Custom size"}
            onChange={(e) => {
              const p = PRESETS.find((p) => p.name === e.target.value);
              if (p) run("resize", p.width, p.height);
              else modal("resize");
            }}
          >
            {[...PRESETS.map((p) => p.name), "Custom size"].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <ChevronDown size={14} />
        </div>
        <div className="two-cols dimensions">
          {[
            ["W", size.width],
            ["H", size.height],
          ].map(([k, v]) => (
            <button
              key={k}
              onClick={() => modal("resize")}
              aria-label={"Resize " + (k === "W" ? "width" : "height")}
            >
              <span>{k}</span>
              {v}
              <small>px</small>
            </button>
          ))}
        </div>
      </section>
      <section>
        <div className="section-heading">
          <h3>Appearance</h3>
          <Square size={15} />
        </div>
        <label className="field-label" htmlFor="paper">
          Paper color
        </label>
        <label className="color-field">
          <span style={{ background: color }} />
          <b>{color.toUpperCase()}</b>
          <input
            id="paper"
            type="color"
            value={color}
            onChange={(e) => run("color", e.target.value)}
          />
          <ChevronDown size={13} />
        </label>
      </section>
      <section>
        <div className="section-heading">
          <h3>Workspace</h3>
          <Grid2X2 size={15} />
        </div>
        <Toggle
          label="Dot grid"
          checked={grid}
          onChange={() => update({ grid: !grid })}
        />
        <Toggle
          label="Smart guides"
          checked={snap}
          onChange={() => update({ snap: !snap })}
        />
        <span className="field-label theme-label">Theme</span>
        <div className="theme-control">
          {[
            ["light", Sun],
            ["dark", Moon],
          ].map(([name, Icon]) => (
            <button
              key={name}
              aria-pressed={theme === name}
              onClick={() => setTheme(name)}
              className={theme === name ? "chosen" : ""}
            >
              <Icon size={14} />
              {name === "light" ? "Light" : "Dark"}
            </button>
          ))}
        </div>
      </section>
    </aside>
  );
}
