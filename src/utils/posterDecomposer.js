import { FabricImage, IText, util } from "fabric";
import { inferCutout } from "./bgRemover.js";

function surface(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
async function recognize(source, signal, onProgress) {
  const [{ createWorker }, { default: workerPath }] = await Promise.all([
    import("tesseract.js"),
    import("tesseract.js/dist/worker.min.js?url"),
  ]);
  signal.throwIfAborted();
  let worker, interrupt;
  const failure = new Promise((_, reject) => {
    interrupt = reject;
  });
  const cancel = () => interrupt(signal.reason);
  signal.addEventListener("abort", cancel, { once: true });
  const loading = createWorker("eng", 1, {
    workerPath,
    logger: ({ status, progress }) => {
      if (!signal.aborted)
        onProgress({ stage: status, percent: Math.round(100 * progress) });
    },
    errorHandler: (error) => interrupt(new Error(String(error))),
  });
  try {
    worker = await Promise.race([loading, failure]);
    const { data } = await Promise.race([
      worker.recognize(source, {}, { blocks: true }),
      failure,
    ]);
    return (data.blocks || [])
      .flatMap((block) => block.paragraphs.flatMap((p) => p.lines))
      .filter(
        (line) =>
          line.text.trim() &&
          line.bbox.x1 > line.bbox.x0 &&
          line.bbox.y1 > line.bbox.y0,
      );
  } finally {
    signal.removeEventListener("abort", cancel);
    if (worker) await worker.terminate();
    else loading.then((w) => w.terminate()).catch(() => {});
  }
}

// Propagate boundary samples inward in distance order, blending adjacent known pixels.
export function inpaint(pixels, mask, width, height) {
  const queue = new Int32Array(mask.length);
  let head = 0,
    tail = 0;
  function enqueue(i) {
    if (mask[i] === 1) {
      mask[i] = 2;
      queue[tail++] = i;
    }
  }
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] !== 1) continue;
    const x = i % width;
    if (
      (x && !mask[i - 1]) ||
      (x < width - 1 && !mask[i + 1]) ||
      (i >= width && !mask[i - width]) ||
      (i + width < mask.length && !mask[i + width])
    )
      enqueue(i);
  }
  while (head < tail) {
    const i = queue[head++],
      x = i % width;
    const neighbors = [];
    if (x) neighbors.push(i - 1);
    if (x < width - 1) neighbors.push(i + 1);
    if (i >= width) neighbors.push(i - width);
    if (i < width * (height - 1)) neighbors.push(i + width);
    const known = neighbors.filter((n) => !mask[n]);
    for (let c = 0; c < 4; c++) {
      let total = 0;
      for (const n of known) total += pixels[n * 4 + c];
      pixels[i * 4 + c] = total / known.length;
    }
    mask[i] = 0;
    for (const n of neighbors) enqueue(n);
  }
  // Fully covered images have no surrounding pixels to reconstruct.
  if (!tail && mask.includes(1)) pixels.fill(0);
}
function sampleText(data, mask, width, height, box) {
  const left = Math.max(0, box.x0 - 2),
    top = Math.max(0, box.y0 - 2);
  const right = Math.min(width, box.x1 + 2),
    bottom = Math.min(height, box.y1 + 2);
  const border = [0, 0, 0];
  let count = 0;
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++) {
      const i = y * width + x;
      mask[i] = 1;
      if (y === top || x === left || y === bottom - 1 || x === right - 1) {
        count++;
        for (let c = 0; c < 3; c++) border[c] += data[4 * i + c];
      }
    }
  const bins = new Map();
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++) {
      const i = 4 * (y * width + x);
      if (data[i + 3] < 64) continue;
      const key =
        (data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4);
      const distance = border.reduce(
        (s, v, c) => s + (data[i + c] - v / count) ** 2,
        0,
      );
      const bin = bins.get(key) || { weight: 0, r: 0, g: 0, b: 0, n: 0 };
      bin.weight += distance;
      bin.r += data[i];
      bin.g += data[i + 1];
      bin.b += data[i + 2];
      bin.n++;
      bins.set(key, bin);
    }
  const best = Array.from(bins.values()).sort((a, b) => b.weight - a.weight)[0];
  return best
    ? "rgb(" +
        [best.r, best.g, best.b].map((v) => Math.round(v / best.n)).join(",") +
        ")"
    : "#171717";
}
export function components(alpha, w, h) {
  const labels = new Int32Array(w * h),
    queue = new Int32Array(w * h),
    parts = [];
  let label = 0;
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] || alpha[4 * i + 3] < 12) continue;
    label++;
    labels[i] = label;
    queue[0] = i;
    let head = 0,
      tail = 1,
      left = w,
      right = 0,
      top = h,
      bottom = 0,
      confidentPixels = 0;
    while (head < tail) {
      const n = queue[head++],
        x = n % w,
        y = Math.floor(n / w);
      if (alpha[4 * n + 3] >= 128) confidentPixels++;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      for (let yy = Math.max(y - 1, 0); yy <= Math.min(h - 1, y + 1); yy++)
        for (let xx = Math.max(x - 1, 0); xx <= Math.min(w - 1, x + 1); xx++) {
          const k = yy * w + xx;
          if (!labels[k] && alpha[4 * k + 3] >= 12) {
            labels[k] = label;
            queue[tail++] = k;
          }
        }
    }
    if (confidentPixels >= Math.max(8, w * h * 0.00015))
      parts.push({
        label,
        left,
        top,
        width: right - left + 1,
        height: bottom - top + 1,
      });
  }
  return { labels, parts };
}

