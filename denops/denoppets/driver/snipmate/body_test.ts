import { assertEquals } from "../../dev/deps.ts";
import { parseBody } from "./body.ts";

const text = (value: string) => ({ type: "text" as const, value });

Deno.test("parseBody: tabstops", () => {
  assertEquals(parseBody("a $1 ${2} ${3:x ${4:y}}$0"), [
    text("a "),
    { type: "tabstop", id: 1, children: [] },
    text(" "),
    { type: "tabstop", id: 2, children: [] },
    text(" "),
    {
      type: "tabstop",
      id: 3,
      children: [
        text("x "),
        { type: "tabstop", id: 4, children: [text("y")] },
      ],
    },
    { type: "tabstop", id: 0, children: [] },
  ]);
});

Deno.test("parseBody: expressions and VISUAL", () => {
  assertEquals(parseBody('${1:`F("$1", "}")`}${VISUAL:t}'), [
    {
      type: "tabstop",
      id: 1,
      children: [{ type: "eval", expr: 'F("$1", "}")' }],
    },
    { type: "visual", children: [text("t")] },
  ]);
});

Deno.test("parseBody: escapes and symbols without special meaning", () => {
  assertEquals(parseBody("\\$1 \\`a\\` \\\\ \\n \\}"), [
    text("$1 `a` \\ \\n }"),
  ]);
  assertEquals(parseBody("${1:\\}}"), [
    { type: "tabstop", id: 1, children: [text("}")] },
  ]);
  assertEquals(parseBody("$foo ${bar} ` $"), [text("$foo ${bar} ` $")]);
  assertEquals(parseBody("${1:abc"), [text("${1:abc")]);
});
