import { assertEquals, assertThrows } from "../../dev/deps.ts";
import { parse } from "./parser.ts";

Deno.test("parse", () => {
  const contents = `{
    // Comments and trailing commas are allowed
    "For": {
      "prefix": ["for", "each"],
      "body": ["for $1", "\\t$0"],
      "description": ["a", "b"],
    },
    "Name": { "prefix": "x", "body": "y\\r\\nz" },
    "No prefix": { "body": "y" },
  }`;
  const value = "for $1\n\t$0";
  assertEquals(parse(contents), [
    { trigger: "for", description: "a\nb", value },
    { trigger: "each", description: "a\nb", value },
    { trigger: "x", description: "Name", value: "y\nz" },
  ]);
  assertThrows(() => parse("[]"));
});

Deno.test("parse: leaves out unsupported snippets", () => {
  const isLoaded = (body: string) =>
    parse(JSON.stringify({ a: { prefix: "a", body } })).length === 1;

  const unsupported = [
    "$UUID",
    "${1:${RANDOM:x}}",
    "${UUID/a/b/}",
    "${1/(a)/$1/}",
    "${0|a,b|}",
    "\\\\$UUID",
  ];
  assertEquals(unsupported.filter(isLoaded), []);

  const supported = [
    "\\$UUID \\${UUID}",
    "$foo ${1:$CLIPBOARD}",
    "${1|$a,b|}${1/a/b/}",
    "${1/a/b/}$1",
    "${TM_FILENAME/a$/b/}",
    "$ ${ $1a ${1:b}",
  ];
  assertEquals(supported.filter(isLoaded), supported);
});
