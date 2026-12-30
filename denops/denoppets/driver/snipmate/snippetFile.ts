import type { FileProps } from "./snippet.ts";

/**
 * Parses a `.snippet` file, which holds the body of a single snippet.
 *
 * The trigger comes from the path, as in snipMate:
 *   - `snippets/{filetype}/{trigger}.snippet`
 *   - `snippets/{filetype}/{trigger}/{description}.snippet`
 */
export const parseSnippetFile = (
  filepath: string,
  contents: string,
): FileProps => {
  const names = filepath.replace(/\.snippet$/, "").split(/[\\/]/);
  const [trigger, description = null] = names.slice(
    names.lastIndexOf("snippets") + 2,
  );
  const value = contents.replace(/\r\n/g, "\n").replace(/\n$/, "");
  return {
    definitions: trigger ? [{ trigger, description, value }] : [],
    extensions: [],
    priority: 0,
  };
};
