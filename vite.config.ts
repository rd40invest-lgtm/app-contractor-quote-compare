import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

const BASE = "/tools/contractor-quote-compare/";

export default defineConfig({
  base: BASE,
  plugins: [
    preact(),
    {
      name: "preview-root-redirect",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const raw = req.url || "/";
          const path = raw.split("?")[0];
          if (path === "/" || path === "") {
            res.statusCode = 302;
            res.setHeader("Location", BASE);
            res.end();
            return;
          }
          next();
        });
      },
    },
  ],
  build: {
    outDir: "dist",
    assetsDir: "assets",
    sourcemap: false,
    cssCodeSplit: false,
    modulePreload: { polyfill: false },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("pdf-lib") || id.includes("@pdf-lib")) return "pdf";
        },
      },
    },
  },
  server: {
    host: "0.0.0.0",
    port: 8080,
    strictPort: true,
  },
});
