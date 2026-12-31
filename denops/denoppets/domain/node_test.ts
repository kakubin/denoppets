import { assertEquals } from "../dev/deps.ts";
import { parseSnipmateBody, parseUltisnipsBody } from "../driver/body.ts";
import { Expansion } from "./expansion.ts";
import { type Node, resolve } from "./node.ts";

const render = async (
  body: string,
  options?: { selection?: string; prefix?: string },
) => {
  const nodes = await resolve(
    parseSnipmateBody(body),
    (expr) => Promise.resolve(`<${expr}>`),
    options,
  );
  return new Expansion(nodes).text;
};

Deno.test("resolve: uses the default of VISUAL without a selection", async () => {
  assertEquals(await render("[${VISUAL}|${VISUAL:x`y`}]"), "[|x<y>]");
});

Deno.test("resolve: replaces VISUAL with the selection as is", async () => {
  assertEquals(
    await render("[${VISUAL:default}]", { selection: "$1 `x` \\" }),
    "[$1 `x` \\]",
  );
});

Deno.test("resolve: indents the selection like the line of VISUAL", async () => {
  const selection = "a\n  b\n\nc";
  assertEquals(
    await render("if\n    ${0:${VISUAL}}\nend", { selection }),
    "if\n    a\n      b\n\n    c\nend",
  );
  // The first line is indented by the text before the snippet
  assertEquals(
    await render("(${VISUAL})", { selection, prefix: "  x = " }),
    "(a\n    b\n\n  c)",
  );
});

Deno.test("resolve: leaves transformations of VISUAL to Python", async () => {
  const nodes = parseUltisnipsBody("  ${VISUAL:x/a/b/g}");
  const code = async (selection?: string) =>
    (await resolve(nodes, () => Promise.resolve(""), { selection }))[1];
  assertEquals(await code(), {
    type: "python",
    code: 'snip.rv = _transform("x", "a", "b", "g")',
  });
  assertEquals(await code('a\n"b'), {
    type: "python",
    code: 'snip.rv = _transform("a\\n  \\"b", "a", "b", "g")',
  });
});

Deno.test("resolve: uses the default of an empty expression", async () => {
  const nodes: Node[] = ["", "a"].map((expr) => ({
    type: "eval",
    expr,
    children: [{ type: "text", value: "default" }],
  }));
  assertEquals(await resolve(nodes, (expr) => Promise.resolve(expr)), [
    { type: "text", value: "default" },
    { type: "text", value: "a" },
  ]);
});
