import type { Finder, Loader } from "../../domain/model.ts";
import { generateFinder, type Glober } from "../../adaptor/fileFinder.ts";
import { findSnippetFiles } from "../../driver/vscode/manifest.ts";
import { parse } from "../../driver/vscode/parser.ts";

/** Lower than the one of snipMate */
const PRIORITY = -2000;

export const vscodeSourceFactory = (
  rtp: string[],
  dirGlob: Glober,
  readFile: (filepath: string) => Promise<string>,
): { finder: Finder; loader: Loader } => {
  const findManifests = generateFinder(rtp, dirGlob)(() => ["package.json"]);

  return {
    finder: async (filetype) => {
      const manifests = await findManifests(filetype);
      const paths = await Promise.all(manifests.map(async (manifest) => {
        try {
          const directory = manifest.replace(/[^\\/]*$/, "");
          return findSnippetFiles(await readFile(manifest), filetype)
            .map((path) => directory + path);
        } catch (error) {
          // It may belong to a plugin that has nothing to do with snippets
          console.error(`Failed to load ${manifest}:`, error);
          return [];
        }
      }));
      return paths.flat();
    },
    loader: async (filetype, filepath) => ({
      dependencies: [],
      snippets: parse(await readFile(filepath)).map((definition) => ({
        ...definition,
        filetype,
        priority: PRIORITY,
        snippetType: "vscode",
      })),
    }),
  };
};
