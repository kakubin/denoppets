import { assertEquals } from "../dev/deps.ts";
import type { Snippet } from "./model.ts";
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
  assertEquals(dropShadowed([low, other, high]), [high, other]);
});
