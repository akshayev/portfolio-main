import { defineConfig } from "vite";
import { resolve } from "node:path";

// Absolute URLs for social cards and JSON-LD. The canonical site is portfolio-main-akshay.vercel.app;
// set SITE_URL in Vercel if a custom domain is added later.
const SITE_URL = process.env.SITE_URL || "https://portfolio-main-akshay.vercel.app";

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
