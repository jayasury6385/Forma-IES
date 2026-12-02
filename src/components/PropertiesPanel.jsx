import { TextSurfaceControls } from "./TextSurfaceControls";
import { useEffect, useRef, useState } from "react";
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Bold,
  Italic,
  Underline,
  FlipHorizontal2,
  FlipVertical2,
  LockKeyhole,
  LockKeyholeOpen,
  Copy,
  Trash2,
  BringToFront,
  SendToBack,
  ChevronUp,
  ChevronDown,
  X,
  Settings2,
  Plus,
  ScanLine,
  LoaderCircle,
} from "lucide-react";
import { useEditorStore } from "../store/useEditorStore";
import { pickerHex } from "../editor/textAppearance";
import { CreativeText, PosterButton, ReplaceImage } from "./CreativeTools";
import FontPicker from "./FontPicker";
import { ImageEffectGallery, TextEffectGallery } from "./EffectGallery";
import { cornerRadius } from "../editor/effects";
import { Color } from "fabric";
import { filterValue } from "../editor/inspector";
import { DocumentSettings } from "./DocumentPanels";
import { IconButton, Toggle } from "./Controls";

function NumberField({
  label,
  value,
  onChange,
  min = -100000,
  max = 100000,
  step = "any",
}) {
  const rounded = Math.round(value * 100) / 100;
  const [draft, setDraft] = useState(String(rounded));
  useEffect(() => setDraft(String(rounded)), [rounded]);
  function finish() {
    const n = Number(draft);
    if (draft.trim() !== "" && Number.isFinite(n) && n >= min && n <= max) {
      if (n !== rounded) onChange(n);
    } else setDraft(String(rounded));
  }
  return (
    <label className="number-field">
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={finish}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.target.blur();
        }}
      />
    </label>
  );
}
function ColorField({ label, value, onChange }) {
  return (
    <label className="inspector-color">
      <span>{label}</span>
      <input
        type="color"
        value={pickerHex(value)}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
function Slider({
  label,
  value,
  min = 0,
  max = 100,
  preview,
  finish,
  suffix = "",
  step = 1,
}) {
  const [draft, setDraft] = useState(value);
  const pending = useRef(false);
  useEffect(() => {
    if (!pending.current) setDraft(value);
  }, [value]);
  function end() {
    if (pending.current) {
      pending.current = false;
      finish();
    }
  }
  return (
    <label className="slider-field">
      <span>
        {label}
        <output>
          {draft}
          {suffix}
        </output>
      </span>
      <input
        type="range"
        step={step}
        aria-label={label}
        min={min}
        max={max}
        value={draft}
        onChange={(e) => {
          const n = +e.target.value;
          pending.current = true;
          setDraft(n);
          preview(n);
        }}
        onPointerUp={end}
        onKeyUp={end}
        onBlur={end}
        onLostPointerCapture={end}
        onPointerCancel={end}
      />
    </label>
  );
}
const swatches = [
  "#171719",
  "#ffffff",
  "#ee503b",
  "#f5a524",
  "#e7d84c",
  "#278965",
  "#3576df",
  "#8154ce",
];

function HexField({ value, onChange }) {
  const [draft, setDraft] = useState(value);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setDraft(value);
    setInvalid(false);
  }, [value]);
  function normalized(raw) {
    const digits = raw.trim().replace(/^#/, "");
    if (!/^(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(digits)) return null;
    return (
      "#" +
      (digits.length === 3
        ? [...digits].map((c) => c + c).join("")
        : digits
      ).toLowerCase()
    );
  }
  function finish() {
    const next = normalized(draft);
    setInvalid(!next);
    if (next) {
      setDraft(next);
      if (next !== value) onChange(next);
    }
  }
  return (
    <label className="number-field">
      <span>Hex color</span>
      <input
        type="text"
        value={draft}
        maxLength={7}
        spellCheck={false}
        aria-invalid={invalid}
        onChange={(e) => {
          const raw = e.target.value;
          setDraft(raw);
          setInvalid(false);
          const next = normalized(raw);
          if (next && raw.replace(/^#/, "").length === 6 && next !== value)
            onChange(next);
        }}
        onBlur={finish}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setDraft(value);
            setInvalid(false);
          }
        }}
      />
      {invalid && <small>Enter a 3- or 6-digit hex color.</small>}
    </label>
  );
}

function TextPaint({ object, execute }) {
  // Fabric draws character styles ahead of the object's default paint.
  const style = object.text?.length
    ? object.getStyleAtPosition(0, true)
    : object;
  const fill = style.fill ?? object.fill;
  const gradient = fill?.type === "linear",
    stops = gradient ? fill.colorStops : [];
  const color = pickerHex(gradient ? stops[0]?.color : fill, "#242427");
  const last = pickerHex(stops.at(-1)?.color, "#8154ce");
  const highlight =
    style.textBackgroundColor ?? object.textBackgroundColor ?? "";
  const hasHighlight = !!highlight && highlight !== "transparent";
  const apply = (values, preview = false) =>
    execute("textStyle", values, preview);
  return (
    <>
      <section>
        <h3>Text fill</h3>
        <div className="paint-modes">
          <button
            aria-pressed={!gradient}
            onClick={() => apply({ fill: color })}
          >
            Solid
          </button>
          <button
            aria-pressed={gradient}
            onClick={() => execute("textGradient", color, last)}
          >
            Gradient
          </button>
        </div>
        {gradient ? (
          <div className="gradient-controls">
            <div
              className="gradient-sample"
              style={{
                background: "linear-gradient(90deg," + color + "," + last + ")",
              }}
            />
            <div className="two-cols">
              <ColorField
                label="Gradient start"
                value={color}
                onChange={(v) => execute("textGradient", v, last)}
              />
              <ColorField
                label="Gradient end"
                value={last}
                onChange={(v) => execute("textGradient", color, v)}
              />
            </div>
          </div>
        ) : (
          <>
            <div className="two-cols">
              <ColorField
                label="Text fill color"
                value={color}
                onChange={(fill) => apply({ fill })}
              />
              <HexField value={color} onChange={(fill) => apply({ fill })} />
            </div>
            <div className="text-swatches" aria-label="Preset text colors">
              {swatches.map((fill) => (
                <button
                  key={fill}
                  type="button"
                  title={fill}
                  aria-label={"Set text color " + fill}
                  aria-pressed={color === fill}
                  style={{ background: fill }}
                  onClick={() => apply({ fill })}
                />
              ))}
            </div>
          </>
        )}
      </section>
      <section>
        <Toggle
          label="Text highlight"
          checked={hasHighlight}
          onChange={() =>
            apply({ textBackgroundColor: hasHighlight ? "" : "#fff1a8" })
          }
        />
        {hasHighlight && (
          <div className="two-cols">
            <ColorField
              label="Highlight color"
              value={highlight}
              onChange={(textBackgroundColor) => apply({ textBackgroundColor })}
            />
            <button
              className="clear-highlight"
              onClick={() => apply({ textBackgroundColor: "" })}
            >
              Clear highlight
            </button>
          </div>
        )}
      </section>
      <section>
        <h3>Outline</h3>
        <ColorField
          label="Outline color"
          value={style.stroke || object.stroke || "#242427"}
          onChange={(stroke) =>
            apply({
              stroke,
              strokeWidth: (style.strokeWidth ?? object.strokeWidth) || 1,
            })
          }
        />
        <Slider
          label="Outline width"
          max={10}
          step={0.1}
          value={
            style.stroke ? (style.strokeWidth ?? object.strokeWidth ?? 0) : 0
          }
          suffix=" px"
          preview={(strokeWidth) =>
            apply(
              {
                stroke: style.stroke || object.stroke || "#242427",
                strokeWidth,
              },
              true,
            )
          }
          finish={() => execute("finalize", "Change text outline")}
        />
      </section>
    </>
  );
}
function TextSettings({ object, execute, fonts }) {
  const file = useRef(null),
    style = object.text?.length ? object.getStyleAtPosition(0, true) : object,
    family = style.fontFamily ?? object.fontFamily;
  const apply = (v) => execute("textStyle", v);
  const shadow = object.shadow;
  const changeShadow = (patch, preview = false) =>
    execute(
      "shadow",
      {
        color: shadow?.color || "#242127",
        blur: shadow?.blur ?? 7,
        offsetX: shadow?.offsetX ?? 4,
        offsetY: shadow?.offsetY ?? 6,
        ...patch,
      },
      preview,
    );
  return (
    <>
      <section>
        <h3>Typography</h3>
        <FontPicker
          family={family}
          fonts={fonts}
          choose={(name) => execute("setFont", name)}
        />
        <button className="import-font" onClick={() => file.current.click()}>
          <Plus size={13} />
          Import WOFF2 font
        </button>
        <input
          ref={file}
          hidden
          type="file"
          accept=".woff2"
          onChange={(e) => {
            const f = e.target.files[0];
            e.target.value = "";
            if (f) execute("addFont", f);
          }}
        />
        <div className="two-cols">
          <NumberField
            label="Font size"
            value={style.fontSize ?? object.fontSize}
            min={1}
            max={2000}
            onChange={(fontSize) => apply({ fontSize })}
          />
        </div>
        <div className="format-tools">
          <IconButton
            label="Bold"
            icon={Bold}
            active={style.fontWeight === "bold" || +style.fontWeight >= 600}
            onClick={() =>
              execute("fontStyle", {
                fontWeight:
                  style.fontWeight === "bold" || +style.fontWeight >= 600
                    ? 400
                    : 700,
              })
            }
          />
          <IconButton
            label="Italic"
            icon={Italic}
            active={style.fontStyle === "italic"}
            onClick={() =>
              execute("fontStyle", {
                fontStyle: style.fontStyle === "italic" ? "normal" : "italic",
              })
            }
          />
          <IconButton
            label="Underline"
            icon={Underline}
            active={style.underline}
            onClick={() => apply({ underline: !style.underline })}
          />
        </div>
        <div className="format-tools">
          {[
            ["left", AlignLeft],
            ["center", AlignCenter],
            ["right", AlignRight],
            ["justify", AlignJustify],
          ].map(([a, I]) => (
            <IconButton
              key={a}
              label={"Align " + a}
              icon={I}
              active={object.textAlign === a}
              onClick={() => apply({ textAlign: a })}
            />
          ))}
        </div>
        <div className="two-cols">
          <NumberField
            label="Letter spacing (em)"
            min={-0.2}
            max={3}
            step=".01"
            value={object.charSpacing / 1000}
            onChange={(n) => apply({ charSpacing: n * 1000 })}
          />
          <NumberField
            label="Line height"
            min={0.3}
            max={5}
            step=".05"
            value={object.lineHeight}
            onChange={(lineHeight) => apply({ lineHeight })}
          />
        </div>
      </section>
      <TextEffectGallery execute={execute} />
      <TextSurfaceControls
        object={object}
        execute={execute}
        Slider={Slider}
        ColorField={ColorField}
      />
      <CreativeText
        object={object}
        execute={execute}
        Slider={Slider}
        ColorField={ColorField}
      />
      <TextPaint object={object} execute={execute} />
      <section>
        <Toggle
          label="Text shadow"
          checked={!!shadow}
          onChange={() => (shadow ? execute("shadow", null) : changeShadow({}))}
        />
        {shadow && (
          <div>
            <ColorField
              label="Shadow color"
              value={shadow.color}
              onChange={(color) => changeShadow({ color })}
            />
            {[
              ["Blur", "blur", 0, 200],
              ["Offset X", "offsetX", -200, 200],
              ["Offset Y", "offsetY", -200, 200],
            ].map(([label, key, min, max]) => (
              <Slider
                key={key}
                label={label}
                min={min}
                max={max}
                value={shadow[key]}
                suffix=" px"
                preview={(n) => changeShadow({ [key]: n }, true)}
                finish={() => execute("finalize", "Change text shadow")}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
function BackgroundRemoval({ execute, locked, busy }) {
  const progress = useEditorStore((s) => s.removalProgress);
  return (
    <>
      <button
        className="primary remove-background"
        disabled={locked || busy}
        title="Processes on this device. First use downloads about 56 MB."
        aria-busy={!!progress}
        onClick={() => execute("removeBackground")}
      >
        {progress ? (
          <LoaderCircle size={16} className="spin" />
        ) : (
          <ScanLine size={16} />
        )}
        {progress ? progress.stage + "…" : "Remove Background"}
      </button>
      {progress && (
        <div className="cutout-progress" role="status">
          <span>
            {progress.stage}
            {progress.percent !== null ? " · " + progress.percent + "%" : ""}
          </span>
          <progress
            aria-label={progress.stage}
            max={100}
            value={progress.percent ?? undefined}
          />
          <button
            type="button"
            className="cancel-removal"
            onClick={() => execute("cancelRemoval")}
          >
            Cancel processing
          </button>
        </div>
      )}
    </>
  );
}
function ImageSettings({ object, execute }) {
  return (
    <section>
      <h3>Image effects</h3>
      <ImageEffectGallery object={object} execute={execute} />
      <h3>Image adjustments</h3>
      <div className="format-tools">
        <IconButton
          label="Flip horizontal"
          icon={FlipHorizontal2}
          active={object.flipX}
          onClick={() => execute("properties", { flipX: !object.flipX })}
        />
        <IconButton
          label="Flip vertical"
          icon={FlipVertical2}
          active={object.flipY}
          onClick={() => execute("properties", { flipY: !object.flipY })}
        />
      </div>
      <label className="field-label">
        Center crop
        <select
          defaultValue=""
          onChange={(e) => {
            if (e.target.value !== "") {
              execute("crop", +e.target.value);
              e.target.value = "";
            }
          }}
        >
          <option value="">Choose aspect ratio</option>
          <option value="0">Original image</option>
          <option value="1">Square · 1:1</option>
          <option value={16 / 9}>Landscape · 16:9</option>
          <option value={4 / 5}>Portrait · 4:5</option>
        </select>
      </label>
      {["brightness", "contrast", "saturation", "blur", "vignette"].map((k) => (
        <Slider
          key={k}
          label={k[0].toUpperCase() + k.slice(1)}
          min={k === "blur" || k === "vignette" ? 0 : -100}
          value={Math.round(filterValue(object, k) * 100)}
          preview={(n) => execute("imageFilter", k, n / 100, true)}
          finish={() => execute("finalize", "Adjust " + k)}
        />
      ))}
      <Slider
        label="Shadow intensity"
        suffix="%"
        value={
          object.shadow
            ? Math.round(new Color(object.shadow.color).getAlpha() * 100)
            : 0
        }
        preview={(v) => execute("imageShadow", v / 100, true)}
        finish={() => execute("finalize", "Adjust image shadow")}
      />
      <Slider
        label="Rounded corners"
        suffix=" px"
        max={Math.floor(Math.min(object.width, object.height) / 2)}
        value={Math.round(cornerRadius(object))}
        preview={(v) => execute("corners", v, true)}
        finish={() => execute("finalize", "Round image corners")}
      />
    </section>
  );
}
export default function PropertiesPanel(props) {
  const { canvas, execute, customFonts, busy, selection, removalProgress } =
    useEditorStore();
  const objects = canvas?.getActiveObjects() || [],
    obj = objects[0],
    single = objects.length === 1;
  if (!obj) return <DocumentSettings {...props} run={execute} />;
  const locked = objects.some((o) => o.locked),
    allLocked = objects.every((o) => o.locked),
    text = single && "fontFamily" in obj,
    image = single && obj.type === "image";
  const title = single ? obj.name : objects.length + " layers";
  const apply = (v) => execute("properties", v);
  return (
    <aside
      key={selection.join("|")}
      className={
        "panel settings inspector " + (props.mobile ? "mobile-open" : "")
      }
      inert={busy && !removalProgress}
    >
      <div className="panel-heading">
        <h2>Properties</h2>
        <span className="desktop-only">
          <Settings2 size={16} />
        </span>
        <button
          className="mobile-only icon-button"
          aria-label="Close properties"
          onClick={props.close}
        >
          <X size={16} />
        </button>
      </div>
      <section>
        <div className="object-heading">
          <strong>{title}</strong>
          <IconButton
            label={allLocked ? "Unlock selection" : "Lock selection"}
            icon={allLocked ? LockKeyhole : LockKeyholeOpen}
            active={allLocked}
            onClick={() => execute("lock")}
          />
        </div>
        {image && (
          <>
            <ReplaceImage execute={execute} disabled={locked || busy} />
            <PosterButton execute={execute} image={obj} busy={busy} />
            <BackgroundRemoval execute={execute} locked={locked} busy={busy} />
          </>
        )}
        <div className="format-tools">
          {[
            ["Bring forward", ChevronUp, "forward"],
            ["Send backward", ChevronDown, "back"],
            ["Bring to front", BringToFront, "front"],
            ["Send to back", SendToBack, "bottom"],
          ].map(([label, icon, d]) => (
            <IconButton
              key={d}
              label={label}
              icon={icon}
              disabled={locked}
              onClick={() => execute("order", d)}
            />
          ))}
          <IconButton
            label="Duplicate selection"
            icon={Copy}
            disabled={locked}
            onClick={() => execute("duplicate")}
          />
          <IconButton
            label="Delete selection"
            icon={Trash2}
            disabled={locked}
            onClick={() => execute("removeSelected")}
          />
        </div>
      </section>
      <fieldset disabled={locked || busy}>
        <section>
          <h3>Transform</h3>
          {single && (
            <div className="two-cols">
              {[
                ["X", "left"],
                ["Y", "top"],
              ].map(([l, k]) => (
                <NumberField
                  key={k}
                  label={l}
                  value={obj[k]}
                  onChange={(n) => apply({ [k]: n })}
                />
              ))}
              {["width", "height"].map((k) => (
                <NumberField
                  key={k}
                  label={k === "width" ? "Width" : "Height"}
                  min={0.1}
                  value={obj[k] * (k === "width" ? obj.scaleX : obj.scaleY)}
                  onChange={(n) => execute("dimension", k, n)}
                />
              ))}
              <NumberField
                label="Rotation (°)"
                value={obj.angle}
                onChange={(angle) => apply({ angle })}
              />
            </div>
          )}
          <Slider
            label="Opacity"
            value={Math.round(obj.opacity * 100)}
            suffix="%"
            preview={(n) => execute("properties", { opacity: n / 100 }, true)}
            finish={() => execute("finalize", "Change opacity")}
          />
        </section>
        {text && (
          <TextSettings object={obj} execute={execute} fonts={customFonts} />
        )}
        {image && <ImageSettings object={obj} execute={execute} />}
        {single && !text && !image && (
          <section>
            <h3>Shape</h3>
            <div className="two-cols">
              {obj.type !== "line" && (
                <ColorField
                  label="Fill"
                  value={obj.fill}
                  onChange={(fill) => apply({ fill })}
                />
              )}
              <ColorField
                label="Stroke"
                value={obj.stroke || "#000000"}
                onChange={(stroke) =>
                  apply({ stroke, strokeWidth: obj.strokeWidth || 1 })
                }
              />
              <NumberField
                label="Stroke width"
                value={obj.strokeWidth}
                min={0}
                max={200}
                onChange={(strokeWidth) =>
                  apply({ strokeWidth, stroke: obj.stroke || "#000000" })
                }
              />
              {obj.type === "rect" && (
                <NumberField
                  label="Corner radius"
                  min={0}
                  value={obj.rx}
                  onChange={(n) => apply({ rx: n, ry: n })}
                />
              )}
            </div>
          </section>
        )}
      </fieldset>
    </aside>
  );
}
