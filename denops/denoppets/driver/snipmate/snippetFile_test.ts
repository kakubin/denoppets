import { assertEquals } from "../../dev/deps.ts";
import { parseSnippetFile } from "./snippetFile.ts";

const definition = (path: string, contents = "") =>
  parseSnippetFile(path, contents).definitions[0];

Deno.test("parseSnippetFile: takes the trigger from the path", () => {
  assertEquals(definition("/rtp/snippets/c/for.snippet"), {
    trigger: "for",
    description: null,
    value: "",
  });
  assertEquals(definition("/rtp/snippets/c/for/with index.snippet"), {
    trigger: "for",
    description: "with index",
    value: "",
  });
});

Deno.test("parseSnippetFile: keeps dots and parent directories intact", () => {
  assertEquals(
    definition("/snippets/x/snippets/c/std.io.snippet").trigger,
    "std.io",
  );
});

Deno.test("parseSnippetFile: uses the whole contents as the body", () => {
  const contents = "# not a comment\nsnippet x\n\tindented\n\nend\n";
  assertEquals(
    definition("/snippets/c/a.snippet", contents).value,
    contents.slice(0, -1),
  );
  assertEquals(definition("/snippets/c/a.snippet", "a\r\nb\r\n").value, "a\nb");
});
