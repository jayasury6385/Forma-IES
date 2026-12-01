import { filters } from "fabric";
import { Vignette } from "./effects.js";
const classes = {
  vignette: Vignette,
  brightness: filters.Brightness,
  contrast: filters.Contrast,
  saturation: filters.Saturation,
  blur: filters.Blur,
};
export function filterValue(object, key) {
  return (
    object.filters?.find((filter) => filter instanceof classes[key])?.[key] || 0
  );
}
export function setFilter(object, key, value) {
  const Type = classes[key];
  const existing = object.filters.find((f) => f instanceof Type);
  if (existing) existing[key] = value;
  else object.filters.push(new Type({ [key]: value }));
  object.filters = object.filters.filter((f) => !f.isNeutralState());
  object.applyFilters();
  object.set("dirty", true);
}
export function protect(object, locked) {
  object.set({
    lockMovementX: locked,
    lockMovementY: locked,
    lockScalingX: locked,
    lockScalingY: locked,
    lockRotation: locked,
    lockSkewingX: locked,
    lockSkewingY: locked,
    hasControls: !locked,
  });
  if ("editable" in object) object.set("editable", !locked);
}
export function orderLayers(canvas, objects, direction) {
  const ordered = canvas.getObjects().filter((o) => objects.includes(o));
  if (direction === "forward" || direction === "back") {
    const step = direction === "forward" ? 1 : -1;
    for (const o of step === 1 ? ordered.reverse() : ordered) {
      const stack = canvas.getObjects(),
        i = stack.indexOf(o),
        neighbor = stack[i + step];
      if (neighbor && !objects.includes(neighbor))
        canvas.moveObjectTo(o, i + step);
    }
  } else if (direction === "front")
    ordered.forEach((o) => canvas.bringObjectToFront(o));
  else ordered.reverse().forEach((o) => canvas.sendObjectToBack(o));
}
