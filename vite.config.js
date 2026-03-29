import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { createPublicGameConfig } from "./src/config/publicGameConfig";

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function createPublicMetadataPlugin(publicGameConfig) {
  const manifestSource = `${JSON.stringify(
    {
      short_name: publicGameConfig.app.shortName,
      name: publicGameConfig.app.title,
      icons: [
        {
          src: "favicon.ico",
          sizes: "64x64 32x32 24x24 16x16",
          type: "image/x-icon",
        },
        {
          src: "logo192.png",
          type: "image/png",
          sizes: "192x192",
        },
        {
          src: "logo512.png",
          type: "image/png",
          sizes: "512x512",
        },
      ],
      start_url: ".",
      display: "standalone",
      theme_color: "#0b151b",
      background_color: "#0b151b",
    },
    null,
    2
  )}\n`;

  return {
    name: "public-game-config-metadata",
    transformIndexHtml(html) {
      return html
        .replaceAll("__APP_TITLE__", escapeHtml(publicGameConfig.app.title))
        .replaceAll("__APP_DESCRIPTION__", escapeHtml(publicGameConfig.app.description));
    },
    configureServer(server) {
      server.middlewares.use("/manifest.json", (req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") {
          next();
          return;
        }

        res.setHeader("Content-Type", "application/manifest+json");
        res.end(req.method === "HEAD" ? "" : manifestSource);
      });
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "manifest.json",
        source: manifestSource,
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const publicGameConfig = createPublicGameConfig(env);

  return {
    plugins: [react(), createPublicMetadataPlugin(publicGameConfig)],
    resolve: {
      // @react-three/cannon only declares `module`, which can fail resolution in Vitest SSR mode.
      alias: {
        "@react-three/cannon": path.resolve(
          __dirname,
          "node_modules/@react-three/cannon/dist/index.js"
        ),
      },
    },
    build: {
      sourcemap: false,
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: "./src/setupTests.js",
      exclude: ["e2e/**", "node_modules/**"],
    },
  };
});
