import { assertEquals } from "../deps.ts";
import { parseBody } from "../driver/snipmate/body.ts";
import { Expansion } from "./expansion.ts";
import { resolve } from "./node.ts";

const expand = async (body: string) =>
  new Expansion(
    await resolve(parseBody(body), (expr) => Promise.resolve(`<${expr}>`)),
  );

const selected = (e: Expansion) => e.text.slice(e.range.start, e.range.end);

Deno.test("Expansion: visits tabstops in order and $0 last", async () => {
  const e = await expand("$0 ${2:b} ${1:a}");
  assertEquals(e.text, " b a");
  assertEquals([e.current, selected(e)], [1, "a"]);
  assertEquals(e.neighbor(-1), undefined);
  assertEquals(e.neighbor(1), 2);
  e.moveTo(2);
  assertEquals(selected(e), "b");
  assertEquals(e.neighbor(1), 0);
  assertEquals(e.neighbor(-1), 1);
  e.moveTo(0);
  assertEquals(e.neighbor(1), undefined);
});

Deno.test("Expansion: adds $0 at the end if missing", async () => {
  const e = await expand("ab");
  assertEquals([e.current, e.range], [0, { start: 2, end: 2 }]);
});

Deno.test("Expansion: resolves expressions and VISUAL", async () => {
  const e = await expand("${1:`x`} ${VISUAL:y}");
  assertEquals(e.text, "<x> y");
});

Deno.test("Expansion: updates mirrors on move", async () => {
  const e = await expand("$1 = ${1:x}; $1");
  assertEquals(e.text, "x = x; x");
  assertEquals(e.sync("x = foo; x"), true);
  assertEquals([e.text, selected(e)], ["x = foo; x", "foo"]);
  e.moveTo(0);
  assertEquals(e.text, "foo = foo; foo");
});

Deno.test("Expansion: can sync repeatedly before a move", async () => {
  const e = await expand("${1:x} $1");
  assertEquals(e.sync("fo x"), true);
  assertEquals(e.sync("fo x"), true);
  assertEquals(e.sync("foo x"), true);
  e.moveTo(0);
  assertEquals(e.text, "foo foo");
});

Deno.test("Expansion: detects edits outside the current tabstop", async () => {
  const e = await expand("f(${1:x})");
  assertEquals(e.sync("g(x)"), false);
  assertEquals(e.sync("f(x"), false);
  assertEquals(e.sync("f)"), false);
  assertEquals(e.sync("f()"), true);
  assertEquals(selected(e), "");
});

Deno.test("Expansion: nested tabstops vanish when the parent is edited", async () => {
  const e = await expand("(${1:a, ${2:b}})");
  assertEquals(selected(e), "a, b");
  assertEquals(e.neighbor(1), 2);
  e.sync("(z)");
  assertEquals(e.neighbor(1), 0);
});

Deno.test("Expansion: self references do not loop", async () => {
  assertEquals((await expand("${1:a$1}")).text, "a");
  assertEquals((await expand("${1:a$2}${2:b$1}")).text, "abba");
});
