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
