import { FileProps } from "./snippet.ts";
import type { FileType, Snippet } from "../../domain/model.ts";

/** The same as in UltiSnips, whose snippets win over the ones of snipMate. */
const BASE_PRIORITY = -1000;

export const remap = (
  fileProps: FileProps,
  filetype: string,
): Snippet[] => {
  return fileProps.definitions.map((definition) => {
    return {
      ...definition,
      filetype,
      priority: BASE_PRIORITY + fileProps.priority,
      snippetType: "snipmate",
    };
  });
};

export const convert = (
  filetype: FileType,
  fileProps: FileProps,
): { dependencies: string[]; snippets: Snippet[] } => {
  return {
    dependencies: fileProps.extensions,
    snippets: remap(fileProps, filetype),
  };
};
