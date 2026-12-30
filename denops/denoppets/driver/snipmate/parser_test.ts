import { parse } from "./parser.ts";
import { assertEquals } from "./../../deps.ts";

Deno.test("parse", () => {
  const body =
    "snippet obj\n	function object(o) {\n		function F() {}\n		F.prototype = o;\n		return new F();\n	}";
  const expected = {
    trigger: "obj",
    description: null,
    value:
      "function object(o) {\n\tfunction F() {}\n\tF.prototype = o;\n\treturn new F();\n}",
  };
  assertEquals(parse(body), {
    extensions: [],
    definitions: [expected],
    priority: 0,
  });
});

Deno.test("parse keeps blank lines only inside the body", () => {
  const { definitions } = parse(
    "snippet a\n\tfoo\n\n\tbar\n\n# comment\nsnippet b\n\tbaz\n",
  );
  assertEquals(definitions.map(({ value }) => value), ["foo\n\nbar", "baz"]);
});
