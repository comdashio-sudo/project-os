// Throw-away (never merge): serves a built .vercel/output/static the way the CDN routes the store's pages, gzipped, to measure two builds side by side.
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { gzipSync } from "node:zlib";
const [dir, port] = [process.argv[2], Number(process.argv[3])];
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };
const file = path => { const full = join(dir, path); return existsSync(full) && statSync(full).isFile() ? full : null; };
createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  const p = decodeURIComponent(url.pathname);
  if (p.startsWith("/api/")) { res.writeHead(503, { "content-type": "application/json" }); res.end("{}"); return; }
  let found = p === "/" ? file("products.html") : file(p);
  const slug = /^\/products\/([a-z0-9-]+)\/?$/.exec(p)?.[1];
  if (!found && slug) found = file(`store-pages/${slug}.html`) ?? file("product.html");
  if (!found && /^\/products\/?$/.test(p)) found = file("products.html");
  if (!found) found = file("index.html");
  const body = readFileSync(found);
  const zip = /\.(html|js|css|svg|json)$/.test(found);
  res.writeHead(200, { "content-type": types[extname(found)] ?? "application/octet-stream", "cache-control": found.includes("/assets/") ? "public, max-age=31536000, immutable" : "no-cache", ...(zip ? { "content-encoding": "gzip" } : {}) });
  res.end(zip ? gzipSync(body, { level: 9 }) : body);
}).listen(port, () => console.log(`serving ${dir} on ${port}`));
