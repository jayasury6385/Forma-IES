import {
  ActiveSelection,
  Circle,
  FabricImage,
  Gradient,
  IText,
  Line,
  Polygon,
  Rect,
  Triangle,
} from "fabric";

export const textStyles = {
  Heading: { fontSize: 104, fontWeight: 700, charSpacing: -45 },
  Subheading: { fontSize: 58, fontWeight: 600, charSpacing: -20 },
  "Body text": { fontSize: 34, lineHeight: 1.3 },
};
export const textPairs = [
  {
    name: "Editorial",
    title: "Field Notes",
    caption: "A JOURNAL OF IDEAS",
    family: "Georgia",
    italic: true,
  },
  {
    name: "Modern",
    title: "New Wave",
    caption: "THE DESIGN SERIES",
    family: "Arial",
    weight: 700,
  },
  {
    name: "Monograph",
    title: "No. 001",
    caption: "ARCHIVE COLLECTION",
    family: "Courier New",
    weight: 700,
  },
];
const identify = (name) => ({ id: crypto.randomUUID(), name });
export function makeText(name, size) {
  return new IText(name, {
    ...identify(name),
    fontFamily: "Arial",
    fill: "#242427",
    ...textStyles[name],
    fontSize:
      (textStyles[name].fontSize * Math.min(size.width, size.height)) / 1080,
    left: size.width / 2,
    top: size.height / 2,
  });
}
export function makePair(pair, size) {
  const unit = Math.min(size.width, size.height) / 1080;
  const title = new IText(pair.title, {
    ...identify(pair.title),
    left: size.width / 2,
    top: size.height / 2,
    fontFamily: pair.family,
    fontWeight: pair.weight || 400,
    fontStyle: pair.italic ? "italic" : "normal",
    fontSize: 110 * unit,
    charSpacing: -40,
    fill: "#222227",
  });
  const caption = new IText(pair.caption, {
    ...identify(pair.caption),
    left: size.width / 2,
    top: size.height / 2 + 85 * unit,
    fontFamily: "Arial",
    fontSize: 22 * unit,
    charSpacing: 160,
    fontWeight: 700,
    fill: "#45414d",
  });
  return [title, caption];
}
export function makeShape(name, size) {
  const d = Math.min(size.width, size.height) * 0.24;
  const props = {
    ...identify(name),
    left: size.width / 2,
    top: size.height / 2,
    fill: "#7461da",
    strokeWidth: 0,
  };
  if (name === "Circle") return new Circle({ ...props, radius: d / 2 });
  if (name === "Triangle")
    return new Triangle({ ...props, width: d, height: d * 0.92 });
  if (name === "Line")
    return new Line([-d / 2, 0, d / 2, 0], {
      ...props,
      stroke: "#292731",
      strokeWidth: Math.max(2, d * 0.025),
    });
  if (name === "Star")
    return new Polygon(
      Array.from({ length: 10 }, (_, i) => {
        const angle = ((i * 36 - 90) * Math.PI) / 180,
          r = d * (i % 2 ? 0.22 : 0.52);
        return { x: r * Math.cos(angle), y: r * Math.sin(angle) };
      }),
      props,
    );
  return new Rect({ ...props, width: d * 1.2, height: d * 0.8, rx: 4, ry: 4 });
}
export function addLayers(canvas, objects) {
  canvas.discardActiveObject();
  canvas.add(...objects);
  canvas.setActiveObject(
    objects.length === 1
      ? objects[0]
      : new ActiveSelection(objects, { canvas }),
  );
  canvas.requestRenderAll();
}
export function linearGradient(size, first, last, direction = "diagonal") {
  return new Gradient({
    type: "linear",
    gradientUnits: "pixels",
    coords: {
      x1: 0,
      y1: 0,
      x2: direction === "vertical" ? 0 : size.width,
      y2: direction === "horizontal" ? 0 : size.height,
    },
    colorStops: [
      { offset: 0, color: first },
      { offset: 1, color: last },
    ],
  });
}
export async function readImage(file, size, point, signal) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Choose a PNG, JPG or WebP image.");
  const uri = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () =>
      reject(new Error("Could not read " + file.name + "."));
    reader.readAsDataURL(file);
  });
  signal.throwIfAborted();
  let image = await FabricImage.fromURL(uri, { signal });
  const reduction = Math.min(1, 2400 / Math.max(image.width, image.height));
  if (reduction < 1) {
    const buffer = document.createElement("canvas");
    buffer.width = Math.max(1, Math.round(image.width * reduction));
    buffer.height = Math.max(1, Math.round(image.height * reduction));
    buffer
      .getContext("2d")
      .drawImage(image.getElement(), 0, 0, buffer.width, buffer.height);
    image.dispose();
    image = await FabricImage.fromURL(buffer.toDataURL("image/webp", 0.9), {
      signal,
    });
  }
  const scale = Math.min(
    1,
    (size.width * 0.68) / image.width,
    (size.height * 0.68) / image.height,
  );
  image.set({
    ...identify(file.name),
    left: point?.x ?? size.width / 2,
    top: point?.y ?? size.height / 2,
    scaleX: scale,
    scaleY: scale,
  });
  return image;
}
