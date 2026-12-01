// After `vite build`: write dist/sw.js with the list of files to cache offline.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const dist = "dist";
const files = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(p);
  }
})(dist);

const urls = files
  .map((p) => "/" + relative(dist, p).split(sep).join("/"))
  .filter((u) => u !== "/sw.js" && !u.endsWith(".htaccess") && !u.endsWith(".map"))
  .sort();

const h = createHash("sha256");
for (const p of files.sort()) h.update(readFileSync(p));
const version = h.digest("hex").slice(0, 12);

const sw = readFileSync("scripts/sw.template.js", "utf8").replace("__VERSION__", version).replace("__PRECACHE__", JSON.stringify(urls));
writeFileSync(join(dist, "sw.js"), sw);
console.log(`sw.js: ${urls.length} files cached offline, version ${version}`);
