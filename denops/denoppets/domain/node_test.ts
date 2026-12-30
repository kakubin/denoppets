import { assertEquals } from "../dev/deps.ts";
import { parseSnipmateBody, parseUltisnipsBody } from "../driver/body.ts";
import { Expansion } from "./expansion.ts";
import { resolve } from "./node.ts";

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

Deno.test("resolve: converts VISUAL and its default", async () => {
  const nodes = parseUltisnipsBody("(${VISUAL:x\\/ y/ /, /g})");
  const evaluate = () => Promise.resolve("");
  assertEquals(new Expansion(await resolve(nodes, evaluate)).text, "(x/, y)");
  assertEquals(
    new Expansion(await resolve(nodes, evaluate, { selection: "a b" })).text,
    "(a, b)",
  );
});
