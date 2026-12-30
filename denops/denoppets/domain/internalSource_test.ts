import { assertEquals } from "../dev/deps.ts";
import { InternalSource } from "./internalSource.ts";
import type { Finder, Loader } from "./model.ts";

/** Each filetype has two files, and only the first one has `extends`. */
const finder: Finder = (filetype) =>
  Promise.resolve([`${filetype}1`, `${filetype}2`]);

const createLoader = (
  dependencies: Record<string, string[]>,
  wait: (path: string) => Promise<void> = () => Promise.resolve(),
): Loader =>
async (filetype, path) => {
  await wait(path);
  return {
    dependencies: path.endsWith("1") ? dependencies[filetype] ?? [] : [],
    snippets: [{
      trigger: path,
      description: null,
      value: "",
      filetype,
      priority: 0,
      snippetType: "snipmate",
    }],
  };
};

const triggers = (source: InternalSource, filetype: string) =>
  source.snippetsFor(filetype).map(({ trigger }) => trigger);

Deno.test("entry resolves after dependencies are loaded", async () => {
  const source = new InternalSource(finder, createLoader({ a: ["b"] }));
  await source.entry("a");
  assertEquals(triggers(source, "a"), ["a1", "a2", "b1", "b2"]);
});

Deno.test("entry loads each filetype only once", async () => {
  const source = new InternalSource(finder, createLoader({}));
  await Promise.all([source.entry("a"), source.entry("a")]);
  await source.entry("a");
  assertEquals(triggers(source, "a"), ["a1", "a2"]);
});

Deno.test("entry waits for a dependency that is already loading", async () => {
  const gate = Promise.withResolvers<void>();
  const source = new InternalSource(
    finder,
    createLoader(
      { a: ["b"] },
      (path) => path === "b2" ? gate.promise : Promise.resolve(),
    ),
  );
  const loadingB = source.entry("b");
  let done = false;
  const loadingA = source.entry("a").then(() => done = true);

  await new Promise((resolve) => setTimeout(resolve, 0));
  assertEquals(done, false);

  gate.resolve();
  await Promise.all([loadingA, loadingB]);
  assertEquals(triggers(source, "a"), ["a1", "a2", "b1", "b2"]);
});

Deno.test("circular extends are supported", async () => {
  const source = new InternalSource(
    finder,
    createLoader({ a: ["b"], b: ["a"] }),
  );
  await Promise.all([source.entry("a"), source.entry("b")]);
  assertEquals(triggers(source, "a"), ["a1", "a2", "b1", "b2"]);
});

Deno.test("a broken file does not affect the others", async () => {
  const source = new InternalSource(
    finder,
    createLoader(
      {},
      (path) => path === "a1" ? Promise.reject("broken") : Promise.resolve(),
    ),
  );
  await source.entry("a");
  assertEquals(triggers(source, "a"), ["a2"]);
});
