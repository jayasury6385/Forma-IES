import { filters, classRegistry, Rect, Gradient, Shadow } from "fabric";
import { applyTextStyle } from "./textAppearance.js";

export class Vignette extends filters.BaseFilter {
  static type = "Vignette";
  static defaults = { vignette: 0 };
  static uniformLocations = ["uAmount"];
  isNeutralState() {
    return this.vignette === 0;
  }
  getFragmentSource() {
    return `precision highp float;
    uniform sampler2D uTexture;uniform float uAmount;varying vec2 vTexCoord;
    void main(){vec4 c=texture2D(uTexture,vTexCoord);
      vec2 p=vTexCoord*2.0-1.0;
      c.rgb*=1.0-uAmount*smoothstep(0.18,1.65,dot(p,p));gl_FragColor=c;}`;
  }
  sendUniformData(gl, locations) {
    gl.uniform1f(locations.uAmount, this.vignette);
  }
  applyTo2d({ imageData: { data, width, height } }) {
    for (let y = 0; y < height; y++) {
      const dy = ((y + 0.5) * 2) / height - 1;
      for (let x = 0; x < width; x++) {
        const dx = ((x + 0.5) * 2) / width - 1;
        const t = Math.max(0, Math.min(1, (dx * dx + dy * dy - 0.18) / 1.47));
        const shade = 1 - this.vignette * t * t * (3 - 2 * t);
        const i = 4 * (y * width + x);
        data[i] *= shade;
        data[i + 1] *= shade;
        data[i + 2] *= shade;
      }
    }
  }
}
classRegistry.setClass(Vignette);

export function buildFilters(effect) {
  return effect.filters.map(({ type, ...options }) => {
    const Filter = type === "Vignette" ? Vignette : filters[type];
    return new Filter(options);
  });
}
export function applyImageEffect(image, effect) {
  const previous = image.filters;
  image.filters = buildFilters(effect);
  try {
    image.applyFilters();
  } catch (error) {
    image.filters = previous;
    image.applyFilters();
    throw error;
  }
  image.set("dirty", true);
}
export function cornerRadius(image) {
  return image.clipPath?.name === "Image corners" ? image.clipPath.rx : 0;
}
export function setCorners(image, value) {
  const nested =
    image.clipPath?.name === "Image corners"
      ? image.clipPath.clipPath
      : image.clipPath;
  const radius = Math.min(
    Math.max(0, value),
    image.width / 2,
    image.height / 2,
  );
  image.set(
    "clipPath",
    radius
      ? new Rect({
          name: "Image corners",
          originX: "center",
          originY: "center",
          width: image.width,
          height: image.height,
          rx: radius,
          ry: radius,
          strokeWidth: 0,
          clipPath: nested,
        })
      : nested,
  );
  image.set("dirty", true);
}
export function applyTextEffect(text, effect) {
  const size = text.fontSize;
  const fill = effect.stops
    ? new Gradient({
        type: "linear",
        gradientUnits: "percentage",
        coords: { x1: 0, y1: 0, x2: 0, y2: 1 },
        colorStops: effect.stops.map(([offset, color]) => ({ offset, color })),
      })
    : effect.fill;
  const [color, blur, x, y] = effect.shadow || [];
  applyTextStyle(text, {
    fill,
    stroke: effect.stroke || null,
    strokeWidth: Math.min(10, (effect.width || 0) * size),
    paintFirst: "stroke",
    shadow: color
      ? new Shadow({
          color,
          blur: blur * size,
          offsetX: x * size,
          offsetY: y * size,
          affectStroke: true,
        })
      : null,
  });
}
