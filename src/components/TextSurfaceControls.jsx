import { useEffect, useRef } from "react";
import { materials, materialTile } from "../utils/textMaterials";
import { frontEffects } from "../utils/textFrontEffects";

function Sample({ name }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.getContext("2d").drawImage(materialTile(name, 48), 0, 0);
  }, [name]);
  return <canvas width="48" height="48" ref={ref} aria-hidden="true" />;
}
export function TextSurfaceControls({ object, execute, Slider, ColorField }) {
  const overlay = object.frontOverlay;
  const change = (patch, preview = false) =>
    execute("creativeText", "frontOverlay", { ...overlay, ...patch }, preview);
  return (
    <>
      <section>
        <h3>Text Fill Materials</h3>
        <div className="material-grid">
          {materials.map((name) => (
            <button
              key={name}
              aria-pressed={object.fill?.material === name}
              onClick={() => execute("material", name)}
            >
              <Sample name={name} />
              <span>{name}</span>
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3>Front Overlay (On Top of Text)</h3>
        <label className="field-label">
          Overlay
          <select
            value={overlay?.kind || ""}
            onChange={(e) =>
              execute(
                "creativeText",
                "frontOverlay",
                e.target.value
                  ? {
                      color: "#ffffff",
                      intensity: 0.8,
                      ...overlay,
                      kind: e.target.value,
                    }
                  : null,
              )
            }
          >
            <option value="">None</option>
            {frontEffects.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        {overlay && (
          <>
            <ColorField
              label="Overlay color"
              value={overlay.color}
              onChange={(color) => change({ color })}
            />
            <Slider
              label="Intensity"
              value={Math.round(overlay.intensity * 100)}
              min={0}
              max={100}
              suffix="%"
              preview={(n) => change({ intensity: n / 100 }, true)}
              finish={() => execute("finalize", "Adjust front overlay")}
            />
          </>
        )}
      </section>
    </>
  );
}
