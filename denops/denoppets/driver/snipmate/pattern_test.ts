import { assertArrayIncludes, assertMatch } from "./../../deps.ts";
import { generatePattern } from "./pattern.ts";

Deno.test("contain snipmate file path", () => {
  const patterns = generatePattern("javascript");
  assertArrayIncludes(patterns, []);
  patterns.forEach((pattern) => {
    assertMatch(pattern, /snippets/);
  });
});
