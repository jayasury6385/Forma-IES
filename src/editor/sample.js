import { FabricImage, IText, Path } from "fabric";
import artwork from "../assets/folded-torus.webp?inline";

const ink = "#20211e";
const text = (id, name, value, x, y, options) =>
  new IText(value, {
    id,
    name,
    left: x,
    top: y,
    originX: "left",
    originY: "top",
    fill: ink,
    fontFamily: "Arial",
    fontSize: 24,
    ...options,
  });

export async function createSample(signal) {
  const artworkLayer = await FabricImage.fromURL(artwork, { signal });
  artworkLayer.set({
    id: "sculpture",
    name: "Folded torus",
    left: 131,
    top: 489,
    originX: "left",
    originY: "top",
  });
  artworkLayer.scaleToWidth(854);
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    return "M 20 20 l " + 19 * Math.cos(a) + " " + 19 * Math.sin(a);
  }).join(" ");
  const mark = new Path(rays, {
    id: "mark",
    name: "Studio mark",
    left: 60,
    top: 50,
    originX: "left",
    originY: "top",
    stroke: ink,
    strokeWidth: 5,
    fill: null,
  });
  // One vector layer keeps the two hairline rules and printed barcode scalable.
  let rules = "M 59 116 H 1020 V 119 H 59 Z M 59 1255 H 1020 V 1258 H 59 Z";
  let x = 864;
  for (const w of [
    3, 6, 2, 3, 6, 1, 4, 2, 5, 3, 1, 5, 3, 7, 1, 4, 2, 4, 3, 1, 4, 5, 2, 1,
  ]) {
    rules += " M " + x + " 1280 h " + w + " v 28 h -" + w + " Z";
    x += w + 3;
  }
  return [
    new Path(rules, {
      id: "rules",
      name: "Print details",
      originX: "left",
      originY: "top",
      fill: ink,
      strokeWidth: 0,
    }),
    text(
      "footer",
      "Edition caption",
      "EXPERIMENTAL FORM SERIES     /     001",
      59,
      1281,
      { fontSize: 22, fontWeight: 600, charSpacing: 25 },
    ),
    text("heading", "Form Studies", "Form\nStudies", 49, 145, {
      fontWeight: 700,
      fontSize: 205,
      charSpacing: -79,
      lineHeight: 0.775,
    }),
    artworkLayer,
    text("issue", "Volume number", "VOL. 001", 881, 54, {
      fontSize: 27,
      fontWeight: 600,
      charSpacing: 5,
    }),
    text("series", "Series label", "FORMA ARCHIVE", 119, 55, {
      fontSize: 27,
      fontWeight: 700,
      charSpacing: 12,
    }),
    mark,
  ];
}
