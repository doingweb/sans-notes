/**
 * Local development server. Builds the app, rebuilds it whenever `src/`
 * changes, and serves `dist/` with the same headers `firebase.json` gives
 * production — so a Content Security Policy violation shows up here first.
 *
 * @module scripts/dev
 */
import { watch } from "node:fs";
import { join, resolve, sep } from "node:path";
import { build } from "./build.ts";
import { type FirebaseConfig, headersForEveryPath } from "./headers.ts";

const ROOT = join(import.meta.dir, "..");
const DIST = join(ROOT, "dist");
const PORT = 3000;

const config: FirebaseConfig = await Bun.file(
  join(ROOT, "firebase.json"),
).json();
const headers = headersForEveryPath(config);

await build(DIST);

/** The latest rebuild, so rebuilds run one after another, never at once. */
let rebuilding = Promise.resolve();
watch(join(ROOT, "src"), { recursive: true }, () => {
  rebuilding = rebuilding.then(() => build(DIST)).catch(console.error);
});

Bun.serve({
  port: PORT,
  async fetch(request) {
    const path = new URL(request.url).pathname;
    const file = resolve(DIST, `.${path === "/" ? "/index.html" : path}`);
    const isInsideDist = file.startsWith(DIST + sep);
    if (isInsideDist && (await Bun.file(file).exists())) {
      return new Response(Bun.file(file), { headers });
    }
    return new Response("Not found", { status: 404, headers });
  },
});

console.log(`Serving dist/ at http://localhost:${PORT}`);
