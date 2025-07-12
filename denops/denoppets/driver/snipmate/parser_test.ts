import { parse } from "./parser.ts";
import { assertEquals } from "./../../deps.ts";

Deno.test("parse", () => {
  const body =
    "snippet obj\n	function object(o) {\n		function F() {}\n		F.prototype = o;\n		return new F();\n	}";
  const expected = {
    trigger: "obj",
    description: null,
    value:
      "\tfunction object(o) {\t\tfunction F() {}\t\tF.prototype = o;\t\treturn new F();\t}",
  };
  assertEquals(parse(body), {
    extensions: [],
    definitions: [expected],
    priority: 0,
  });
});
