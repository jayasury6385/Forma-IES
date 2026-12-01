import { removeBackground } from "@imgly/background-removal";

// Running WASM and pixel conversion off the UI thread keeps progress paintable.
self.onmessage = async ({ data: source }) => {
  try {
    if (
      typeof OffscreenCanvas === "undefined" ||
      typeof createImageBitmap !== "function"
    ) {
      throw new Error(
        "Background removal requires a browser with worker canvas support.",
      );
    }
    const png = await removeBackground(source, {
      model: "isnet_quint8",
      device: "cpu",
      rescale: true,
      output: { format: "image/png" },
      fetchArgs: { credentials: "omit" },
      progress(key, current, total) {
        self.postMessage({ type: "progress", key, current, total });
      },
    });
    self.postMessage({ type: "result", png });
  } catch (error) {
    self.postMessage({
      type: "error",
      message: error.message || "Background removal failed.",
    });
  }
};
