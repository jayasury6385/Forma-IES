import { Color, Gradient } from "fabric";

export function pickerHex(value, fallback = "#000000") {
  if (typeof value !== "string" || !value || value === "transparent")
    return fallback;
  const color = new Color(value);
  return color.isUnrecognised ? fallback : "#" + color.toHex().toLowerCase();
}

export function textGradient(first, last) {
  return new Gradient({
    type: "linear",
    gradientUnits: "percentage",
    coords: { x1: 0, y1: 0, x2: 1, y2: 0 },
    colorStops: [
      { offset: 0, color: first },
      { offset: 1, color: last },
    ],
  });
}

// These inspector controls target a selected layer. Inline styling for every
// property outside the patch (for example italic emphasis) stays intact.
export function applyTextStyle(object, patch) {
  for (const key of Object.keys(patch)) object.removeStyle(key);
  object.set(patch);
  object.set("dirty", true);
  if (
    "fontFamily" in patch ||
    "fontSize" in patch ||
    "charSpacing" in patch ||
    "fontStyle" in patch ||
    "fontWeight" in patch ||
    "lineHeight" in patch
  )
    object.initDimensions();
  object.setCoords();
}
