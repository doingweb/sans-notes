/**
 * Builds the app into a directory that Firebase Hosting serves as-is: the
 * bundle, unminified with a linked source map so the deployed code reads like
 * this repo, and the static files beside it.
 *
 * Run directly, it builds into `dist/`, or into the directory given as its
 * first argument.
 *
 * @module scripts/build
 */
import { cp, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

/** Where the app's entry point and static files live. */
const APP_DIR = join(import.meta.dir, "..", "src", "app");

/** Files served unchanged beside the bundle. */
const STATIC_FILES = ["index.html", "style.css"];

/**
 * Builds the app into `outdir`, replacing anything already there.
 *
 * @param outdir - the directory to build into; emptied first
 */
export async function build(outdir: string): Promise<void> {
  await rm(outdir, { recursive: true, force: true });
  await mkdir(outdir, { recursive: true });

  const result = await Bun.build({
    entrypoints: [join(APP_DIR, "main.ts")],
    outdir,
    target: "browser",
    format: "esm",
    minify: false,
    sourcemap: "linked",
    naming: "app.js",
  });
  if (!result.success) {
    throw new AggregateError(result.logs, "The app bundle failed to build");
  }

  for (const file of STATIC_FILES) {
    await cp(join(APP_DIR, file), join(outdir, file));
  }
}

if (import.meta.main) {
  await build(process.argv[2] ?? join(import.meta.dir, "..", "dist"));
}
