export const PRESETS = [
  { name: "Poster", width: 1080, height: 1350 },
  { name: "Instagram Post", width: 1080, height: 1080 },
  { name: "YouTube Thumbnail", width: 1280, height: 720 },
];
export const LOCAL_KEY = "forma.document.v1";
export const FIELDS = [
  "id",
  "name",
  "locked",
  "lockMovementX",
  "lockMovementY",
  "lockScalingX",
  "lockScalingY",
  "lockRotation",
  "lockSkewingX",
  "lockSkewingY",
  "hasControls",
  "editable",
];
export const validSize = (n) => Number.isInteger(n) && n >= 64 && n <= 4096;

const hex = (color) =>
  typeof color === "string" && /^#[a-f\d]{6}$/i.test(color);
const embeddedImage = (image) =>
  typeof image?.src === "string" &&
  /^data:image\/(webp|png|jpeg);base64,/.test(image.src);
function validBackground(fill) {
  if (hex(fill)) return true;
  return (
    fill?.type === "linear" &&
    ["x1", "y1", "x2", "y2"].every((k) => Number.isFinite(fill.coords?.[k])) &&
    Array.isArray(fill.colorStops) &&
    fill.colorStops.length >= 2 &&
    fill.colorStops.every((s) => hex(s.color) && s.offset >= 0 && s.offset <= 1)
  );
}
// Fabric assigns fresh rendering IDs to gradients when hydrating JSON. Layer
// IDs are document identity, while these paint IDs are local to the renderer.
export function serializeScene(canvas) {
  const scene = canvas.toObject(FIELDS);
  const paints = [
    scene.background,
    ...scene.objects.flatMap((layer) => [layer.fill, layer.stroke]),
  ];
  for (const paint of paints) if (paint?.colorStops) delete paint.id;
  return scene;
}

export function validateProject(value) {
  if (
    !value ||
    value.format !== "forma" ||
    value.version !== 1 ||
    typeof value.title !== "string" ||
    value.title.length > 120 ||
    !validSize(value.width) ||
    !validSize(value.height) ||
    !Array.isArray(value.scene?.objects) ||
    value.scene.objects.length > 500 ||
    !validBackground(value.scene.background) ||
    (value.scene.backgroundImage &&
      !embeddedImage(value.scene.backgroundImage)) ||
    (value.fonts !== undefined &&
      (!Array.isArray(value.fonts) ||
        !value.fonts.every(
          (f) =>
            /^Custom-[a-z0-9-]+$/i.test(f?.family) &&
            typeof f.label === "string" &&
            /^data:font\/woff2;base64,[a-z0-9+/=]+$/i.test(f.data),
        )))
  ) {
    throw new Error("Choose a valid Forma v1 project (64–4096 px per side).");
  }
  const ids = new Set();
  for (const item of value.scene.objects) {
    if (
      !item ||
      ![
        "IText",
        "Image",
        "Rect",
        "Path",
        "Textbox",
        "Text",
        "Circle",
        "Triangle",
        "Polygon",
        "Line",
      ].includes(item.type) ||
      typeof item.id !== "string" ||
      ids.has(item.id) ||
      !Number.isFinite(item.left) ||
      !Number.isFinite(item.top) ||
      typeof item.name !== "string"
    ) {
      throw new Error("The project contains an unsupported or damaged layer.");
    }
    if (item.type === "Image" && !embeddedImage(item)) {
      throw new Error(
        "Project images must be embedded PNG, JPEG or WebP files.",
      );
    }
    ids.add(item.id);
  }
  return value;
}

export function download(url, filename) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
}
