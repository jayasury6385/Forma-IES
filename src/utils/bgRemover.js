import { FabricImage } from "fabric";

export function inferCutout(source, { signal, onProgress }) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(
      new URL("./bgRemover.worker.js", import.meta.url),
      { type: "module" },
    );
    function finish(callback, value) {
      signal.removeEventListener("abort", cancel);
      worker.terminate();
      callback(value);
    }
    function cancel() {
      finish(reject, signal.reason);
    }
    signal.addEventListener("abort", cancel, { once: true });
    worker.onerror = (event) =>
      finish(
        reject,
        new Error(
          event.message || "The background-removal worker could not start.",
        ),
      );
    worker.onmessageerror = () =>
      finish(reject, new Error("The browser could not read the cutout."));
    worker.onmessage = ({ data }) => {
      if (data.type === "progress") {
        const loading = data.key.startsWith("fetch:");
        const stage = loading
          ? data.key.includes("/models/")
            ? "Downloading model"
            : "Loading image engine"
          : {
              "compute:decode": "Decoding image",
              "compute:inference": "Separating subject",
              "compute:mask": "Applying mask",
              "compute:encode": "Encoding PNG",
            }[data.key] || "Processing";
        onProgress({
          stage,
          percent:
            loading && data.total > 0
              ? Math.round((100 * data.current) / data.total)
              : null,
        });
      } else if (data.type === "result") finish(resolve, data.png);
      else if (data.type === "error") finish(reject, new Error(data.message));
    };
    worker.postMessage(source);
  });
}

function readPNG(blob) {
  if (!blob || blob.type !== "image/png" || !blob.size)
    throw new Error("The image engine returned an invalid PNG.");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("The cutout could not be read."));
    reader.readAsDataURL(blob);
  });
}

// Prepare the complete replacement before mutating the scene. Cloning via Fabric's
// serializer retains filters, crop, transforms and editor-specific layer fields.
export async function replaceBackground(
  canvas,
  original,
  { signal, onProgress, fields },
) {
  if (
    !(original instanceof FabricImage) ||
    original.locked ||
    canvas.getActiveObject() !== original
  )
    throw new Error("Select an unlocked image first.");
  const source = original.getSrc();
  const result = await inferCutout(source, { signal, onProgress });
  signal.throwIfAborted();
  const src = await readPNG(result);
  signal.throwIfAborted();
  const replacement = await FabricImage.fromObject(
    { ...original.toObject(fields), src },
    { signal },
  );
  const index = canvas.getObjects().indexOf(original);
  if (
    signal.aborted ||
    index < 0 ||
    canvas.getActiveObject() !== original ||
    original.locked ||
    original.getSrc() !== source
  ) {
    replacement.dispose();
    signal.throwIfAborted();
    throw new Error(
      "The image changed before the cutout was ready. Select it and try again.",
    );
  }
  const previous = original.getOriginalSize(),
    next = replacement.getOriginalSize();
  if (previous.width !== next.width || previous.height !== next.height) {
    replacement.dispose();
    throw new Error("The cutout dimensions do not match the source image.");
  }
  canvas.discardActiveObject();
  canvas.remove(original);
  canvas.insertAt(index, replacement);
  canvas.setActiveObject(replacement);
  replacement.setCoords();
  canvas.requestRenderAll();
  original.dispose();
  return replacement;
}
