import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const root = path.resolve(".vercel/output/static"), mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".webp": "image/webp", ".png": "image/png" };
const routes = JSON.parse(fs.readFileSync(".vercel/output/config.json", "utf8")).routes.filter(r => r.dest && !r.has && r.dest !== "/api");
http.createServer((q, s) => {
  const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
  if (p.startsWith("/api")) { s.writeHead(503); return s.end(); }
  let f = path.join(root, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { const i = path.join(f, "index.html"); if (fs.existsSync(i)) f = i; else { const r = routes.find(r => new RegExp(r.src.startsWith("^") ? r.src : `^${r.src}$`).test(p)); f = path.join(root, r ? r.dest : "/index.html"); } }
  s.writeHead(200, { "content-type": mime[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(s);
}).listen(4173);
