import { assertEquals } from "../../dev/deps.ts";
import { dirGlob } from "../denoFileFinder.ts";
import { generatePattern } from "./pattern.ts";

Deno.test("generatePattern", async () => {
  const root = await Deno.realPath(await Deno.makeTempDir());
  const find = async (filetype: string) => {
    const paths = await Array.fromAsync(
      dirGlob(root, generatePattern(filetype)),
    );
    return paths.map((path) => path.replace(`${root}/UltiSnips/`, "")).sort();
  };
  try {
    await Deno.mkdir(`${root}/UltiSnips/c`, { recursive: true });
    const files = [
      "all.snippets",
      "c.snippets",
      "c/.a.un~",
      "c/a",
      "c/b.snippets",
      "c_a.snippets",
      "cpp.snippets",
    ];
    for (const file of files) {
      await Deno.writeTextFile(`${root}/UltiSnips/${file}`, "");
    }
    assertEquals(
      await find("c"),
      ["c.snippets", "c/a", "c/b.snippets", "c_a.snippets"],
    );
    assertEquals(await find("_"), ["all.snippets"]);
    assertEquals(await find(""), []);
  } finally {
    await Deno.remove(root, { recursive: true });
  }
});
