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
