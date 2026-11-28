# M1 — Toolchain and Deploy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A placeholder Sans Notes page, built by a pinned Bun + TypeScript toolchain, deployed by GitHub Actions to Firebase Hosting at `https://sans.apps.theantes.family`, with a Content Security Policy the browser demonstrably enforces.

**Architecture:** No framework and no runtime dependencies. `scripts/build.ts` bundles `src/app/main.ts` with `Bun.build` (unminified, linked source map) and copies the static page beside it into `dist/`, which Firebase Hosting serves as-is. Security headers live only in `firebase.json`; the dev server reads them from there, and a test pins their values, so production, development, and the tests can't disagree.

**Tech Stack:** Bun 1.4.4 (runtime, bundler, test runner) · TypeScript 7.0.2 (`tsc --noEmit` only) · Biome 2.6.9 (format + lint) · Firebase Hosting · GitHub Actions.

---

## Before you start

- **Read** `CLAUDE.md` (security rules, toolchain, conventions), `README.md` (architecture), and the M1 section of `docs/plan.md`.
- **Work in a worktree** on a branch, never in the main checkout. Task 8 merges to `main`, which is what triggers the first deploy.
- **Every commit** goes through the `writing-commit-messages` skill: a gitmoji subject and a body explaining why. Each task suggests a subject; write the body yourself.
- **When `bun run check` reports formatting**, run `bunx biome check --write .` and check again. The code in this plan is written to Biome's style, but Biome is the judge — including of Markdown, this plan among it.
- **Steps marked 👤 need the maintainer** — a browser sign-in, the Firebase console, or DNS. Stop and ask; don't work around them.
- The versions below were verified working together before this plan was written: TS 7.0.2 typechecks the config as given, `Bun.build` produces byte-identical output on repeated builds, and Biome 2.6.9 formats Markdown as well as TS, JSON, HTML, and CSS — with `proseWrap: "never"`, it keeps each paragraph on one line and leaves code blocks alone.

## Deviations from `docs/plan.md`

The M1 section lists a service-worker CSP exception, `no-cache` on `/sw.js`, and build entries for the service worker and `sans-decrypt.mjs`. Neither file exists until M8 and M7, so this plan leaves them to those milestones and Task 11 moves the bullets there.

## File structure

| Path | Responsibility |
| --- | --- |
| `.bun-version` | The one place Bun's version is pinned; CI reads it |
| `.editorconfig` | Editor whitespace defaults, as in songbook |
| `.gitignore` | Build output, dependencies, Firebase's local cache |
| `package.json` | Scripts and exactly pinned dev dependencies |
| `bun.lock` | Generated lockfile, committed |
| `tsconfig.json` | Typecheck-only TypeScript config |
| `biome.json` | Formatting and lint rules |
| `scripts/headers.ts` | Reads the every-path headers out of `firebase.json` |
| `scripts/headers.test.ts` | Its tests |
| `firebase.json` | Hosting config: output directory, predeploy build, security headers |
| `.firebaserc` | Default Firebase project |
| `firebase.test.ts` | Pins the security headers' values |
| `scripts/build.ts` | Builds `dist/` |
| `scripts/build.test.ts` | Its tests |
| `scripts/dev.ts` | Local server: build, rebuild on change, serve with production headers |
| `src/app/main.ts` | Placeholder entry point |
| `src/app/index.html` | Placeholder page |
| `src/app/style.css` | Placeholder styles |
| `.github/workflows/deploy.yml` | Check, build, and deploy on push to `main` |

---

### Task 1: Repository basics

**Files:**

- Create: `.bun-version`, `.editorconfig`, `.gitignore`

- [ ] **Step 1: Pin Bun**

`.bun-version`:

```text
1.4.4
```

- [ ] **Step 2: Editor defaults**

`.editorconfig`:

```ini
root = true

[*]
indent_style = space
indent_size = 2
charset = utf-8
trim_trailing_whitespace = true
insert_final_newline = true
```

- [ ] **Step 3: Ignore generated files**

`.gitignore`:

```gitignore
.DS_Store

# Dependencies and build output
node_modules/
dist/

# Firebase's local cache and logs
.firebase/
firebase-debug.log
```

- [ ] **Step 4: Confirm the local Bun matches**

