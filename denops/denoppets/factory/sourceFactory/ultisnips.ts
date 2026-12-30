import type { Finder, Loader } from "../../domain/model.ts";
import { generateFinder, type Glober } from "../../adaptor/fileFinder.ts";
import { parse } from "../../driver/ultisnips/parser.ts";
import { generatePattern } from "../../driver/ultisnips/pattern.ts";

export const ultisnipsSourceFactory = (
  rtp: string[],
  dirGlob: Glober,
  readFile: (filepath: string) => Promise<string>,
  options: { python: boolean },
): { finder: Finder; loader: Loader } => ({
  finder: generateFinder(rtp, dirGlob)(generatePattern),
  loader: async (filetype, filepath) => {
    const { definitions, extensions } = parse(
      await readFile(filepath),
      options,
    );
    return {
      dependencies: extensions,
      snippets: definitions.map((definition) => ({
        ...definition,
        filetype,
        snippetType: "UltiSnip",
      })),
    };
  },
});
