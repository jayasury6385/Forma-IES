import { PosterButton } from "./CreativeTools";
import { premiumPalette } from "../data/presets";
import { useRef, useState } from "react";
import {
  LayoutTemplate,
  Type,
  Shapes,
  ImagePlus,
  PaintBucket,
  Layers3,
  X,
  Square,
  Circle,
  Triangle,
  Star,
  Minus,
  Upload,
  Plus,
  Keyboard,
} from "lucide-react";
import { useEditorStore } from "../store/useEditorStore";
import { templates } from "../editor/templates";
import { textPairs, textStyles } from "../editor/assets";
import { Navigator } from "./DocumentPanels";
const previews = import.meta.glob("../assets/templates/*.png", {
  eager: true,
  import: "default",
});
const tabs = [
  ["Templates", LayoutTemplate],
  ["Text", Type],
  ["Elements", Shapes],
  ["Uploads", ImagePlus],
  ["Background", PaintBucket],
  ["Document", Layers3],
];
const colors = [
  "#ffffff",
  "#f5f3eb",
  "#252526",
  "#674ac9",
  "#c6f578",
  "#ffc6b6",
  "#ff542d",
  "#294de1",
];
const blends = [
  ["#f6c3d4", "#a392fc"],
  ["#ffb478", "#f45a49"],
  ["#c6f578", "#63bcc6"],
  ["#354d81", "#151336"],
];
function UploadButton({ background = false, close }) {
  const file = useRef(null),
    execute = useEditorStore((s) => s.execute);
  return (
    <>
      <button
        className={background ? "library-action" : "upload-box"}
        onClick={() => file.current.click()}
      >
        {background ? <ImagePlus size={17} /> : <Upload size={25} />}
        <strong>
          {background ? "Choose background image" : "Choose images"}
        </strong>
        {!background && <small>PNG, JPG, WebP</small>}
      </button>
      <input
        ref={file}
        hidden
        type="file"
        multiple={!background}
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const files = Array.from(e.target.files);
          e.target.value = "";
          if (files.length) {
            execute("upload", files, null, background);
            close();
          }
        }}
      />
    </>
  );
}
function BackgroundTools({ close }) {
  const { execute, paperColor } = useEditorStore();
  const [first, setFirst] = useState("#f6c3d4"),
    [last, setLast] = useState("#a392fc"),
    [direction, setDirection] = useState("diagonal");
  return (
    <div className="asset-groups">
      <section>
        <h3>Premium Palette</h3>
        <div className="palette-grid">
          {premiumPalette.map(({ name, colors }) => (
            <button
              key={name}
              className="palette-item"
              title={colors.join(" → ")}
              onClick={() => execute("palette", name)}
            >
              <span
                style={{
                  background:
                    colors.length === 1
                      ? colors[0]
                      : "linear-gradient(135deg," + colors.join(",") + ")",
                }}
              />
              <strong>{name}</strong>
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3>Solid color</h3>
        <div className="swatches">
          {colors.map((c) => (
            <button
              key={c}
              aria-label={"Use color " + c}
              style={{ background: c }}
              onClick={() => execute("color", c)}
            />
          ))}
        </div>
        <label className="color-field">
          <span style={{ background: paperColor }} />
          <b>{paperColor.toUpperCase()}</b>
          <input
            type="color"
            aria-label="Custom background color"
            value={paperColor}
            onChange={(e) => execute("color", e.target.value)}
          />
        </label>
      </section>
      <section>
        <h3>Gradient</h3>
        <div className="blend-grid">
          {blends.map(([a, b]) => (
            <button
              key={a}
              style={{
                background: "linear-gradient(135deg," + a + "," + b + ")",
              }}
              aria-label={"Apply gradient " + a + " to " + b}
              onClick={() => {
                setFirst(a);
                setLast(b);
                execute("gradient", a, b, direction);
              }}
            />
          ))}
        </div>
        <div className="two-cols">
          {[
            [first, setFirst, "Start"],
            [last, setLast, "End"],
          ].map(([v, set, label]) => (
            <label key={label} className="mini-color">
              {label}
              <input
                type="color"
                value={v}
                aria-label={label + " color"}
                onChange={(e) => set(e.target.value)}
              />
            </label>
          ))}
        </div>
        <select
          aria-label="Gradient direction"
          value={direction}
          onChange={(e) => setDirection(e.target.value)}
        >
          {["diagonal", "horizontal", "vertical"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <button
          className="library-action"
          onClick={() => execute("gradient", first, last, direction)}
        >
          Apply gradient
        </button>
      </section>
      <section>
        <h3>Background image</h3>
        <UploadButton background close={close} />
      </section>
    </div>
  );
}
export default function LeftSidebar({ mobile, close, modal }) {
  const { execute, busy, canvas } = useEditorStore();
  const [tab, setTab] = useState("Templates");
  const add = (command, value) => {
    execute(command, value);
    close();
  };
  return (
    <aside
      className={"panel asset-sidebar " + (mobile ? "mobile-open" : "")}
      aria-label="Assets"
      inert={!canvas || busy}
    >
      <div
        className="asset-rail"
        role="tablist"
        aria-label="Asset tools"
        aria-orientation="vertical"
      >
        {tabs.map(([name, Icon]) => (
          <button
            key={name}
            role="tab"
            aria-selected={tab === name}
            onClick={() => setTab(name)}
            className={tab === name ? "selected" : ""}
          >
            <Icon size={20} strokeWidth={1.65} />
            <span>{name}</span>
          </button>
        ))}
        <button
          className="rail-help"
          aria-label="Keyboard shortcuts"
          onClick={() => modal("shortcuts")}
        >
          <Keyboard size={19} />
        </button>
      </div>
      {tab === "Document" ? (
        <Navigator run={execute} mobile={mobile} close={close} modal={modal} />
      ) : (
        <div className="asset-content" role="tabpanel" aria-label={tab}>
          <div className="panel-heading">
            <h2>{tab}</h2>
            <button
              aria-label="Close assets"
              onClick={close}
              className="mobile-only icon-button"
            >
              <X size={16} />
            </button>
          </div>
          <div className="asset-scroll">
            {tab === "Templates" && (
              <div className="template-list">
                {templates.map((t) => (
                  <button
                    className="template-card"
                    key={t.key}
                    onClick={() => add("applyTemplate", t.project)}
                  >
                    <div className={"template-preview " + t.key}>
                      <img
                        src={previews["../assets/templates/" + t.key + ".png"]}
                        alt=""
                      />
                    </div>
                    <strong>{t.project.title}</strong>
                    <small>{t.category}</small>
                  </button>
                ))}
              </div>
            )}
            {tab === "Text" && (
              <div className="asset-groups">
                <section>
                  <h3>Add text</h3>
                  {Object.keys(textStyles).map((name, i) => (
                    <button
                      key={name}
                      className={"text-add style-" + i}
                      onClick={() => add("addText", name)}
                    >
                      {name}
                      <Plus size={14} />
                    </button>
                  ))}
                </section>
                <section>
                  <h3>Font combinations</h3>
                  {textPairs.map((p, i) => (
                    <button
                      key={p.name}
                      className={"font-pair pair-" + i}
                      aria-label={"Add " + p.name + " combination"}
                      onClick={() => add("addPair", p)}
                    >
                      <b
                        style={{
                          fontFamily: p.family,
                          fontStyle: p.italic ? "italic" : "normal",
                        }}
                      >
                        {p.title}
                      </b>
                      <small>{p.caption}</small>
                    </button>
                  ))}
                </section>
              </div>
            )}
            {tab === "Elements" && (
              <div className="asset-groups">
                <section>
                  <h3>Basic shapes</h3>
                  <div className="shape-grid">
                    {[
                      ["Rectangle", Square],
                      ["Circle", Circle],
                      ["Triangle", Triangle],
                      ["Star", Star],
                      ["Line", Minus],
                    ].map(([n, Icon]) => (
                      <button key={n} onClick={() => add("addShape", n)}>
                        <Icon size={30} />
                        <span>{n}</span>
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            )}
            {tab === "Uploads" && (
              <div className="asset-groups">
                <UploadButton close={close} />
                <PosterButton
                  execute={execute}
                  image={canvas?.getActiveObject()}
                  busy={busy}
                />
                <p className="upload-hint">
                  Or drop images directly onto the canvas.
                </p>
              </div>
            )}
            {tab === "Background" && <BackgroundTools close={close} />}
          </div>
        </div>
      )}
    </aside>
  );
}
