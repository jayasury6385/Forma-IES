function anchors(start, length) {
  return [start, start + length / 2, start + length];
}
function nearest(source, targets, tolerance) {
  let best;
  for (const a of source)
    for (const b of targets) {
      const delta = b - a;
      if (
        Math.abs(delta) <= tolerance &&
        (!best || Math.abs(delta) < Math.abs(best.delta))
      ) {
        best = { delta, position: b };
      }
    }
  return best;
}

export function snapObject(canvas, object, { width, height }, zoom) {
  object.setCoords();
  const box = object.getBoundingRect();
  const xs = anchors(0, width),
    ys = anchors(0, height);
  const moving = new Set([object, ...canvas.getActiveObjects()]);
  for (const other of canvas.getObjects()) {
    if (!other.visible || moving.has(other)) continue;
    const bounds = other.getBoundingRect();
    xs.push(...anchors(bounds.left, bounds.width));
    ys.push(...anchors(bounds.top, bounds.height));
  }
  const x = nearest(anchors(box.left, box.width), xs, 5 / zoom);
  const y = nearest(anchors(box.top, box.height), ys, 5 / zoom);
  object.set({
    left: object.left + (x?.delta || 0),
    top: object.top + (y?.delta || 0),
  });
  object.setCoords();
  return { x: x?.position, y: y?.position };
}
