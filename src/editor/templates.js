// Each project uses the same plain JSON envelope as a downloaded Forma project.
const ink = "#171919",
  cream = "#f8f4e8",
  orange = "#ff4f24";
function layer(type, name, left, top, props) {
  return {
    type,
    id: name.toLowerCase().replaceAll(" ", "-"),
    name,
    left,
    top,
    originX: "left",
    originY: "top",
    strokeWidth: 0,
    ...props,
  };
}
function text(name, value, x, y, size, options = {}) {
  return layer("IText", name, x, y, {
    text: value,
    fontFamily: "Arial",
    fontSize: size,
    fontWeight: "normal",
    fill: ink,
    lineHeight: 0.95,
    ...options,
  });
}
const rect = (name, x, y, width, height, fill) =>
  layer("Rect", name, x, y, { width, height, fill });
const circle = (name, x, y, radius, fill) =>
  layer("Circle", name, x, y, { radius, fill });
const label = (name, value, x, y, color = ink, size = 18) =>
  text(name, value, x, y, size, {
    fontWeight: 700,
    charSpacing: 90,
    fill: color,
  });
function project(key, category, title, width, height, background, objects) {
  return {
    key,
    category,
    project: {
      format: "forma",
      version: 1,
      title,
      width,
      height,
      scene: { background, objects },
    },
  };
}
const rings = Array.from({ length: 8 }, (_, i) =>
  layer("Circle", "Orbit " + (i + 1), 772 + i * 22, 113 + i * 22, {
    radius: 231 - i * 22,
    fill: "transparent",
    stroke: i % 2 ? "#bed5ff" : "#7871ff",
    strokeWidth: 12,
  }),
);
export const templates = [
  project(
    "signal",
    "YouTube Thumbnail",
    "Signal Theory",
    1280,
    720,
    "#151336",
    [
      ...rings,
      rect("Accent bar", 53, 57, 40, 8, "#c1fb65"),
      label("Series", "FIELD NOTES   /   EP. 08", 108, 44, "#d8e4ee", 22),
      text("Headline", "Signal\nTheory", 43, 140, 157, {
        fontWeight: 700,
        charSpacing: -58,
        fill: cream,
        lineHeight: 0.84,
      }),
      rect("Caption rule", 54, 607, 666, 3, "#9892b5"),
      label(
        "Caption",
        "A FIELD GUIDE TO CREATIVE FREQUENCIES",
        54,
        632,
        "#c1fb65",
        19,
      ),
    ],
  ),
  project(
    "afterglow",
    "Instagram Promo Post",
    "Afterglow",
    1080,
    1080,
    "#ffc6b6",
    [
      label("Brand", "SOLAR GOODS", 56, 48),
      label("Issue", "SS / 26", 920, 48),
      rect("Header rule", 56, 90, 968, 3, ink),
      text("Title", "Afterglow", 47, 95, 202, {
        fontFamily: "Georgia",
        charSpacing: -70,
        fontStyle: "italic",
      }),
      ...Array.from({ length: 12 }, (_, i) => {
        const radius = 298 - i * 20;
        return circle(
          "Solar arc " + (i + 1),
          540 - radius,
          610 - radius,
          radius,
          i % 2 ? "#ffab8f" : "#f05128",
        );
      }),
      rect("Collection strip", 0, 897, 1080, 183, ink),
      text("Collection", "Summer collection", 55, 921, 70, {
        fill: cream,
        fontFamily: "Georgia",
        fontStyle: "italic",
      }),
      label(
        "Release",
        "LIMITED EDITION     /     AVAILABLE NOW",
        58,
        1018,
        "#ffac91",
        19,
      ),
    ],
  ),
  project("resonance", "Event Poster", "Resonance", 1080, 1350, "#c6f578", [
    label("Venue", "STUDIO NORTH PRESENTS", 55, 54),
    label("Event number", "LIVE / 04", 888, 54),
    rect("Top rule", 55, 101, 970, 4, ink),
    text("Title", "Resonance", 42, 150, 202, {
      fontWeight: 700,
      charSpacing: -75,
    }),
    label("Genre", "SOUND   /   ART   /   PERFORMANCE", 58, 394),
    ...Array.from({ length: 20 }, (_, i) =>
      layer(
        "Rect",
        "Wave " + (i + 1),
        57 + i * 49,
        595 - 156 * Math.sin(i * 0.31),
        {
          width: 34,
          height: 160 + 90 * Math.sin(i * 0.43),
          fill: ink,
          rx: 17,
          ry: 17,
        },
      ),
    ),
    rect("Footer rule", 55, 1030, 970, 4, ink),
    text("Date", "24 AUG", 48, 1055, 111, {
      fontWeight: 700,
      charSpacing: -55,
    }),
    text("Location", "North Hall\nBerlin, DE", 681, 1074, 46, {
      fontFamily: "Georgia",
    }),
    label("Time", "DOORS 18:00     /     MUSIC UNTIL LATE", 58, 1246),
  ]),
  project("quiet", "Quote Card", "Room to Think", 1080, 1080, "#ede9e0", [
    label("Imprint", "MARGIN PRESS", 57, 48),
    label("Edition", "ED. 002", 914, 48),
    rect("Rule", 58, 100, 964, 3, ink),
    text("Quotation mark", "“", 42, 122, 247, {
      fontFamily: "Georgia",
      fill: orange,
    }),
    text("Quote", "Make room\nfor the quiet\nideas.", 50, 328, 127, {
      fontFamily: "Georgia",
      charSpacing: -40,
      lineHeight: 0.98,
    }),
    rect("Signature line", 58, 908, 101, 8, orange),
    label("Attribution", "STUDIO REFLECTIONS", 58, 962),
    label("Folio", "02 / 04", 920, 962),
  ]),
];
