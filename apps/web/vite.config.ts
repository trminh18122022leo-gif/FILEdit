import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

function isBillingRoute(rawUrl?: string): boolean {
  const pathname = (rawUrl ?? "/").split(/[?#]/, 1)[0] || "/";
  return /^\/(pricing|welcome)(\/|$)/.test(pathname);
}

function coopCoepIsolationHeaders(): Plugin {
  const attachHeaders = (
    req: { url?: string },
    res: { setHeader: (name: string, value: string) => void },
    next: () => void
  ) => {
    if (!isBillingRoute(req.url)) {
      res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
      res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
    }
    next();
  };

  return {
    name: "filedit-coop-coep-isolation-headers",
    configureServer(server) {
      server.middlewares.use(attachHeaders);
    },
    configurePreviewServer(server) {
      server.middlewares.use(attachHeaders);
    },
  };
}

export default defineConfig({
  envDir: "../..",
  plugins: [
    coopCoepIsolationHeaders(),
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
        "fonts/BeVietnamPro-Regular.ttf",
        "fonts/BeVietnamPro-Bold.ttf",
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
        globIgnores: ["tesseract/**"],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/pricing/, /^\/welcome/],
        runtimeCaching: [
          {
            urlPattern: /\/tesseract\//,
            handler: "CacheFirst",
            options: {
              cacheName: "filedit-tesseract-offline-v1",
              expiration: { maxEntries: 16 },
            },
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
  },
  preview: {
    port: 4173,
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
