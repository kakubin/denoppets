import { FileProps } from "./snippet.ts";
import type { FileType, Snippet } from "../../domain/model.ts";

export const remap = (
  fileProps: FileProps,
  filetype: string,
): Snippet[] => {
  return fileProps.definitions.map((definition) => {
    return {
      ...definition,
      filetype,
      priority: fileProps.priority,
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
