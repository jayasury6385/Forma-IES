import { useRef } from "react";
import { backEffects, defaultBackdrop } from "../utils/textBackEffects";
import { textShapes, variations } from "../data/textShapes";

export function PosterButton({ execute, image, busy }) {
  return (
    <button
      className="library-action"
      disabled={busy || image?.type !== "image" || image.locked}
      title="Select an unlocked poster image. English OCR and foreground separation run on this device."
      onClick={() => execute("splitPoster")}
    >
      Split Poster (Text &amp; Objects)
    </button>
  );
}
export function ReplaceImage({ execute, disabled }) {
  const picker = useRef(null);
  return (
    <>
      <button
        className="library-action"
        disabled={disabled}
        onClick={() => picker.current.click()}
      >
        Replace Image
      </button>
      <input
        hidden
        ref={picker}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          const file = event.target.files[0];
          event.target.value = "";
          if (file) execute("replaceImage", file);
        }}
      />
    </>
  );
}
export function CreativeText({ object, execute, Slider, ColorField }) {
  const b = object.backdrop,
    s = object.textShape;
  const apply = (field, value, preview = false) =>
    execute("creativeText", field, value, preview);
  const patch = (values) => apply("backdrop", { ...b, ...values });
  return (
    <>
      <section>
        <h3>Text Back-Effects</h3>
        <label className="field-label">
          Backdrop
          <select
            value={b?.kind || ""}
            onChange={(e) =>
              apply(
                "backdrop",
                e.target.value
                  ? { ...defaultBackdrop, ...b, kind: e.target.value }
                  : null,
              )
            }
          >
            <option value="">None</option>
            {backEffects.map((kind) => (
              <option key={kind}>{kind}</option>
            ))}
          </select>
        </label>
        {b && (
          <>
            <ColorField
              label={
                {
                  Cloud: "Cloud fill",
                  "Long extrusion": "Shadow color",
                  "Ambient glow": "Glow color",
                  "Brush stroke": "Brush color",
                }[b.kind] || "Badge background"
              }
              value={b.color}
              onChange={(color) => patch({ color })}
            />
            {b.kind.includes("badge") && (
              <ColorField
                label="Border color"
                value={b.border}
                onChange={(border) => patch({ border })}
              />
            )}
            {[
              ["Opacity", "opacity", 0, 1, 0.01],
              ...(b.kind === "Long extrusion"
                ? [
                    ["Direction", "angle", 0, 360],
                    ["Depth", "depth", 0, 60],
                  ]
                : [["Padding", "size", 0, 80]]),
              ...(b.kind === "Ambient glow"
                ? [["Glow intensity", "intensity", 0, 50]]
                : []),
              ["Offset X", "x", -100, 100],
              ["Offset Y", "y", -100, 100],
            ].map(([label, key, min, max, step]) => (
              <Slider
                key={key}
                {...{ label, min, max, step }}
                value={b[key]}
                preview={(v) => apply("backdrop", { ...b, [key]: v }, true)}
                finish={() => execute("finalize", "Adjust text backdrop")}
              />
            ))}
          </>
        )}
      </section>
      <section>
        <h3>Text Shapes</h3>
        <label className="field-label">
          Silhouette
          <select
            value={s?.name || ""}
            onChange={(e) =>
              apply(
                "textShape",
                e.target.value
                  ? {
                      variation: Object.keys(variations)[0],
                      accent: "#9468d9",
                      ...s,
                      name: e.target.value,
                    }
                  : null,
              )
            }
          >
            <option value="">Natural text</option>
            {Array.from(new Set(textShapes.map((t) => t.category))).map(
              (category) => (
                <optgroup key={category} label={category}>
                  {textShapes
                    .filter((t) => t.category === category)
                    .map((t) => (
                      <option key={t.name}>{t.name}</option>
                    ))}
                </optgroup>
              ),
            )}
          </select>
        </label>
        {s && (
          <>
            {Object.keys(variations).map((variation) => (
              <button
                className="library-action"
                key={variation}
                aria-pressed={s.variation === variation}
                onClick={() => apply("textShape", { ...s, variation })}
              >
                {variation}
                {s.variation === variation ? " ✓" : ""}
              </button>
            ))}
            <ColorField
              label="Secondary color"
              value={s.accent}
              onChange={(accent) => apply("textShape", { ...s, accent })}
            />
          </>
        )}
      </section>
    </>
  );
}