Run: `bun --version`

Expected: `1.4.4`. If not, run `bun upgrade` (or install 1.4.4) first.

- [ ] **Step 5: Commit**

```bash
git add .bun-version .editorconfig .gitignore
```

Suggested subject: `🔧 Pin Bun and add editor and ignore defaults`

---

### Task 2: Dev tooling

**Files:**

- Create: `package.json`, `tsconfig.json`, `biome.json`, `src/app/main.ts`
- Generated: `bun.lock`

- [ ] **Step 1: Package manifest**

`package.json`:

```json
{
  "name": "sans-notes",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "bun scripts/dev.ts",
    "build": "bun scripts/build.ts",
    "check": "tsc --noEmit && biome check .",
    "test": "bun test"
  }
}
```

- [ ] **Step 2: Install the three dev dependencies, pinned exactly**

Run: `bun add --dev --exact typescript@7.0.2 @types/bun@1.4.5 @biomejs/biome@2.6.9`

Expected: `package.json` gains a `devDependencies` block with those exact versions (no `^`), and `bun.lock` is created. These are the only dependencies `CLAUDE.md` allows; never add another without asking.

- [ ] **Step 3: TypeScript config**

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "Preserve",
    "moduleResolution": "bundler",
    "moduleDetection": "force",
    "lib": ["ESNext", "DOM", "DOM.Iterable"],
    "types": ["bun"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "verbatimModuleSyntax": true,
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "skipLibCheck": true
  },
  "include": ["src", "scripts", "*.test.ts"]
}
```

`tsc` only typechecks; Bun does all compiling. `allowImportingTsExtensions` lets relative imports name their `.ts` file explicitly, which this repo does.

- [ ] **Step 4: Biome config**

`biome.json`:

```json
{
  "$schema": "https://biomejs.dev/schemas/2.6.9/schema.json",
  "vcs": {
    "enabled": true,
    "clientKind": "git",
    "useIgnoreFile": true
  },
  "formatter": {
    "enabled": true,
    "indentStyle": "space",
    "indentWidth": 2,
    "lineWidth": 80
  },
  "linter": {
    "enabled": true,
    "rules": {
      "preset": "recommended"
    }
  },
  "javascript": {
    "formatter": {
      "quoteStyle": "double"
    }
  },
  "markdown": {
    "formatter": {
      "proseWrap": "never"
    }
  },
  "assist": {
    "enabled": true,
    "actions": {
      "source": {
        "organizeImports": "on"
      }
    }
  }
}
```

`useIgnoreFile` makes Biome skip everything in `.gitignore`, including `dist/` and `node_modules/`. `proseWrap: "never"` puts every Markdown paragraph and list item on one line, so `bun run check` fails on hard-wrapped prose and `--write` unwraps it. `lineWidth` applies to code, not to prose.

- [ ] **Step 5: A placeholder entry point, so `tsc` has something to check**

`src/app/main.ts`:

```ts
/**
 * Entry point of the app's bundle. Until the app exists, it only marks the
 * page as running, which is how a deploy shows the bundle loaded under the
 * Content Security Policy.
 *
 * @module app/main
 */

markReady(document.body);

/**
 * Flags the page as running its script.
 *
 * @param body - the document body to flag
 */
function markReady(body: HTMLElement): void {
  body.dataset.app = "ready";
}
```

- [ ] **Step 6: Run the checks**

Run: `bun run check`

Expected: `tsc` prints nothing, then Biome prints `Checked N files … No fixes applied.` Exit code 0. The docs are already in Biome's Markdown format, one line per paragraph; if Biome reports a Markdown file, someone hard-wrapped it — run `bunx biome check --write .` to unwrap it, and confirm with `git diff` that only line breaks changed.

- [ ] **Step 7: Commit**

```bash
git add package.json bun.lock tsconfig.json biome.json src/app/main.ts
```

Suggested subject: `🔧 Add the TypeScript and Biome toolchain, pinned exactly`

---

### Task 3: Reading the headers out of `firebase.json`

`firebase.json` is the single source of truth for security headers. The dev server (Task 6) and the header test (Task 4) both need "the headers Firebase applies to every path", so that reading lives in one pure function.

**Files:**

- Create: `scripts/headers.ts`
- Test: `scripts/headers.test.ts`

- [ ] **Step 1: Write the failing tests**

`scripts/headers.test.ts`:

```ts
import { expect, test } from "bun:test";
import { headersForEveryPath } from "./headers.ts";

