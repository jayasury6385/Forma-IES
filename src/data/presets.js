const sizes = (category, entries) =>
  entries.map(([name, width, height]) => ({ category, name, width, height }));
export const canvasPresets = [
  ...sizes("YouTube", [
    ["Thumbnail", 1280, 720],
    ["Channel Banner", 2560, 1440],
    ["Shorts", 1080, 1920],
  ]),
  ...sizes("Instagram", [
    ["Square Post", 1080, 1080],
    ["Portrait Post", 1080, 1350],
    ["Story / Reel Cover", 1080, 1920],
  ]),
  ...sizes("Facebook", [
    ["Feed Post", 1200, 630],
    ["Page Cover", 820, 312],
    ["Event Cover", 1920, 1005],
  ]),
  ...sizes("Print & Marketing", [
    ["Poster A4", 2480, 3508],
    ["Flyer", 1080, 1528],
    ["Notice / Circular", 1240, 1754],
    ["Web Banner / Hero", 1920, 600],
    ["Flex / Event Banner", 3000, 1000],
  ]),
];

export const premiumPalette = [
  ["Midnight Obsidian", "#0F172A", "#172337", "#1E293B"],
  ["Royal Emerald", "#064E3B", "#086849", "#047857"],
  ["Champagne Gold", "#F5E6CC", "#EAD39B", "#D4AF37"],
  ["Velvet Crimson", "#450A0A", "#74131C", "#991B1B"],
  ["Deep Cosmic Violet", "#1E1B4B", "#362061", "#4C1D95"],
  ["Champagne Ivory", "#FAF8F5"],
  ["Charcoal Slate", "#18181B"],
  ["Sunset Amber Glow", "#7C2D12", "#B84316", "#EA580C"],
  ["Nordic Teal Mist", "#134E4A", "#176966", "#0D9488"],
  ["Rose Quartz Silk", "#FFF1F2", "#FBDDE3", "#FECDD3"],
  ["Cyberpunk Neon Dusk", "#090D16", "#311042", "#0F766E"],
  ["Royal Sapphire", "#0A192F", "#1D4ED8"],
  ["Volcanic Magma", "#18181B", "#7F1D1D", "#D97706"],
  ["Frosted Pearl", "#F8FAFC", "#E2E8F0"],
  ["Forest Canopy", "#052E16", "#15803D"],
  ["Espresso Bronze", "#1C1917", "#78350F"],
  ["Aurora Borealis", "#042F2E", "#1E3A8A", "#581C87"],
  ["Terracotta Clay", "#431407", "#C2410C", "#FDBA74"],
  ["Titanium Steel", "#27272A", "#52525B", "#A1A1AA"],
  ["Imperial Plum", "#2E1065", "#86198F"],
  ["Desert Sand Dune", "#FEF3C7", "#D97706"],
  ["Pure Pitch OLED", "#000000"],
].map(([name, ...colors]) => ({ name, colors }));

function duotone(shadows, lights) {
  const matrix = [];
  for (let ch = 0; ch < 3; ch++) {
    const diff = (lights[ch] - shadows[ch]) / 255;
    matrix.push(
      0.2126 * diff,
      0.7152 * diff,
      0.0722 * diff,
      0,
      shadows[ch] / 255,
    );
  }
  return [...matrix, 0, 0, 0, 1, 0];
}
export const imageEffects = [
  { name: "Original", filters: [] },
  {
    name: "Vivid",
    filters: [
      { type: "Saturation", saturation: 0.48 },
      { type: "Contrast", contrast: 0.14 },
      { type: "Brightness", brightness: 0.025 },
    ],
  },
  {
    name: "Warm Cinema",
    filters: [
      {
        type: "ColorMatrix",
        matrix: [
          1.08, 0.03, 0, 0, 0.015, 0, 1.01, 0, 0, 0.005, 0, 0, 0.89, 0, 0, 0, 0,
          0, 1, 0,
        ],
      },
      { type: "Contrast", contrast: 0.1 },
      { type: "Vignette", vignette: 0.26 },
    ],
  },
  {
    name: "Cool Moody",
    filters: [
      {
        type: "ColorMatrix",
        matrix: [
          0.85, 0, 0, 0, 0.007, 0, 0.95, 0, 0, 0.014, 0, 0.03, 1.07, 0, 0.025,
          0, 0, 0, 1, 0,
        ],
      },
      { type: "Saturation", saturation: -0.22 },
      { type: "Vignette", vignette: 0.38 },
    ],
  },
  {
    name: "B&W High Contrast",
    filters: [
      { type: "Grayscale", mode: "luminosity" },
      { type: "Contrast", contrast: 0.34 },
    ],
  },
  {
    name: "Vintage Sepia",
    filters: [
      { type: "Sepia" },
      { type: "Contrast", contrast: -0.12 },
      { type: "Vignette", vignette: 0.22 },
    ],
  },
  {
    name: "Duotone",
    filters: [
      { type: "ColorMatrix", matrix: duotone([33, 23, 75], [255, 186, 122]) },
    ],
  },
];

// Stroke widths, blur and offsets are in em so the effect scales with the selected type.
export const textEffects = [
  {
    name: "Neon Glow",
    fill: "#EDFFFD",
    stroke: "#42F6E0",
    width: 0.014,
    shadow: ["#00DACC", 0.25, 0, 0],
  },
  {
    name: "Retro 3D Drop Shadow",
    fill: "#FFE5A3",
    stroke: "#B84832",
    width: 0.028,
    shadow: ["#973A31", 0, 0.065, 0.08],
  },
  {
    name: "Hollow Outline",
    fill: "transparent",
    stroke: "#252234",
    width: 0.022,
  },
  {
    name: "Glitch Offset",
    stops: [
      [0, "#151623"],
      [0.34, "#151623"],
      [0.34, "#12DBE0"],
      [0.42, "#12DBE0"],
      [0.42, "#151623"],
      [0.74, "#151623"],
      [0.74, "#F43C8C"],
      [0.81, "#F43C8C"],
      [0.81, "#151623"],
      [1, "#151623"],
    ],
    stroke: "#13CED6",
    width: 0.012,
    shadow: ["#F43C8C", 0, -0.05, 0.014],
  },
  {
    name: "Soft Lift",
    fill: "#343047",
    shadow: ["rgba(30,23,52,0.48)", 0.095, 0, 0.055],
  },
  {
    name: "Gold Metallic Gradient",
    stops: [
      [0, "#705024"],
      [0.23, "#CC9F55"],
      [0.43, "#FFF0B9"],
      [0.51, "#F8DC87"],
      [0.55, "#AD813A"],
      [0.82, "#E8C16C"],
      [1, "#8B672B"],
    ],
  },
];
