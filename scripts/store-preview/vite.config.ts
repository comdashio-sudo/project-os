// The store preview build (scripts/store-preview/README in docs/STATE.md): relative paths so it opens from any folder or host.
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";

const repo = path.resolve(import.meta.dirname, "..", "..");
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "./",
  root: import.meta.dirname,
  publicDir: process.env.PREVIEW_PUBLIC ?? path.join(repo, "client", "public"),
  resolve: {
    alias: [
      { find: /^@\/const$/, replacement: path.join(import.meta.dirname, "const.preview.ts") },
      { find: "@shared", replacement: path.join(repo, "shared") },
      { find: "@", replacement: path.join(repo, "client", "src") },
    ],
  },
  build: { outDir: process.env.PREVIEW_OUT ?? path.join(repo, "dist", "store-preview"), emptyOutDir: true, chunkSizeWarningLimit: 4000 },
});
