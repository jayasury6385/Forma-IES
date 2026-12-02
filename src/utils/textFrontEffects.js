export const frontEffects = [
  "Snow Pile Cap",
  "Glass Gloss & Specular Shine",
  "Dripping Liquid / Paint",
  "Frost & Ice Crystals",
  "Grunge Dust & Scratches",
  "Sparkling Star Glints",
  "Halftone Comic Dots",
  "Fire Sparks & Embers",
];
const rand = (i) => {
  const n = Math.sin(i * 127.1 + 51) * 43758.5453;
  return n - Math.floor(n);
};
function disk(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}
function edgeMarks(alpha, w, h, step, mark) {
  for (let x = Math.floor(step / 2); x < w; x += step) {
    let start = -1;
    for (let y = 0; y <= h; y++) {
      const ink = y < h && alpha[(y * w + x) * 4 + 3] > 120;
      if (ink && start < 0) start = y;
      if (!ink && start >= 0) {
        mark(x, start, y - 1);
        start = -1;
      }
    }
  }
}
// Work only on an isolated glyph surface, so clipping cannot pick up the backdrop.
export function frontOverlay(canvas, { kind, color, intensity }) {
  if (!frontEffects.includes(kind) || !intensity) return;
  const ctx = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  const unit = Math.max(1, Math.min(w, h) / 65),
    rgb = color || "#ffffff";
  const alpha = ctx.getImageData(0, 0, w, h).data;
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = intensity;
  ctx.fillStyle = ctx.strokeStyle = rgb;
  if (kind === frontEffects[1]) {
    const grad = ctx.createLinearGradient(0, 0, w * 0.12, h * 0.8);
    grad.addColorStop(0, rgb);
    grad.addColorStop(0.48, rgb + "55");
    grad.addColorStop(0.51, rgb + "aa");
    grad.addColorStop(0.56, rgb + "00");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else if (kind === frontEffects[6]) {
    for (let y = Math.floor(h / 2); y < h; y += unit * 3)
      for (let x = 0; x < w; x += unit * 3)
        disk(
          ctx,
          x + (Math.floor(y / (3 * unit)) % 2) * unit,
          y,
          unit * (0.2 + y / h),
        );
  } else if (kind === frontEffects[4] || kind === frontEffects[7]) {
    for (let i = 0; i < (w * h) / (unit * unit * 28); i++) {
      const x = rand(i) * w,
        y = rand(i + 3) * h;
      if (kind === frontEffects[4]) {
        ctx.lineWidth = unit * 0.25;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + unit * (2 + 8 * rand(i + 8)), y - unit * 2);
        ctx.stroke();
      } else {
        ctx.shadowBlur = unit * 2;
        ctx.shadowColor = rgb;
        ctx.beginPath();
        ctx.ellipse(
          x,
          y,
          unit * 0.5,
          unit * (0.5 + rand(i + 7)),
          0.4,
          0,
          2 * Math.PI,
        );
        ctx.fill();
      }
    }
  } else {
    const step = Math.max(
      1,
      Math.round(
        unit *
          (kind === frontEffects[5] ? 13 : kind === frontEffects[2] ? 8 : 2),
      ),
    );
    edgeMarks(alpha, w, h, step, (x, top, bottom) => {
      const n = rand(x + top);
      if (kind === frontEffects[0])
        disk(ctx, x, top + unit, unit * (2 + 2 * n));
      if (kind === frontEffects[2]) {
        ctx.globalCompositeOperation = "source-over";
        const length = unit * (1 + 5 * n) * intensity;
        ctx.beginPath();
        ctx.roundRect(
          x,
          bottom - unit * 3,
          unit * 1.8,
          length + unit * 3,
          unit * 0.9,
        );
        ctx.fill();
      }
      if (kind === frontEffects[3]) {
        ctx.beginPath();
        ctx.moveTo(x - unit, top);
        ctx.lineTo(x + unit, top + unit * (4 + n * 5));
        ctx.lineTo(x + 2 * unit, top);
        ctx.fill();
      }
      if (kind === frontEffects[5]) {
        ctx.globalCompositeOperation = "source-over";
        const y = top + unit,
          r = unit * (2 + n * 3);
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.quadraticCurveTo(x, y, x, y + r);
        ctx.quadraticCurveTo(x, y, x - r, y);
        ctx.quadraticCurveTo(x, y, x, y - r);
        ctx.fill();
      }
    });
  }
  ctx.restore();
}
