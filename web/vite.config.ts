import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import session from "./api/_session.js";
export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), "JOURNAL_"));
  return {
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.endsWith("/src/catalog.json")) return "catalog";
            if (id.endsWith("/src/guides.json")) return "guides";
            if (id.includes("/node_modules/zod/")) return "validation";
          },
        },
      },
    },
    plugins: [
      react(),
      {
        name: "local-login",
        configurePreviewServer(server) {
          server.middlewares.use("/api/session", session);
        },
        configureServer(server) {
          server.middlewares.use("/api/session", session);
        },
      },
      VitePWA({
        registerType: "prompt",
        manifest: {
          id: "/",
          name: "PsychonautWiki Journal",
          short_name: "Journal",
          display: "standalone",
          scope: "/",
          start_url: "/",
          shortcuts: [
            { name: "Nova experiência", url: "/#new" },
            { name: "Última experiência", url: "/#latest" },
            { name: "Buscar no diário", url: "/#search" },
          ],
          lang: "pt-BR",
          theme_color: "#f2f2f7",
          background_color: "#f2f2f7",
          icons: [192, 512].map((s) => ({
            src: "/" + s + ".png",
            sizes: s + "x" + s,
            type: "image/png",
          })),
        },
        workbox: {
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          navigateFallbackDenylist: [/^\/api\//],
          globPatterns: ["**/*.{js,css,html,png,webmanifest,txt}"],
        },
      }),
    ],
  };
});
