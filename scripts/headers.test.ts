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
