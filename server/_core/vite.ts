import express, { type Express } from "express";
import fs from "fs";
import { type Server } from "http";
import { nanoid } from "nanoid";
import path from "path";
import { createServer as createViteServer } from "vite";
import { REMOVED_PATHS } from "../../shared/storeCatalog";
import viteConfig from "../../vite.config";
import { cacheControlFor, NO_CACHE } from "./cacheRules";
import { logError } from "./logger";

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);
  app.use("/{*path}", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "../..",
        "client",
        "index.html"
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  const distPath =
    process.env.NODE_ENV === "development"
      ? path.resolve(import.meta.dirname, "../..", "dist", "public")
      : path.resolve(import.meta.dirname, "public");
  if (!fs.existsSync(distPath)) {
    logError("static.build_directory_missing", undefined, { distPath });
  }

  // a tool taken off the store: its old addresses lead to the products (shared/storeCatalog.ts STORE_REMOVED), as on Vercel (scripts/build-vercel.mjs)
  const removed = REMOVED_PATHS.map(source => new RegExp(source));
  app.use((req, res, next) => { if (removed.some(address => address.test(req.path))) { res.setHeader("Cache-Control", NO_CACHE); res.redirect(307, "/products"); } else next(); });

  // the same cache table as the Vercel CDN routes (server/_core/cacheRules.ts)
  app.use(express.static(distPath, { setHeaders: (res, filePath) => { const control = cacheControlFor(`/${path.relative(distPath, filePath).split(path.sep).join("/")}`); if (control) res.setHeader("Cache-Control", control); } }));

  // fall through to index.html if the file doesn't exist
  app.use("/{*path}", (_req, res) => {
    res.setHeader("Cache-Control", NO_CACHE);
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
