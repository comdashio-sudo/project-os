// Q-73 (6): the performance budget of a build — what the browser must fetch before the first screen: the entry script and stylesheet (gzip size, as they
// travel) and how many requests index.html starts (scripts, stylesheets, preloads). Pure functions over a dist directory, so a test can give it a fake one.
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import path from "node:path";

/** The start-up assets of a build and their gzip sizes. */
export function measureBuild(publicDir) {
  const html = readFileSync(path.join(publicDir, "index.html"), "utf8");
  const scripts = Array.from(html.matchAll(/<script[^>]*\bsrc="([^"]+\.js)"/g), match => match[1]);
  const styles = Array.from(html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+\.css)"/g), match => match[1]);
  const preloads = Array.from(html.matchAll(/<link[^>]*rel="(?:modulepreload|preload)"[^>]*href="([^"]+)"/g), match => match[1]);
  const gz = file => gzipSync(readFileSync(path.join(publicDir, file.replace(/^\//, ""))), { level: 9 }).length;
  return {
    mainJsGzip: scripts.reduce((sum, file) => sum + gz(file), 0),
    cssGzip: styles.reduce((sum, file) => sum + gz(file), 0),
    initialRequests: scripts.length + styles.length + preloads.length,
    files: { scripts, styles, preloads },
  };
}

/** Each limit the build passes is quiet; each it exceeds is named with both numbers. */
export function budgetBreaches(measured, budget) {
  const breaches = [];
  if (measured.mainJsGzip > budget.mainJsGzipBytes) breaches.push(`main script ${measured.mainJsGzip} bytes gzip > budget ${budget.mainJsGzipBytes}`);
  if (measured.cssGzip > budget.cssGzipBytes) breaches.push(`stylesheet ${measured.cssGzip} bytes gzip > budget ${budget.cssGzipBytes}`);
  if (measured.initialRequests > budget.initialRequests) breaches.push(`${measured.initialRequests} start-up requests > budget ${budget.initialRequests}`);
  return breaches;
}
