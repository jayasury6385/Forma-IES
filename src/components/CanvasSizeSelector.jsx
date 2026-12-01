import { useState } from "react";
import { Search, Link2, Unlink2, Check } from "lucide-react";
import { canvasPresets } from "../data/presets";
import { validSize } from "../editor/project";
import { Modal, IconButton } from "./Controls";
const categories = [...new Set(canvasPresets.map((p) => p.category))];
export default function CanvasSizeSelector({ size, name, resize, close }) {
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState("All");
  const [width, setWidth] = useState(String(size.width)),
    [height, setHeight] = useState(String(size.height));
  const [ratio, setRatio] = useState(null);
  function setDimension(side, raw) {
    (side === "width" ? setWidth : setHeight)(raw);
    if (ratio && raw !== "" && Number(raw) > 0) {
      (side === "width" ? setHeight : setWidth)(
        String(
          Math.round(
            side === "width" ? Number(raw) / ratio : Number(raw) * ratio,
          ),
        ),
      );
    }
  }
  function apply(w, h, preset) {
    if (validSize(w) && validSize(h)) {
      resize(w, h, preset);
      close();
    }
  }
  const terms = query.trim().toLowerCase().replaceAll("×", "x").split(/\s+/);
  const matches = canvasPresets.filter((p) => {
    const label = [p.category, p.name, p.width + "x" + p.height]
      .join(" ")
      .toLowerCase();
    return (
      (category === "All" || p.category === category) &&
      terms.every((t) => label.includes(t))
    );
  });
  return (
    <Modal title="Resize canvas" close={close}>
      <div className="resize-selector">
        <label className="search-box">
          <Search size={15} />
          <input
            autoFocus
            aria-label="Search canvas sizes"
            placeholder="Search name or dimensions"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="size-categories">
          {["All", ...categories].map((c) => (
            <button
              key={c}
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="size-results">
          {categories.map((c) => {
            const group = matches.filter((p) => p.category === c);
            return (
              group.length > 0 && (
                <section key={c}>
                  <h3>{c}</h3>
                  {group.map((p) => (
                    <button
                      key={p.name}
                      className="size-option"
                      onClick={() => apply(p.width, p.height, p.name)}
                    >
                      <span className="size-symbol">
                        <i
                          style={{
                            width: 22 * Math.min(1, p.width / p.height),
                            height: 22 * Math.min(1, p.height / p.width),
                          }}
                        />
                      </span>
                      <strong>{p.name}</strong>
                      <small>
                        {p.width} × {p.height}
                      </small>
                      {name === p.name && <Check size={13} />}
                    </button>
                  ))}
                </section>
              )
            );
          })}
          {!matches.length && <p className="hint">No matching sizes.</p>}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            apply(+width, +height, "Custom size");
          }}
        >
          <h3>Custom size</h3>
          <div className="custom-dims">
            <label className="field-label">
              Width (px)
              <input
                type="number"
                min={64}
                max={4096}
                required
                value={width}
                onChange={(e) => setDimension("width", e.target.value)}
              />
            </label>
            <IconButton
              label={ratio ? "Unlock aspect ratio" : "Lock aspect ratio"}
              icon={ratio ? Link2 : Unlink2}
              active={!!ratio}
              aria-pressed={!!ratio}
              disabled={!ratio && (!validSize(+width) || !validSize(+height))}
              onClick={() => setRatio(ratio ? null : +width / +height)}
            />
            <label className="field-label">
              Height (px)
              <input
                type="number"
                min={64}
                max={4096}
                required
                value={height}
                onChange={(e) => setDimension("height", e.target.value)}
              />
            </label>
          </div>
          <button
            className="primary full"
            disabled={!validSize(+width) || !validSize(+height)}
          >
            Apply custom size
          </button>
        </form>
      </div>
    </Modal>
  );
}
