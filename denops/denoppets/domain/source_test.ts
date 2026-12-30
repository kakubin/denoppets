import { assertEquals } from "../dev/deps.ts";
import type { Loader } from "./model.ts";
import { Source } from "./source.ts";

const extend: Record<string, string[]> = { ts: ["js"], jsx: ["js"] };

const loader: Loader = (filetype) =>
  Promise.resolve({
    dependencies: extend[filetype] ?? [],
    snippets: [{
      trigger: `${filetype}-trigger`,
      description: null,
      value: "",
      filetype,
      priority: 0,
      snippetType: "snipmate",
    }],
  });

const triggersFor = async (filetype: string) => {
  const source = new Source({
    finder: (ft) => Promise.resolve([ft]),
    loader,
  });
  await Promise.all(
    ["_", ...filetype.split(".")].map((ft) => source.entry(ft)),
  );
  return source.snippetsFor(filetype).map(({ trigger }) => trigger);
};

Deno.test("snippetsFor: includes global snippets", async () => {
  assertEquals(await triggersFor("js"), ["_-trigger", "js-trigger"]);
});

Deno.test("snippetsFor: supports compound filetypes", async () => {
  assertEquals(
    await triggersFor("vue.css"),
    ["_-trigger", "vue-trigger", "css-trigger"],
  );
});

Deno.test("snippetsFor: does not repeat shared dependencies", async () => {
  assertEquals(
    await triggersFor("ts.jsx"),
    ["_-trigger", "ts-trigger", "js-trigger", "jsx-trigger"],
  );
});