// Saliency models can miss flat logos. Recover their original pixels only
// when the perimeter gives a consistent, measurable background color.
function flatForeground(pixels, output, w, h) {
  const edge = pixels.slice(0, 4);
  const distance = (i) =>
    Math.max(
      Math.abs(pixels[i] - edge[0]),
      Math.abs(pixels[i + 1] - edge[1]),
      Math.abs(pixels[i + 2] - edge[2]),
      Math.abs(pixels[i + 3] - edge[3]),
    );
  let same = 0,
    total = 0;
  function sample(x, y) {
    same += distance(4 * (y * w + x)) < 12;
    total++;
  }
  for (let x = 0; x < w; x++) {
    sample(x, 0);
    sample(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    sample(0, y);
    sample(w - 1, y);
  }
  if (same < total * 0.98) return false;
  output.set(pixels);
  for (let i = 0; i < pixels.length; i += 4) {
    if (distance(i) < 16) output[i + 3] = 0;
  }
  return true;
}
export async function decomposePoster(image, { signal, onProgress, capacity }) {
  const source = image.toCanvasElement({
    withoutTransform: true,
    withoutShadow: true,
    multiplier: Math.min(1, 2400 / Math.max(image.width, image.height)),
  });
  const { width: w, height: h } = source;
  const ctx = source.getContext("2d");
  const pixels = ctx.getImageData(0, 0, w, h),
    mask = new Uint8Array(w * h);
  const lines = await recognize(source, signal, onProgress);
  if (lines.length + 1 > capacity)
    throw new Error("The detected text exceeds the document layer limit.");
  const colors = lines.map((line) =>
    sampleText(pixels.data, mask, w, h, line.bbox),
  );
  inpaint(pixels.data, mask, w, h);
  ctx.putImageData(pixels, 0, 0);
  const blob = await inferCutout(source.toDataURL(), { signal, onProgress });
  signal.throwIfAborted();
  const bitmap = await createImageBitmap(blob);
  const cut = surface(w, h),
    cutCtx = cut.getContext("2d");
  cutCtx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const extracted = cutCtx.getImageData(0, 0, w, h);
  let regions = components(extracted.data, w, h);
  if (
    !regions.parts.length &&
    flatForeground(pixels.data, extracted.data, w, h)
  ) {
    cutCtx.putImageData(extracted, 0, 0);
    regions = components(extracted.data, w, h);
  }
  const { labels, parts } = regions;
  if (!parts.length && !lines.length)
    throw new Error(
      "No readable text or distinct foreground subject was detected.",
    );
  if (parts.length + lines.length + 1 > capacity)
    throw new Error("The split exceeds the document layer limit.");
  const active = new Set(parts.map((p) => p.label));
  for (let i = 0; i < labels.length; i++)
    mask[i] = active.has(labels[i]) ? 1 : 0;
  inpaint(pixels.data, mask, w, h);
  ctx.putImageData(pixels, 0, 0);
  const layers = [];
  function place(obj, name, x, y, width, height) {
    const local = [
      ((image.width / w) * width) / obj.width,
      0,
      0,
      ((image.height / h) * height) / obj.height,
      ((x + width / 2) / w - 0.5) * image.width,
      ((y + height / 2) / h - 0.5) * image.height,
    ];
    util.applyTransformToObject(
      obj,
      util.multiplyTransformMatrices(image.calcTransformMatrix(), local),
    );
    obj.set({ id: crypto.randomUUID(), name });
    layers.push(obj);
  }
  async function raster(canvas, name, x, y) {
    const obj = await FabricImage.fromURL(canvas.toDataURL(), { signal });
    place(obj, name, x, y, canvas.width, canvas.height);
  }
  try {
    await raster(source, "Cleaned background", 0, 0);
    for (const [index, p] of parts.entries()) {
      const tile = surface(p.width, p.height),
        context = tile.getContext("2d");
      const data = cutCtx.getImageData(p.left, p.top, p.width, p.height);
      for (let j = 0; j < p.height; j++)
        for (let k = 0; k < p.width; k++)
          if (labels[(p.top + j) * w + p.left + k] !== p.label)
            data.data[(j * p.width + k) * 4 + 3] = 0;
      context.putImageData(data, 0, 0);
      await raster(tile, "Subject " + (index + 1), p.left, p.top);
    }
    lines.forEach(({ text, bbox: b }, i) => {
      const value = text.trim(),
        obj = new IText(value, {
          fontFamily: "Arial",
          fontSize: b.y1 - b.y0,
          fill: colors[i],
          strokeWidth: 0,
        });
      place(obj, value.slice(0, 64), b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    });
    signal.throwIfAborted();
    return layers;
  } catch (error) {
    layers.forEach((o) => o.dispose());
    throw error;
  }
}
