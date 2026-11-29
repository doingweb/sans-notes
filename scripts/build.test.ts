import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "./build.ts";

let outdir = "";

beforeAll(async () => {
  outdir = await mkdtemp(join(tmpdir(), "sans-notes-build-"));
  await build(outdir);
});

afterAll(async () => {
  await rm(outdir, { recursive: true, force: true });
});

test("writes the page, its stylesheet, the bundle, and its source map — nothing else", async () => {
  expect((await readdir(outdir)).sort()).toEqual([
    "app.js",
    "app.js.map",
    "index.html",
    "style.css",
  ]);
});

test("leaves the bundle unminified, so the deployed code reads like the repo", async () => {
  const bundle = await readFile(join(outdir, "app.js"), "utf8");
  // Bun marks each module's code with its source path, unless minifying.
  expect(bundle).toContain("// src/app/main.ts");
});

test("links the bundle to a source map carrying the original TypeScript", async () => {
  const bundle = await readFile(join(outdir, "app.js"), "utf8");
  expect(bundle).toContain("//# sourceMappingURL=app.js.map");
  const map = JSON.parse(await readFile(join(outdir, "app.js.map"), "utf8"));
  expect(map.sourcesContent.join("\n")).toContain("@module app/main");
});

test("replaces whatever the output directory held before", async () => {
  await Bun.write(join(outdir, "stale.txt"), "left over");
  await build(outdir);
  expect(await readdir(outdir)).not.toContain("stale.txt");
});
