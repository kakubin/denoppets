import { assertEquals } from "../../dev/deps.ts";
import { parse } from "./parser.ts";

const triggers = (contents: string) =>
  parse(contents).definitions.map(({ trigger }) => trigger);

const head = (line: string) => {
  const [definition] = parse(`${line}\nendsnippet`).definitions;
  return definition && [definition.trigger, definition.description];
};

Deno.test("parse: reads snippets, priorities and extends", () => {
  const contents = `extends html, css.snippets
snippet a "A" b
	foo

# not a comment
endsnippet

# comment
priority -50
snippet b
endsnippet`;
  assertEquals(parse(contents), {
    extensions: ["html", "css"],
    definitions: [
      {
        trigger: "a",
        position: "lineStart",
        description: "A",
        value: "\tfoo\n\n# not a comment",
        priority: 0,
      },
      {
        trigger: "b",
        position: "space",
        description: null,
        value: "",
        priority: -50,
      },
    ],
  });
  assertEquals(parse(contents.replaceAll("\n", "\r\n")), parse(contents));
});

Deno.test("parse: reads the head", () => {
  assertEquals(head("snippet a"), ["a", null]);
  assertEquals(head('snippet a "b c"'), ["a", "b c"]);
  assertEquals(head('snippet a "b c" bw'), ["a", "b c"]);
  assertEquals(head('snippet "a b" "c"'), ["a b", "c"]);
  assertEquals(head('snippet !a "b! "c" b'), ['a "b', "c"]);
  assertEquals(head('snippet "a"'), ['"a"', null]);
  assertEquals(head('snippet || "List"'), ["||", "List"]);
  assertEquals(head("snippet a b"), undefined);
  assertEquals(head("snippet"), undefined);
});

Deno.test("parse: leaves out what is not supported yet", () => {
  const body = (value: string) => triggers(`snippet a\n${value}\nendsnippet`);
  for (
    const value of [
      "`!p snip.rv = 1`",
      "`!v 1``!p 2`",
      "`!v 1",
      "`!v 1`${1/a/b/}",
      "`date`",
      "$1${1/a/b/}",
      "${0|a,b|}",
      "${1/a/b}",
      "${VISUAL:c/a/b/}",
    ]
  ) assertEquals(body(value), [], value);
  for (
    const value of [
      "`!v '${1/a/b/}\\`'`",
      "\\`a\\`",
      "\\${1/a/b/}",
      "${VISUAL:a}/b",
      "${1:a/b}",
      "${1|a,b|}",
    ]
  ) {
    assertEquals(body(value), ["a"], value);
  }

  assertEquals(triggers('snippet "a+" "b" r\nendsnippet'), []);
  assertEquals(
    triggers(`context "True"
snippet a
endsnippet
post_jump "f()"
snippet b
endsnippet
global !p
snippet c
endsnippet
endglobal
snippet d
endsnippet`),
    ["d"],
  );
});

Deno.test("parse: ignores a snippet without its end", () => {
  assertEquals(triggers("snippet a\nendsnippet\nsnippet b\nfoo"), ["a"]);
});

Deno.test("parse: reads where the trigger is expanded", () => {
  const position = (options: string) =>
    parse(`snippet a "b" ${options}\nendsnippet`).definitions[0].position;
  assertEquals(position(""), "space");
  assertEquals(position("i"), "anywhere");
  assertEquals(position("wi"), "word");
  assertEquals(position("bi"), "lineStart");
});

Deno.test("parse: loads Python code if there is a runtime", () => {
  const contents = `global !p
a = 1
endglobal
snippet a
\`!p snip.rv = a\`
endsnippet
snippet b
endsnippet
snippet c
\`date\`\`!p 1\`
endsnippet
global !p
b = 2
endglobal`;
  assertEquals(triggers(contents), ["b"]);
  const { definitions } = parse(contents, { python: true });
  assertEquals(
    definitions.map(({ trigger, globals }) => [trigger, globals]),
    [["a", ["a = 1", "b = 2"]], ["b", undefined]],
  );
});

Deno.test("parse: loads transformations if there is a runtime", () => {
  for (const value of ["$1${1/`(a)}/$1/g}", "${VISUAL:c/a/b/}"]) {
    const contents = `snippet a\n${value}\nendsnippet`;
    assertEquals(parse(contents).definitions, []);
    assertEquals(parse(contents, { python: true }).definitions.length, 1);
  }
});

Deno.test("parse: loads regular expression triggers if there is a runtime", () => {
  const contents = `snippet "a+" "b" r
endsnippet
snippet /(a)|b/ "c" br
endsnippet`;
  assertEquals(parse(contents).definitions, []);
  assertEquals(
    parse(contents, { python: true }).definitions.map((
      { trigger, pattern, position },
    ) => [trigger, pattern, position]),
    [["", "a+", "anywhere"], ["", "(a)|b", "lineStart"]],
  );
});
