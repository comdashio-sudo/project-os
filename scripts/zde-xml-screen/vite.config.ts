// The e-invoice month screen (main.tsx), its server answer made up (trpcMock.ts): `npx vite build -c scripts/zde-xml-screen/vite.config.ts`.
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { defineConfig } from "vite";
const repo = path.resolve(import.meta.dirname, "../..");
export default defineConfig({
  plugins: [react(), tailwindcss()],
  root: import.meta.dirname,
  base: "./",
  resolve: { alias: [
    { find: "@/lib/trpc", replacement: path.join(import.meta.dirname, "trpcMock.ts") },
    { find: "@/_core/hooks/useAuth", replacement: path.join(import.meta.dirname, "authMock.ts") },
    { find: "@", replacement: path.join(repo, "client", "src") },
    { find: "@shared", replacement: path.join(repo, "shared") },
  ] },
  build: { outDir: "/tmp/zde-xml-screen-dist", emptyOutDir: true },
});
