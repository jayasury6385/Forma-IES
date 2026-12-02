import { FabricText } from "fabric";
import { textShapes, variations } from "../data/textShapes.js";

export const backEffects = [
  "Cloud",
  "Long extrusion",
  "Ambient glow",
  "Brush stroke",
  "Pill badge",
  "Ribbon badge",
];
export const defaultBackdrop = {
  color: "#785ae5",
  border: "#342664",
  opacity: 0.85,
  size: 10,
  x: 0,
  y: 0,
  angle: 45,
  depth: 12,
  intensity: 14,
};
const clamp = (n, min, max) => Math.min(max, Math.max(min, Number(n) || 0));
const runs = new Map();
function silhouette(entry) {
  if (runs.has(entry.name)) return runs.get(entry.name);
  const path = new Path2D(entry.path);
  const scratch = document.createElement("canvas");
  scratch.width = scratch.height = 100;
  const ctx = scratch.getContext("2d");
  ctx.fill(path, "evenodd");
  const pixels = ctx.getImageData(0, 0, 100, 100).data;
  const rows = [];
  for (let y = 4; y < 98; y += 7) {
    let start = -1;
    for (let x = 0; x <= 100; x++) {
      const inside = x < 100 && pixels[(y * 100 + x) * 4 + 3] > 180;
      if (inside && start < 0) start = x;
      if (!inside && start >= 0) {
        if (x - start >= 7) rows.push({ x: start, y, width: x - start });
        start = -1;
      }
    }
  }
  const result = { path, rows };
  runs.set(entry.name, result);
  return result;
}
function drawShape(ctx, obj, spec) {
  const entry = textShapes.find((s) => s.name === spec.name);
  if (!entry || !Object.hasOwn(variations, spec.variation)) return false;
  const mode = variations[spec.variation]();
  const { path, rows: fullRows } = silhouette(entry);
  const centerRows = fullRows.filter((row) => row.y >= 35 && row.y <= 65);
  const rows = mode.outline && centerRows.length ? centerRows : fullRows;
  ctx.save();
  ctx.translate(-obj.width / 2, -obj.height / 2);
  ctx.scale(obj.width / 100, obj.height / 100);
  const primary =
    typeof obj.fill === "string"
      ? obj.fill
      : obj.fill?.toLive(ctx) || "#252536";
  const accent = spec.accent || "#9468d9";
  if (mode.outline) {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.stroke(path);
  }
  ctx.clip(path, "evenodd");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font =
    obj.fontStyle +
    " " +
    (mode.dense ? "900" : obj.fontWeight) +
    ' 7px "' +
    obj.fontFamily +
    '"';
  const words = obj.text.trim().split(/\s+/);
  const chunk = Math.max(1, Math.ceil(words.length / rows.length));
  if (mode.stencil) {
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, 100, 100);
    // Shaped objects always use their own Fabric cache for compositing.
    ctx.globalCompositeOperation = "destination-out";
  }
  rows.forEach(({ x, y, width }, i) => {
    const line = Array.from(
      { length: chunk },
      (_, j) => words[(i * chunk + j) % words.length],
    ).join(" ");
    if (!line) return;
    ctx.save();
    ctx.translate(x + width / 2, y);
    if (mode.extrude) ctx.transform(1, 0, -0.15 + y / 650, 1, 0, 0);
    ctx.scale((width - 1) / Math.max(1, ctx.measureText(line).width), 1);
    if (mode.extrude) {
      ctx.fillStyle = accent;
      for (let d = 1.8; d > 0; d -= 0.45) ctx.fillText(line, d, d);
    }
    ctx.fillStyle = mode.split && y >= 50 ? accent : primary;
    ctx.fillText(line, 0, 0);
    ctx.restore();
  });
  ctx.restore();
  return true;
}
function drawBackdrop(ctx, obj, b, glyphs) {
  const pad = clamp(b.size, 0, 80);
  const width = obj.width + pad * 2,
    height = obj.height + pad * 2;
  ctx.save();
  ctx.globalAlpha *= clamp(b.opacity, 0, 1);
  ctx.translate(clamp(b.x, -100, 100), clamp(b.y, -100, 100));
  ctx.fillStyle = b.color;
  ctx.strokeStyle = b.border;
  if (b.kind === "Long extrusion" || b.kind === "Ambient glow") {
    // Color the glyph alpha on an isolated surface, preserving the live text paint.
    const factor = Math.min(2, 2048 / Math.max(obj.width + 4, obj.height + 4));
    const mask = document.createElement("canvas");
    mask.width = Math.max(1, Math.ceil((obj.width + 4) * factor));
    mask.height = Math.max(1, Math.ceil((obj.height + 4) * factor));
    const ink = mask.getContext("2d");
    ink.translate(mask.width / 2, mask.height / 2);
    ink.scale(factor, factor);
    glyphs(ink);
    ink.globalCompositeOperation = "source-in";
    ink.fillStyle = b.color;
    ink.fillRect(
      -mask.width / factor,
      -mask.height / factor,
      (mask.width * 2) / factor,
      (mask.height * 2) / factor,
    );
    const w = mask.width / factor,
      h = mask.height / factor;
    if (b.kind === "Ambient glow") {
      ctx.filter = "blur(" + clamp(b.intensity, 0, 50) + "px)";
      ctx.drawImage(mask, -w / 2 - pad / 2, -h / 2 - pad / 2, w + pad, h + pad);
    } else {
      const angle = (b.angle * Math.PI) / 180;
      for (let d = clamp(b.depth, 0, 60); d >= 0; d--)
        ctx.drawImage(
          mask,
          d * Math.cos(angle) - w / 2,
          d * Math.sin(angle) - h / 2,
          w,
          h,
        );
    }
  } else {
    ctx.translate(-width / 2, -height / 2);
    if (b.kind === "Pill badge") {
      ctx.beginPath();
      ctx.roundRect(0, 0, width, height, Math.min(width, height) / 2);
      ctx.fill();
      ctx.stroke();
    } else {
      const paths = {
        Cloud:
          "M13 85C-3 82 -2 48 8 42C5 24 18 8 29 18C35 -1 51 1 57 14C70 -3 84 9 85 25C103 24 104 62 93 69C97 90 82 101 71 90C60 104 47 95 42 91C31 103 17 102 13 85Z",
        "Brush stroke":
          "M3 21L23 12L17 17L93 5L86 15L100 11L91 30L97 28L88 47L100 41L90 62L96 65L77 77L91 76L9 96L17 86L0 90L8 72L2 76L9 56L0 59L10 38L2 41L13 23Z",
        "Ribbon badge": "M0 0H100L92 50L100 100H0L8 50Z",
      };
      if (paths[b.kind]) {
        ctx.scale(width / 100, height / 100);
        const path = new Path2D(paths[b.kind]);
        ctx.fill(path);
        if (b.kind === "Ribbon badge") ctx.stroke(path);
      }
    }
  }
  ctx.restore();
}

