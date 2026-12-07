import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root,
  build: {
    outDir: resolve(root, "build"),
    rollupOptions: {
      input: {
        registration: resolve(root, "index.html"),
        reconciliation: resolve(root, "conciliacion.html"),
        terms: resolve(root, "terminos-y-condiciones.html"),
        privacy: resolve(root, "politica-de-privacidad.html"),
      },
    },
  },
});
