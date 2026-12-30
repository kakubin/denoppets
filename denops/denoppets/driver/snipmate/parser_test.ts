import { parse } from "./parser.ts";
import { assertEquals } from "../../dev/deps.ts";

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

Deno.test("parse reads the trigger and description", () => {
  const head = (line: string) => {
    const { trigger, description } = parse(line).definitions[0];
    return { trigger, description };
  };
  assertEquals(head("snippet def"), { trigger: "def", description: null });
  assertEquals(
    head("snippet caf allow function"),
    { trigger: "caf", description: "allow function" },
  );
  assertEquals(
    head("snippet clai class .. initialize .. end"),
    { trigger: "clai", description: "class .. initialize .. end" },
  );
});

Deno.test("parse reads extends", () => {
  const extensions = (line: string) => parse(line).extensions;
  assertEquals(extensions("extends"), [""]);
  assertEquals(extensions("extends javascript"), ["javascript"]);
  assertEquals(
    extensions("extends html, css, javascript"),
    ["html", "css", "javascript"],
  );
  assertEquals(
    extensions("extends  html, css ,\tjavascript"),
    ["html", "css", "javascript"],
  );
});
