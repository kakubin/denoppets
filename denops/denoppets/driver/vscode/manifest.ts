import { is, parseJsonc } from "../../deps.ts";
import type { FileType } from "../../domain/model.ts";

/** Language identifiers of VSCode that differ from the filetype of Vim */
const filetypes: Record<string, FileType> = {
  // Not in VSCode, but used by collections such as friendly-snippets
  all: "_",
  global: "_",

  bat: "dosbatch",
  bibtex: "bib",
  coffeescript: "coffee",
  csharp: "cs",
  "git-commit": "gitcommit",
  "git-rebase": "gitrebase",
  jade: "pug",
  latex: "tex",
  makefile: "make",
  "objective-c": "objc",
  "objective-cpp": "objcpp",
  plaintext: "text",
  powershell: "ps1",
  restructuredtext: "rst",
  shellscript: "sh",
  viml: "vim",
};

const isContribution = is.ObjectOf({
  language: is.UnionOf([is.String, is.ArrayOf(is.String)]),
  path: is.String,
});

const isManifest = is.ObjectOf({
  contributes: is.ObjectOf({ snippets: is.Array }),
});

/**
 * Finds the snippet files for a filetype in `package.json`. The paths are
 * relative to it. Most of `package.json` have no snippets.
 */
export const findSnippetFiles = (
  contents: string,
  filetype: FileType,
): string[] => {
  const manifest = parseJsonc(contents);
  if (!isManifest(manifest)) return [];

  const paths = manifest.contributes.snippets.filter(isContribution)
    .filter(({ language }) =>
      [language].flat().some((id) =>
        (Object.hasOwn(filetypes, id) ? filetypes[id] : id) === filetype
      )
    )
    .map(({ path }) => path.replace(/^\.\//, ""));
  return [...new Set(paths)];
};
