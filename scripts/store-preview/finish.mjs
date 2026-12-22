// After the preview build: the app writes its own files as site-root paths (/brand/…, /store/…); a preview opened from a folder or another host needs
// them relative to the page. Only the built preview is changed, never the app.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
const out = process.argv[2];
const assets = path.join(out, "assets");
for (const file of readdirSync(assets).filter(name => name.endsWith(".js"))) {
  const full = path.join(assets, file);
  const text = readFileSync(full, "utf8").replace(/(["'`])\/(brand|store|fonts)\//g, "$1./$2/");
  writeFileSync(full, text);
}
console.log("preview ready:", out);
