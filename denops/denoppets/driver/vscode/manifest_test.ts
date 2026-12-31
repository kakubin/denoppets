import { assertEquals } from "../../dev/deps.ts";
import { findSnippetFiles } from "./manifest.ts";

Deno.test("findSnippetFiles", () => {
  const manifest = JSON.stringify({
    contributes: {
      snippets: [
        { language: "ruby", path: "./ruby.json" },
        { language: ["csharp", "cs"], path: "./cs.json" },
        { language: ["ruby", "all"], path: "all.json" },
        { path: "./broken.json" },
      ],
    },
  });
  assertEquals(findSnippetFiles(manifest, "ruby"), ["ruby.json", "all.json"]);
  assertEquals(findSnippetFiles(manifest, "cs"), ["cs.json"]);
  assertEquals(findSnippetFiles(manifest, "_"), ["all.json"]);
  assertEquals(findSnippetFiles(manifest, ""), []);
});

Deno.test("findSnippetFiles: package.json without snippets", () => {
  assertEquals(findSnippetFiles('{ "name": "foo" }', "ruby"), []);
  assertEquals(findSnippetFiles('{ "contributes": {} }', "ruby"), []);
});
