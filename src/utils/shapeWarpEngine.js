import { FabricImage } from "fabric";
import { textShapes, variations } from "../data/textShapes.js";

export function surface(width, height) {
  const el = document.createElement("canvas");
  el.width = Math.max(1, Math.ceil(width));
  el.height = Math.max(1, Math.ceil(height));
  return el;
}
// Crop once for the entire text. Per-column source cropping would destroy
// counters, ascenders and the negative space between individual letters.
export function inkBounds(data, w, h) {
  let left = w,
    right = -1,
    top = h,
    bottom = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] === 0) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  return right < left
    ? null
    : { left, top, width: right - left + 1, height: bottom - top + 1 };
}
export function glyphSurface(obj, render, scale) {
  const canvas = surface((obj.width + 2) * scale, (obj.height + 2) * scale);
  const ctx = canvas.getContext("2d");
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(scale, scale);
  render(ctx);
  ctx.resetTransform();
  return canvas;
}
export function warpImage(source, shape, text, width, height) {
  const entry = textShapes.find((s) => s.name === shape.name);
  if (!entry || !Object.hasOwn(variations, shape.variation)) return null;
  const mode = variations[shape.variation]();
  const canvas = surface(width, height),
    ctx = canvas.getContext("2d");
  const w = canvas.width,
    h = canvas.height;
  const path = new Path2D(entry.path),
    outline = new Path2D();
  const aspect = entry.name === "Dragon" || entry.name === "Horse" ? 1.25 : 1;
  const frameWidth = Math.min(w, h * aspect), frameHeight = frameWidth / aspect;
  outline.addPath(path, new DOMMatrix().translate((w-frameWidth)/2,(h-frameHeight)/2).scale(frameWidth/100,frameHeight/100));
  ctx.fill(outline, "evenodd");
  const mask = ctx.getImageData(0, 0, w, h).data;
  ctx.clearRect(0, 0, w, h);
  const bounds = inkBounds(
    source.getContext("2d").getImageData(0, 0, source.width, source.height)
      .data,
    source.width,
    source.height,
  );
  const contour = inkBounds(mask, w, h);
  if (bounds && contour) {
    ctx.save();
    ctx.clip(outline, "evenodd");
    const strip = bounds.width / contour.width;
    for (let x = contour.left; x < contour.left + contour.width; x++) {
      let top = contour.top,
        bottom = top + contour.height - 1;
      while (top <= bottom && !mask[(top * w + x) * 4 + 3]) top++;
      while (bottom >= top && !mask[(bottom * w + x) * 4 + 3]) bottom--;
      if (top > bottom) continue;
      ctx.drawImage(
        source,
        bounds.left + (x - contour.left) * strip,
        bounds.top,
        strip,
        bounds.height,
        x,
        top,
        1,
        bottom - top + 1,
      );
    }
    ctx.restore();
    const accent = shape.accent || "#8154ce";
    if (mode.split) {
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = accent;
      ctx.fillRect(0, h / 2, w, h / 2);
    }
    if (mode.outline) {
      ctx.lineWidth = Math.max(1, h / 100);
      ctx.strokeStyle = accent;
      ctx.stroke(outline);
    }
    if (mode.stencil) {
      ctx.globalCompositeOperation = "source-out";
      ctx.fillStyle = accent;
      ctx.fill(outline, "evenodd");
    }
    if (mode.extrude) {
      const face = surface(w, h);
      face.getContext("2d").drawImage(canvas, 0, 0);
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, w, h);
      const shadow = surface(w, h);
      shadow.getContext("2d").drawImage(canvas, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      for (let i = Math.ceil(h * 0.035); i > 0; i--)
        ctx.drawImage(shadow, i, i);
      ctx.drawImage(face, 0, 0);
    }
    ctx.globalCompositeOperation = "source-over";
  }
  const image = new FabricImage(canvas);
  image.set({ originalText: text, textShape: { ...shape } });
  return image;
}
