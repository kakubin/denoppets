import { assertEquals } from "../dev/deps.ts";
import { dirGlob } from "../driver/denoFileFinder.ts";
import { generatePattern } from "../driver/snipmate/pattern.ts";
import { generateFinder, type Glober } from "./fileFinder.ts";

Deno.test("finder keeps the order of runtimepath", async () => {
  const delays: Record<string, number> = { "/a": 10, "/b": 0 };
  const glober: Glober = async function* (path, patterns) {
    await new Promise((resolve) => setTimeout(resolve, delays[path]));
    for (const pattern of patterns) yield `${path}/${pattern}`;
  };
  const find = generateFinder(["/a", "/b"], glober)((ft) => [ft, `${ft}2`]);
  assertEquals(await find("x"), ["/a/x", "/a/x2", "/b/x", "/b/x2"]);
});

Deno.test("finder looks only in snippets/ right under runtimepath", async () => {
  const tmp = await Deno.realPath(await Deno.makeTempDir());
  try {
    // Like ~/.vim, which may be a symbolic link and contain other plugins
    const plugin = `${tmp}/dotvim/plugged/foo`;
    for (const dir of [`${tmp}/dotvim`, plugin]) {
      await Deno.mkdir(`${dir}/snippets`, { recursive: true });
      await Deno.writeTextFile(`${dir}/snippets/ruby.snippets`, "");
    }
    await Deno.symlink(`${tmp}/dotvim`, `${tmp}/link`);

    const rtp = [`${tmp}/link`, `${tmp}/missing`, plugin];
    const find = generateFinder(rtp, dirGlob)(generatePattern);
    assertEquals(await find("ruby"), [
      `${tmp}/link/snippets/ruby.snippets`,
      `${plugin}/snippets/ruby.snippets`,
    ]);
  } finally {
    await Deno.remove(tmp, { recursive: true });
  }
});
