import { assertEquals } from "../dev/deps.ts";
import { parseSnipmateBody, parseUltisnipsBody } from "../driver/body.ts";
import { Expansion } from "./expansion.ts";
import { resolve } from "./node.ts";

const expand = async (body: string) =>
  new Expansion(
    await resolve(parseSnipmateBody(body), (expr) =>
      Promise.resolve(`<${expr}>`)),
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

Deno.test("Expansion: keeps the text around the snippet", async () => {
  const nodes = await resolve(
    parseSnipmateBody("f(${1:x})"),
    () => Promise.resolve(""),
  );
  const e = new Expansion(nodes, "a = ", ";");
  assertEquals([e.text, selected(e)], ["a = f(x);", "x"]);
  assertEquals(e.sync("a = f(foo);"), true);
  e.moveTo(0);
  assertEquals([e.text, e.range], ["a = f(foo);", { start: 10, end: 10 }]);
});

Deno.test("Expansion: restores removed trailing whitespace on move", async () => {
  const e = await expand("begin\n  $0\nrescue ${1:E} => ${2:e}\nend");
  assertEquals(e.sync("begin\n\nrescue E => e\nend"), true);
  assertEquals(selected(e), "E");
  assertEquals(e.sync("begin\n\nrescue Foo => e\nend"), true);
  e.moveTo(2);
  assertEquals(e.text, "begin\n  \nrescue Foo => e\nend");
  assertEquals(e.sync("begin\n\nrescue Foo => e\nend"), true);
  e.moveTo(0);
  assertEquals(e.range, { start: 8, end: 8 });
});

Deno.test("Expansion: accepts input where the indent was removed", async () => {
  const e = await expand("  $1\nend");
  assertEquals(e.sync("foo\nend"), true);
  assertEquals(selected(e), "foo");
  e.moveTo(0);
  assertEquals(e.text, "  foo\nend");
});

Deno.test("Expansion: keeps nested tabstops when only whitespace is removed", async () => {
  const e = await expand("${1:a\n  ${2}\nb}");
  assertEquals(e.sync("a\n\nb"), true);
  assertEquals(e.neighbor(1), 2);
});

Deno.test("Expansion: reflects the input to mirrors on refresh", async () => {
  const e = await expand("$1 = ${1:x}; $1");
  assertEquals([e.hasMirrors, e.isStale], [true, false]);
  e.sync("x = foo; x");
  assertEquals(e.isStale, true);
  assertEquals(e.preview().text, "foo = foo; foo");
  assertEquals(e.text, "x = foo; x");
  e.refresh();
  assertEquals([e.text, e.range], ["foo = foo; foo", { start: 6, end: 9 }]);
  assertEquals([e.current, e.isStale], [1, false]);
});

Deno.test("Expansion: is never stale without mirrors", async () => {
  const e = await expand("${1:x} $2");
  e.sync("foo ");
  assertEquals([e.hasMirrors, e.isStale], [false, false]);
});

Deno.test("Expansion: has values of Python code", async () => {
  const body = "${1:a}`!p x`${2:`!p y`} $1";
  const nodes = await resolve(
    parseUltisnipsBody(body),
    () => Promise.resolve(""),
  );
  const e = new Expansion(nodes);
  assertEquals(e.python, {
    blocks: [{ code: "x", value: "" }, { code: "y", value: "" }],
    tabstops: { 0: "", 1: "a", 2: "" },
  });
  assertEquals(e.setPythonValues(["X", "Y"]), true);
  assertEquals(e.setPythonValues(["X", "Y"]), false);
  e.refresh();
  assertEquals([e.text, selected(e)], ["aXY a", "a"]);
  assertEquals(e.python.tabstops, { 0: "", 1: "a", 2: "Y" });

  // The input replaces the code in the tabstop
  e.moveTo(2);
  assertEquals(e.sync("aXz a"), true);
  assertEquals(e.python.blocks, [{ code: "x", value: "X" }]);
  assertEquals(e.python.tabstops[2], "z");
});

Deno.test("Expansion: chooses by number", async () => {
  const choose = async (body: string, ...inputs: string[]) => {
    const e = new Expansion(
      await resolve(parseUltisnipsBody(body), () => Promise.resolve("")),
    );
    for (const input of inputs) {
      const { start, end } = e.range;
      e.sync(e.text.slice(0, start) + input + e.text.slice(end));
      e.refresh();
    }
    return e.text;
  };
  const few = "${1|a,b|} $1";
  assertEquals(await choose(few), "1.a|2.b 1.a|2.b");
  assertEquals(await choose(few, "2"), "b b");
  assertEquals(await choose(few, "", "2"), "b b");
  assertEquals(await choose("${1|a|}", "", "1"), "a");
  assertEquals(await choose(few, "3"), "3 3");
  assertEquals(await choose(few, "x", "1"), "1 1");
  assertEquals(await choose(few, "2", "1"), "1 1");

  const many = "${1|a,b,c,d,e,f,g,h,i,j|}";
  assertEquals(await choose(many, "1"), "1");
  assertEquals(await choose(many, "1", "1 "), "a");
  assertEquals(await choose(many, "1", "10"), "j");
  assertEquals(await choose(many, "2"), "b");
});