test("collects the headers of every rule whose source is **", () => {
  const config = {
    hosting: {
      headers: [
        { source: "**", headers: [{ key: "A", value: "1" }] },
        { source: "/sw.js", headers: [{ key: "B", value: "2" }] },
        { source: "**", headers: [{ key: "C", value: "3" }] },
      ],
    },
  };
  expect(headersForEveryPath(config)).toEqual({ A: "1", C: "3" });
});

test("is empty when firebase.json sets no headers", () => {
  expect(headersForEveryPath({ hosting: {} })).toEqual({});
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `bun test scripts/headers.test.ts`

Expected: FAIL — `Cannot find module './headers.ts'`.

- [ ] **Step 3: Implement**

`scripts/headers.ts`:

```ts
/**
 * Reads the headers `firebase.json` applies to every response, so the dev
 * server and the tests use exactly the headers production sends.
 *
 * @module scripts/headers
 */

/** The parts of `firebase.json` this module reads. */
export type FirebaseConfig = {
  hosting: {
    headers?: { source: string; headers: { key: string; value: string }[] }[];
  };
};

/**
 * The headers `firebase.json` sets for every path — its rules whose `source`
 * is `**`. Rules for specific paths are left out.
 *
 * @param config - the parsed contents of `firebase.json`
 */
export function headersForEveryPath(
  config: FirebaseConfig,
): Record<string, string> {
  const rules = (config.hosting.headers ?? []).filter(
    (rule) => rule.source === "**",
  );
  return Object.fromEntries(
    rules.flatMap((rule) => rule.headers.map(({ key, value }) => [key, value])),
  );
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `bun test scripts/headers.test.ts`

Expected: PASS, 2 tests.

- [ ] **Step 5: Check**

Run: `bun run check`

Expected: exit 0. If Biome reformats, run `bunx biome check --write .` and re-run.

- [ ] **Step 6: Commit**

```bash
git add scripts/headers.ts scripts/headers.test.ts
```

Suggested subject: `✨ Read the every-path headers out of firebase.json`

---

### Task 4: Hosting config and its security headers

**Files:**

- Create: `firebase.json`, `.firebaserc`
- Test: `firebase.test.ts`

- [ ] **Step 1: Write the failing test**

`firebase.test.ts`:

```ts
/**
 * Pins the security headers production serves. Every one of these is a
 * security rule from `CLAUDE.md`; a change here is a security change.
 *
 * @module firebase.test
 */
import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { type FirebaseConfig, headersForEveryPath } from "./scripts/headers.ts";

const config: FirebaseConfig = await Bun.file(
  join(import.meta.dir, "firebase.json"),
).json();
const headers = headersForEveryPath(config);
const csp = parseCsp(headers["Content-Security-Policy"] ?? "");

describe("Content-Security-Policy", () => {
  test("denies anything not explicitly allowed", () => {
    expect(csp["default-src"]).toEqual(["'none'"]);
  });

  test("blocks every outbound connection — the app sends nothing", () => {
    expect(csp["connect-src"]).toEqual(["'none'"]);
  });

  test.each(["script-src", "style-src", "img-src", "manifest-src"])(
    "allows %s only from the site itself",
    (directive) => {
      expect(csp[directive]).toEqual(["'self'"]);
    },
  );

  test.each(["frame-ancestors", "base-uri", "form-action"])(
    "allows no %s at all",
    (directive) => {
      expect(csp[directive]).toEqual(["'none'"]);
    },
  );
});

test("sends no referrer", () => {
  expect(headers["Referrer-Policy"]).toBe("no-referrer");
});

test("forbids MIME-type sniffing", () => {
  expect(headers["X-Content-Type-Options"]).toBe("nosniff");
});

/**
 * Splits a policy into its directives' values, keyed by directive name.
 *
 * @param policy - a Content-Security-Policy header value
 */
function parseCsp(policy: string): Record<string, string[]> {
  const directives = policy
    .split(";")
    .map((directive) => directive.trim())
    .filter((directive) => directive.length > 0)
    .map((directive): [string, string[]] => {
      const [name = "", ...values] = directive.split(/\s+/);
      return [name, values];
    });
  return Object.fromEntries(directives);
}
```

- [ ] **Step 2: Run it to see it fail**

Run: `bun test firebase.test.ts`

Expected: FAIL — Bun can't read `firebase.json` (`ENOENT`).

- [ ] **Step 3: Write the hosting config**

`firebase.json`:

```json
{
  "hosting": {
    "public": "dist",
    "ignore": ["**/.*"],
    "predeploy": ["bun run build"],
    "headers": [
      {
        "source": "**",
        "headers": [
          {
            "key": "Content-Security-Policy",
            "value": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; manifest-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
          },
          { "key": "Referrer-Policy", "value": "no-referrer" },
          { "key": "X-Content-Type-Options", "value": "nosniff" }
        ]
      }
    ]
  }
}
```

`.firebaserc`:

```json
{
  "projects": {
    "default": "sans-notes"
  }
}
```

`style-src 'self'` also blocks `<style>` blocks and `style="…"` attributes in markup, and `script-src 'self'` blocks inline `<script>` bodies. All CSS goes in `.css` files and all script in the bundle.

- [ ] **Step 4: Run it to see it pass**

Run: `bun test firebase.test.ts`

Expected: PASS, 11 tests.

- [ ] **Step 5: Check**

Run: `bun run check && bun test`

Expected: exit 0; all tests pass.

- [ ] **Step 6: Commit**

```bash
git add firebase.json .firebaserc firebase.test.ts
```

Suggested subject: `🔒️ Serve a strict Content-Security-Policy from Firebase Hosting`

---

### Task 5: The build

**Files:**

- Create: `scripts/build.ts`, `src/app/index.html`, `src/app/style.css`
- Test: `scripts/build.test.ts`

- [ ] **Step 1: Write the failing tests**

`scripts/build.test.ts`:

```ts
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
```

- [ ] **Step 2: Run them to see them fail**

Run: `bun test scripts/build.test.ts`

Expected: FAIL — `Cannot find module './build.ts'`.

- [ ] **Step 3: The placeholder page**

`src/app/index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Sans Notes</title>
    <link rel="stylesheet" href="style.css" />
    <script type="module" src="app.js"></script>
  </head>
  <body>
    <main>
      <h1>Sans Notes</h1>
      <p>Private, encrypted notes. Not ready yet.</p>
    </main>
  </body>
</html>
```

`src/app/style.css`:

```css
body {
  margin: 0;
  font-family: system-ui, sans-serif;
  line-height: 1.5;
}

main {
  max-width: 40rem;
  margin: 0 auto;
  padding: 2rem 1rem;
}
```

- [ ] **Step 4: Implement the build**

`scripts/build.ts`:

```ts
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
```

- [ ] **Step 5: Run the tests to see them pass**

Run: `bun test scripts/build.test.ts`

Expected: PASS, 4 tests.

- [ ] **Step 6: Build for real**

Run: `bun run build && ls dist`

Expected: `app.js  app.js.map  index.html  style.css`.

- [ ] **Step 7: Check**

Run: `bun run check && bun test`

Expected: exit 0; all tests pass.

- [ ] **Step 8: Commit**

```bash
git add scripts/build.ts scripts/build.test.ts src/app/index.html src/app/style.css
```

Suggested subject: `✨ Build an unminified bundle and the placeholder page into dist`

---

### Task 6: The dev server

Nothing here has a right answer worth unit-testing — it's plumbing over `build` and `headersForEveryPath`, which are tested. It's verified by hand.

**Files:**

- Create: `scripts/dev.ts`

- [ ] **Step 1: Implement**

`scripts/dev.ts`:

```ts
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
```

- [ ] **Step 2: Check**

Run: `bun run check`

Expected: exit 0.

- [ ] **Step 3: Verify the headers by hand**

Run `bun run dev` in one terminal. In another:

Run: `curl -sI http://localhost:3000/ | grep -i -E "content-security|referrer|nosniff"`

Expected: the three headers, exactly as in `firebase.json`.

Run: `curl -s --path-as-is -o /dev/null -w '%{http_code}\n' http://localhost:3000/../package.json`

Expected: `404` — nothing outside `dist/` is served. (`--path-as-is` stops curl from collapsing the `..` itself before sending.)

- [ ] **Step 4: Verify rebuilding by hand**

With `bun run dev` still running, change the `<p>` text in `src/app/index.html`, then:

Run: `curl -s http://localhost:3000/ | grep '<p>'`

Expected: the new text. Revert the change and stop the server.

- [ ] **Step 5: Commit**

```bash
git add scripts/dev.ts
```

Suggested subject: `🔨 Serve the build locally with production's headers`

---

### Task 7: 👤 Deploy credentials

The deploy workflow needs a Google service account allowed to deploy to the `sans-notes` Hosting site, stored as the GitHub secret `FIREBASE_SERVICE_ACCOUNT_SANS_NOTES`. Firebase's CLI creates both, but only interactively, with a browser sign-in to GitHub.

**Files:** none kept — the command's generated files are discarded.

- [ ] **Step 1: 👤 Run the setup**

Ask the maintainer to run, from the worktree:

```text
! npx -y firebase-tools@15.37.0 init hosting:github
```

Answers: repository `doingweb/sans-notes`; **no** to running a build script (the workflow in Task 8 builds); **no** to automatic deploys on merge (Task 8 writes its own workflow).

- [ ] **Step 2: Discard what it generated**

Run: `git status --short`

Expected: new files under `.github/workflows/` (such as `firebase-hosting-pull-request.yml`), and possibly a modified `firebase.json`.

Delete the generated workflow files. If `firebase.json` changed, restore it with `git checkout -- firebase.json`. Then:

Run: `git status --short`

Expected: clean.

- [ ] **Step 3: Confirm the secret exists**

Run: `gh secret list --repo doingweb/sans-notes`

Expected: a row for `FIREBASE_SERVICE_ACCOUNT_SANS_NOTES`.

---

### Task 8: The deploy workflow

**Files:**

- Create: `.github/workflows/deploy.yml`

- [ ] **Step 1: Write the workflow**

`.github/workflows/deploy.yml`:

```yaml
name: Deploy to Firebase Hosting

# Checks, builds, and deploys the app to Firebase Hosting (project: sans-notes).
#
# Runs on:
#   - push to main       -> every change that lands
#   - workflow_dispatch  -> manual "Run workflow" button
on:
  push:
    branches: [main]
  workflow_dispatch:

# Only one deploy at a time; newer pushes cancel an in-flight run.
concurrency:
  group: deploy-hosting
  cancel-in-progress: true

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Check out the code
        uses: actions/checkout@v6

      - name: Set up Bun
        uses: oven-sh/setup-bun@v2
        with:
          bun-version-file: .bun-version

      - name: Install dev tooling
        run: bun install --frozen-lockfile

      - name: Check
        run: |
          bun run check
          bun test

      - name: Set up Node (for firebase-tools)
        uses: actions/setup-node@v6
        with:
          node-version: 24

      # Pinned like the rest of the toolchain, so a deploy can't change
      # behavior because a new release came out.
      - name: Install firebase-tools
        run: npm install -g firebase-tools@15.37.0

      - name: Write service-account credentials
        run: |
          echo '${{ secrets.FIREBASE_SERVICE_ACCOUNT_SANS_NOTES }}' > "$RUNNER_TEMP/sa.json"

      - name: Deploy
        env:
          GOOGLE_APPLICATION_CREDENTIALS: ${{ runner.temp }}/sa.json
        run: |
          # firebase.json's `predeploy` runs `bun run build` here, so Bun has to
          # be on PATH — which is why firebase-tools is installed on the runner
          # rather than used through a deploy action.
          firebase deploy --only hosting --project sans-notes --non-interactive
```

- [ ] **Step 2: Commit**

```bash
git add .github/workflows/deploy.yml
```

Suggested subject: `👷 Check, build, and deploy to Firebase Hosting on push to main`

- [ ] **Step 3: 👤 Merge and push**

This is the first deploy, and it replaces the M0 spike page on `sans-notes.web.app`. Ask the maintainer before merging. Then, from the main checkout:

```bash
git merge --ff-only <this-branch>
git push origin main
```

- [ ] **Step 4: Watch the run**

Run: `gh run watch --repo doingweb/sans-notes --exit-status`

Expected: the run succeeds. If it fails, read `gh run view --log-failed` and fix on a new commit; don't re-run blindly.

- [ ] **Step 5: Confirm the deploy**

Run: `curl -s https://sans-notes.web.app/ | grep '<title>'`

Expected: `<title>Sans Notes</title>`.

Run: `curl -sI https://sans-notes.web.app/ | grep -i -E "content-security|referrer|nosniff"`

Expected: the three headers, exactly as in `firebase.json`.

---

### Task 9: 👤 The custom domain

Firebase has no CLI for custom domains, and the DNS is at Namecheap. Follow the `setup-firebase-app` skill's "Custom Domain" section; the specifics:

- [ ] **Step 1: 👤 Add the domain in Firebase**

The maintainer opens <https://console.firebase.google.com/project/sans-notes/hosting/sites/sans-notes/domains> → **Add custom domain** → `sans.apps.theantes.family`.

- [ ] **Step 2: 👤 Add the DNS record**

In Namecheap's Advanced DNS for `theantes.family`, normally one record:

| Type  | Host        | Value                |
| ----- | ----------- | -------------------- |
| CNAME | `sans.apps` | `sans-notes.web.app` |

If the console asks for something else, follow the skill's "If the console asks for more" section.

- [ ] **Step 3: Wait for DNS and the certificate**

Run: `dig +short sans.apps.theantes.family CNAME`

Expected: `sans-notes.web.app.`

Run: `curl -sI https://sans.apps.theantes.family/ | head -1`

Expected: `HTTP/2 200`. Certificate provisioning can take a while after DNS resolves; until then, curl reports a certificate error.

---

### Task 10: Prove the browser enforces the policy

`curl` shows the header is sent; this shows Chrome obeys it. Use the Chrome DevTools tools if available, or ask the maintainer to run the console lines.

- [ ] **Step 1: The bundle runs**

Open `https://sans.apps.theantes.family/` in Chrome. In the console:

```js
document.body.dataset.app;
```

Expected: `"ready"` — `script-src 'self'` allowed the site's own bundle.

- [ ] **Step 2: Outbound connections are refused**

```js
await fetch("/").then(
  () => "allowed",
  (error) => `blocked: ${error}`,
);
```

Expected: `"blocked: TypeError: Failed to fetch"`, and the console shows a violation of `connect-src 'none'`.

- [ ] **Step 3: Nothing else was blocked**

Expected: no other CSP violations in the console, and the page is styled (`style.css` loaded under `style-src 'self'`).

---

### Task 11: Record M1 in the docs

**Files:**

- Modify: `docs/plan.md` (M1, M7, M8)

- [ ] **Step 1: Move the deferred items to their milestones**

In `docs/plan.md`:

- **M1:** replace the build-script bullet with one saying `scripts/build.ts` builds the app bundle and its static files, and later milestones add their own entries. In the `firebase.json` bullet, drop the `/sw.js` exception and `no-cache`.
- **M7:** add "Add `sans-decrypt.mjs` as a `scripts/build.ts` entry, targeting Node."
- **M8:** add "Add the service worker as a `scripts/build.ts` entry, and give `/sw.js` its own headers in `firebase.json`: `connect-src 'self'` so it can fetch the app's files, and `Cache-Control: no-cache` so deploys reach installed apps promptly."

- [ ] **Step 2: Check**

Run: `bun run check`

Expected: exit 0 (Biome checks the Markdown too).

- [ ] **Step 3: Commit**

```bash
git add docs/plan.md
```

Suggested subject: `📝 Move the service worker and decrypt script build steps to their milestones`

- [ ] **Step 4: 👤 Merge and push**

Ask first, then fast-forward `main` and push. The push deploys again — the site shouldn't change, which is itself a check that docs-only commits deploy cleanly.

---

## Done when

- `https://sans.apps.theantes.family/` serves the placeholder over HTTPS.
- A push to `main` runs the checks and tests, and deploys only if they pass.
- Task 10 passes: the bundle runs, `fetch` is blocked by `connect-src 'none'`, and nothing else is.
- `docs/plan.md` places the service-worker and decrypt-script steps in M8 and M7.
