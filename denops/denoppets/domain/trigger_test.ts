import { assertEquals } from "../dev/deps.ts";
import type { Snippet, TriggerPosition } from "./model.ts";
import { dropShadowed, findByTrigger } from "./trigger.ts";

const snippet = (trigger: string, filetype = "ruby"): Snippet => ({
  trigger,
  filetype,
  description: null,
  value: "",
  priority: 0,
  snippetType: "snipmate",
});

Deno.test("findByTrigger: matches the text right before the cursor", () => {
  const def = snippet("def");
  assertEquals(findByTrigger([def], "def"), def);
  assertEquals(findByTrigger([def], "  def"), def);
  assertEquals(findByTrigger([def], "(def"), def);
  assertEquals(findByTrigger([def], "def "), undefined);
  assertEquals(findByTrigger([def], ""), undefined);
});

Deno.test("findByTrigger: does not match in the middle of a word", () => {
  assertEquals(findByTrigger([snippet("def")], "undef"), undefined);
  // A trigger that starts with a symbol has no such restriction
  const symbol = snippet(".each");
  assertEquals(findByTrigger([symbol], "items.each"), symbol);
});

Deno.test("findByTrigger: prefers longer triggers", () => {
  const long = snippet("=>");
  assertEquals(findByTrigger([snippet(">"), long, snippet(">")], "=>"), long);
});

Deno.test("findByTrigger: prefers filetype snippets over global ones", () => {
  const global = snippet("def", "_");
  const ruby = snippet("def");
  assertEquals(findByTrigger([global, ruby], "def"), ruby);
  assertEquals(findByTrigger([ruby, global], "def"), ruby);
});

Deno.test("findByTrigger: prefers higher priorities", () => {
  const low = { ...snippet("def"), priority: -50 };
  const high = snippet("def", "_");
  assertEquals(findByTrigger([low, high], "def"), high);
  assertEquals(findByTrigger([high, low], "def"), high);
});

Deno.test("dropShadowed: leaves the snippet to be expanded", () => {
  const low = { ...snippet("a"), priority: -50 };
  const high = snippet("a");
  const other = snippet("b");
  const pattern: Snippet = { ...snippet(""), pattern: "c+" };
  assertEquals(dropShadowed([low, other, high, pattern]), [high, other]);
});

Deno.test("findByTrigger: respects the position", () => {
  const texts = ["def", "  def", "x def", "(def", "undef"];
  const matched = (position: TriggerPosition) =>
    texts.filter((text) =>
      findByTrigger([{ ...snippet("def"), position }], text)
    );
  assertEquals(matched("lineStart"), texts.slice(0, 2));
  assertEquals(matched("space"), texts.slice(0, 3));
  assertEquals(matched("word"), texts.slice(0, 4));
  assertEquals(matched("anywhere"), texts);
});

Deno.test("findByTrigger: falls back to a snippet allowed there", () => {
  const preferred: Snippet = {
    ...snippet("def"),
    position: "lineStart",
    priority: 1,
  };
  const other = snippet("def");
  assertEquals(findByTrigger([preferred, other], "def"), preferred);
  assertEquals(findByTrigger([preferred, other], "x def"), other);
});