// Install on FabricText so Textbox and IText keep their native editing,
// cloning and JSON hydration behavior. Undecorated text retains its native render.
const base = FabricText.prototype;
const nativeOwnCache = base.needsItsOwnCache;
base.needsItsOwnCache = function () {
  return (
    this.textShape?.variation === "Stencil Cutout" || nativeOwnCache.call(this)
  );
};
const nativeRender = base._render,
  nativeBounds = base._getCacheCanvasDimensions;
base._render = function (ctx) {
  const draw = (target) => {
    if (
      !this.isEditing &&
      this.textShape &&
      drawShape(target, this, this.textShape)
    )
      return;
    nativeRender.call(this, target);
  };
  if (this.backdrop) drawBackdrop(ctx, this, this.backdrop, draw);
  draw(ctx);
};
base._getCacheCanvasDimensions = function () {
  const box = nativeBounds.call(this);
  if (this.backdrop) {
    const b = this.backdrop;
    const pad =
      clamp(b.size, 0, 80) +
      Math.max(clamp(b.depth, 0, 60), 3 * clamp(b.intensity, 0, 50)) +
      4;
    box.width += Math.ceil(
      2 * (pad + clamp(Math.abs(b.x), 0, 100)) * box.zoomX,
    );
    box.height += Math.ceil(
      2 * (pad + clamp(Math.abs(b.y), 0, 100)) * box.zoomY,
    );
  }
  return box;
};
