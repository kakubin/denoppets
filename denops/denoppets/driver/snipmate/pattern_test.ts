import { assertEquals } from "../../dev/deps.ts";
import { dirGlob } from "../denoFileFinder.ts";
import { generatePattern } from "./pattern.ts";

const find = async (files: string[], filetype: string): Promise<string[]> => {
  const root = await Deno.realPath(await Deno.makeTempDir());
  try {
    for (const file of files) {
      const path = `${root}/snippets/${file}`;
      await Deno.mkdir(path.replace(/\/[^/]*$/, ""), { recursive: true });
      await Deno.writeTextFile(path, "");
    }
    const found = await Array.fromAsync(
      dirGlob(root, generatePattern(filetype)),
    );
    return found.map((path) => path.replace(`${root}/snippets/`, "")).sort();
  } finally {
    await Deno.remove(root, { recursive: true });
  }
};

Deno.test("generatePattern: matches the files of the filetype", async () => {
  const files = [
    "c.snippets",
    "c/a.snippet",
    "c/a.snippets",
    "c/a/b.snippet",
    "c_a.snippets",
  ];
  assertEquals(await find(files, "c"), files);
});

Deno.test("generatePattern: does not match other filetypes", async () => {
  const files = ["cpp.snippets", "css/a.snippet", "css/a.snippets"];
  assertEquals(await find(files, "c"), []);
});

Deno.test("generatePattern: matches nothing for an empty filetype", async () => {
  const files = ["c.snippets", "c/a.snippets", "_.snippets"];
  assertEquals(await find(files, ""), []);
});
