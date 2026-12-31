import { assertEquals } from "../dev/deps.ts";
import { Expansion } from "../domain/expansion.ts";
import { resolve } from "../domain/node.ts";
import {
  parseSnipmateBody,
  parseUltisnipsBody,
  parseVscodeBody,
} from "./body.ts";

const text = (value: string) => ({ type: "text" as const, value });

Deno.test("parseSnipmateBody: tabstops", () => {
  assertEquals(parseSnipmateBody("a $1 ${2} ${3:x ${4:y}}$0"), [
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

Deno.test("parseSnipmateBody: expressions and VISUAL", () => {
  assertEquals(parseSnipmateBody('${1:`F("$1", "}")`}${VISUAL:t}'), [
    {
      type: "tabstop",
      id: 1,
      children: [{ type: "eval", expr: 'F("$1", "}")' }],
    },
    { type: "visual", children: [text("t")] },
  ]);
});

Deno.test("parseSnipmateBody: escapes and symbols without special meaning", () => {
  assertEquals(parseSnipmateBody("\\$1 \\`a\\` \\\\ \\n \\}"), [
    text("$1 `a` \\ \\n }"),
  ]);
  assertEquals(parseSnipmateBody("${1:\\}}"), [
    { type: "tabstop", id: 1, children: [text("}")] },
  ]);
  assertEquals(parseSnipmateBody("$foo ${bar} ` $"), [text("$foo ${bar} ` $")]);
  assertEquals(parseSnipmateBody("${1:abc"), [text("${1:abc")]);
});

Deno.test("parseUltisnipsBody: braces in defaults", () => {
  const tabstop = (value: string) => ({
    type: "tabstop" as const,
    id: 1,
    children: [text(value)],
  });
  assertEquals(parseUltisnipsBody("${1:{a}} }"), [tabstop("{a}"), text(" }")]);
  assertEquals(parseUltisnipsBody("${1:\\{a\\}}"), [tabstop("{a}")]);
  assertEquals(parseUltisnipsBody("{ ${1:a} }"), [
    text("{ "),
    tabstop("a"),
    text(" }"),
  ]);
  // snipMate does not have such rules
  assertEquals(parseSnipmateBody("${1:{a}\\{"), [tabstop("{a"), text("\\{")]);
});

Deno.test("parseUltisnipsBody: Vim expressions", () => {
  const expr = (expr: string) => ({ type: "eval" as const, expr });
  assertEquals(parseUltisnipsBody("${1:`!v F('$1}')`} `!v '\\`\\.'`"), [
    { type: "tabstop", id: 1, children: [expr("F('$1}')")] },
    text(" "),
    expr("'`\\.'"),
  ]);
});

Deno.test("parseUltisnipsBody: Python code", () => {
  assertEquals(parseUltisnipsBody("`!p a`$1`!p\n  b\n  c`"), [
    { type: "python", code: "a" },
    { type: "tabstop", id: 1, children: [] },
    { type: "python", code: "\n  b\n  c" },
  ]);
});

Deno.test("parseUltisnipsBody: transformations", () => {
  assertEquals(
    parseUltisnipsBody('${1/"\\w\\/}/\\u$0/g}${VISUAL:x\\/y/a/b/}'),
    [
      {
        type: "python",
        code: 'snip.rv = _transform(t[1], "\\"\\\\w\\\\/}", "\\\\u$0", "g")',
      },
      {
        type: "visual",
        children: [text("x/y")],
        transformation: ["a", "b", ""],
      },
    ],
  );
});

Deno.test("parseUltisnipsBody: choices", () => {
  assertEquals(parseUltisnipsBody(String.raw`${"$"}{1|a,,b\, c\|$1}|}`), [{
    type: "tabstop",
    id: 1,
    children: [text("1.a|2.b, c|$1}")],
    choices: ["a", "b, c|$1}"],
  }]);
  assertEquals(parseSnipmateBody("${1|a|}"), [text("${1|a|}")]);
});

Deno.test("parseVscodeBody", () => {
  assertEquals(parseVscodeBody("`a` \\$1 \\` \\} ${1:{a}}"), [
    text("`a` $1 \\` } "),
    { type: "tabstop", id: 1, children: [text("{a")] },
    text("}"),
  ]);
  assertEquals(parseVscodeBody(String.raw`${"$"}{1|a\,b,\\n|}`), [{
    type: "tabstop",
    id: 1,
    children: [text("1.a,b|2.\\n")],
    choices: ["a,b", "\\n"],
  }]);
});

Deno.test("parseVscodeBody: variables", () => {
  assertEquals(parseVscodeBody("$TM_LINE_NUMBER${CLIPBOARD:${1:a}}"), [
    { type: "eval", expr: "line('.')", children: [] },
    {
      type: "eval",
      expr: "getreg('+')",
      children: [{ type: "tabstop", id: 1, children: [text("a")] }],
    },
  ]);
  assertEquals(parseVscodeBody("${TM_SELECTED_TEXT:a}"), [
    { type: "visual", children: [text("a")] },
  ]);
});

Deno.test("parseVscodeBody: unknown variables", () => {
  const tabstop = (id: number, value: string) => ({
    type: "tabstop" as const,
    id,
    children: [text(value)],
  });
  assertEquals(parseVscodeBody("$foo ${bar} ${foo} ${foo:x} ${2:a}"), [
    tabstop(3, "foo"),
    text(" "),
    tabstop(4, "bar"),
    text(" "),
    tabstop(3, "foo"),
    text(" "),
    text("x"),
    text(" "),
    tabstop(2, "a"),
  ]);
  assertEquals(parseVscodeBody("${foo bar} ${foo:x"), [
    text("${foo bar} ${foo:x"),
  ]);
});

Deno.test("parseVscodeBody: transformations", async () => {
  const render = async (body: string) =>
    new Expansion(
      await resolve(parseVscodeBody(body), () => Promise.resolve("a.b")),
    ).text;
  // Also before the tabstop
  assertEquals(
    await render("${1/(.*)/${1:/upcase}/}, ${1:x}, ${1/x/$0$0/}"),
    "X, x, xx",
  );
  assertEquals(await render("${1:${TM_FILENAME/\\..*$//}} $1"), "a a");
  assertEquals(await render("${foo/f/g/}"), "foo");
  // It is just text in VSCode, too
  assertEquals(await render("${1/(/a/} $1"), "${1/(/a/} ");
});
