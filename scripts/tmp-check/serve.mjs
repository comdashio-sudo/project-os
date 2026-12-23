import http from "node:http"; import { gzipSync } from "node:zlib"; import { readFileSync, existsSync, statSync } from "node:fs"; import { join, extname } from "node:path";
const dir = process.argv[2]; const port = Number(process.argv[3] ?? 4173); const cfg = JSON.parse(readFileSync(join(dir, "..", "config.json"), "utf8"));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/manifest+json", ".ico": "image/x-icon" };
http.createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path.startsWith("/api/")) { setTimeout(() => { res.writeHead(500, { "content-type": "application/json" }); res.end("[]"); }, 300); return; }
  let file = join(dir, path);
  if (!(existsSync(file) && statSync(file).isFile())) {
    const route = cfg.routes.find(r => r.dest && !r.dest.startsWith("/api") && new RegExp(r.src).test(path));
    file = join(dir, route ? route.dest : "/index.html");
  }
  const body = readFileSync(file); const type = types[extname(file)] ?? "application/octet-stream"; if (/html|javascript|css|json|svg/.test(type)) { res.writeHead(200, { "content-type": type, "content-encoding": "gzip" }); res.end(gzipSync(body)); } else { res.writeHead(200, { "content-type": type }); res.end(body); }
}).listen(port, () => console.log("up"));
