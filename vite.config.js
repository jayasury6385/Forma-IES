import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  worker: { format: "es" },
  // IMG.LY uses the WebAssembly CPU backend in a dedicated worker.
  resolve: {
    alias: [
      {
        find: /^onnxruntime-web(?:\/webgpu)?$/,
        replacement: "onnxruntime-web/wasm",
      },
    ],
  },
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: "fabric", test: /node_modules\/fabric\// }],
        },
      },
    },
  },
});
