import { defineConfig } from "vite";
import { resolve } from "node:path";

// Absolute URLs for social cards: Vercel exposes the production domain at build time.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const SITE_URL = process.env.SITE_URL || (host ? `https://${host}` : "");

export default defineConfig({
  plugins: [{ name: "site-url", transformIndexHtml: (html) => html.replaceAll("%SITE_URL%", SITE_URL) }],
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: { main: resolve(__dirname, "index.html"), notFound: resolve(__dirname, "404.html") },
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/three")) return "three";
          if (id.includes("node_modules/gsap") || id.includes("node_modules/lenis")) return "motion";
        },
      },
    },
  },
});
