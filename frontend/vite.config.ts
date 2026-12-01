import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Production build: a single classic (non-module) IIFE script, so that
// `document.currentScript` works reliably in bootstrap.ts and any website
// can embed it with a plain <script src="widget.js"></script> tag.
// CSS is imported with the `?inline` suffix elsewhere in the app and
// injected into the widget's Shadow DOM manually, so no separate .css
// file is emitted here.
export default defineConfig({
  plugins: [react()],
  // React (and some deps) branch on process.env.NODE_ENV. Lib/IIFE builds don't
  // polyfill Node globals, so inline the production value for browser embeds.
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  build: {
    lib: {
      entry: "src/bootstrap.ts",
      name: "RagChatWidget",
      formats: ["iife"],
      fileName: () => "widget.js",
    },
    // Everything (React included) ends up in the one IIFE file — the host
    // page has no bundler and no shared dependencies to reuse.
    cssCodeSplit: false,
  },
  server: {
    port: 5173,
  },
});
