import { FabricText } from "fabric";
import { glyphSurface, warpImage } from "./shapeWarpEngine.js";
import { frontOverlay } from "./textFrontEffects.js";

export const backEffects = [
  "Cloud",
  "Long extrusion",
  "Ambient glow",
  "Brush stroke",
  "Pill badge",
  "Ribbon badge",
  "Comic action burst",
  "Torn paper strip",
  "Neon tube frame",
  "Speed slash",
  "Double offset retro outline",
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
function drawBackdrop(ctx, obj, b, glyphs) {
  const pad = clamp(b.size, 0, 80);
  const width = obj.width + pad * 2,
    height = obj.height + pad * 2;
  ctx.save();
  ctx.globalAlpha *= clamp(b.opacity, 0, 1);
  ctx.translate(clamp(b.x, -100, 100), clamp(b.y, -100, 100));
  ctx.fillStyle = b.color;
  ctx.strokeStyle = b.border;
  if (
    b.kind === "Long extrusion" ||
    b.kind === "Ambient glow" ||
    b.kind === "Double offset retro outline"
  ) {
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
    const tint = ink.createLinearGradient(-obj.width / 2, 0, obj.width / 2, 0);
    tint.addColorStop(0, b.border);
    tint.addColorStop(1, b.color);
    ink.fillStyle = tint;
    ink.fillRect(
      -mask.width / factor,
      -mask.height / factor,
      (mask.width * 2) / factor,
      (mask.height * 2) / factor,
    );
    const w = mask.width / factor,
      h = mask.height / factor;
    if (b.kind === "Double offset retro outline") {
      for (const direction of [-1, 1]) {
        ink.fillStyle = direction < 0 ? b.border : b.color;
        ink.fillRect(-w, -h, 2 * w, 2 * h);
        ctx.drawImage(
          mask,
          -w / 2 + direction * (pad + 1) * 0.45,
          -h / 2 + direction * (pad + 1) * 0.22,
          w,
          h,
        );
      }
    } else if (b.kind === "Ambient glow") {
      ctx.filter = "blur(" + clamp(b.intensity, 0, 50) + "px)";
      ctx.drawImage(mask, -w / 2 - pad / 2, -h / 2 - pad / 2, w + pad, h + pad);
    } else {
      const angle = (b.angle * Math.PI) / 180;
      for (let d = clamp(b.depth, 0, 60); d >= 0; d--)
        ctx.drawImage(
          mask,
          d * Math.cos(angle) - (w + pad) / 2,
          d * Math.sin(angle) - (h + pad) / 2,
          w + pad,
          h + pad,
        );
    }
  } else {
    ctx.translate(-width / 2, -height / 2);
    if (b.kind === "Neon tube frame") {
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 6 + pad;
      ctx.lineWidth = Math.max(2, pad / 3);
      ctx.strokeStyle = b.color;
      ctx.beginPath();
      ctx.roundRect(0, 0, width, height, Math.min(width, height) * 0.12);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(1, pad / 8);
      ctx.strokeStyle = b.border;
      ctx.stroke();
    } else if (b.kind === "Pill badge") {
      ctx.beginPath();
      ctx.roundRect(0, 0, width, height, Math.min(width, height) / 2);
      ctx.fill();
      ctx.stroke();
    } else {
      const paths = {
        "Comic action burst":
          "M0 45L14 38L4 17L25 25L23 3L38 18L47 0L55 18L72 3L70 23L95 10L84 32L100 39L88 52L99 72L79 70L84 94L64 80L52 100L44 83L24 96L27 78L2 88L14 62Z",
        "Torn paper strip":
          "M0 9L9 5L17 9L27 3L36 7L45 4L56 8L71 1L84 7L100 2L98 21L100 34L97 49L100 67L97 84L99 93L86 96L74 92L64 98L53 94L42 100L31 94L20 97L9 92L1 97L3 81L0 64L3 50L1 35L3 21Z",
        "Speed slash":
          "M1 90L22 13L52 0L28 24ZM30 100L51 18L75 5L58 30ZM60 98L81 23L99 12L87 35Z",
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
        ctx.stroke(path);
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
  const native = (target) => nativeRender.call(this, target);
  if (
    this.isEditing ||
    !(
      this.frontOverlay ||
      this.textShape ||
      this.fill?.material === "Snow-Capped Steel"
    )
  ) {
    if (this.backdrop) drawBackdrop(ctx, this, this.backdrop, native);
    native(ctx);
    return;
  }
  const scale = Math.min(
    Math.max(2, this.zoomX || 1, this.zoomY || 1),
    3072 / Math.max(1, this.width + 2, this.height + 2),
    Math.sqrt(4e6 / ((this.width + 2) * (this.height + 2))),
  );
  const glyphs = glyphSurface(this, native, scale);
  const image =
    this.textShape &&
    warpImage(glyphs, this.textShape, this.text, glyphs.width, glyphs.height);
  const pixels = image ? image.getElement() : glyphs;
  const draw = (target) =>
    target.drawImage(
      pixels,
      -(this.width + 2) / 2,
      -(this.height + 2) / 2,
      this.width + 2,
      this.height + 2,
    );
  if (this.backdrop) drawBackdrop(ctx, this, this.backdrop, draw);
  if (this.fill?.material === "Snow-Capped Steel")
    frontOverlay(pixels, {
      kind: "Snow Pile Cap",
      color: "#ffffff",
      intensity: 0.96,
    });
  if (this.frontOverlay) frontOverlay(pixels, this.frontOverlay);
  draw(ctx);
  if (image) image.dispose();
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
