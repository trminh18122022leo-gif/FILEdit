import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

const coopCoepHeaders = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
};

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: [
        "favicon.ico",
        "icon-192.png",
        "icon-512.png",
        "icon-maskable-512.png",
        "fonts/NotoSans-Regular.ttf",
        "fonts/NotoSans-Bold.ttf",
      ],
      manifest: {
        name: "FILEdit — Bộ công cụ tệp riêng tư",
        short_name: "FILEdit",
        description: "Bộ công cụ PDF, Bảo mật & Tài liệu Local-First, tối ưu tiếng Việt",
        theme_color: "#141312",
        background_color: "#FAF9F6",
        display: "standalone",
        start_url: "/",
        lang: "vi",
        icons: [
          {
            src: "icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "icon-512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,mjs,css,html,svg,png,ico,woff2,ttf,wasm,pfb,bcmap}"],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        navigateFallback: "/index.html",
      },
    }),
  ],
  server: {
    port: 5173,
    headers: coopCoepHeaders,
  },
  preview: {
    port: 4173,
    headers: coopCoepHeaders,
  },
  worker: {
    format: "es",
  },
  optimizeDeps: {
    exclude: ["@neslinesli93/qpdf-wasm"],
  },
  build: {
    target: "es2022",
    assetsInlineLimit: 4096,
  },
});
