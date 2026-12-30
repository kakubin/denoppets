import type { FileType, Finder, Loader } from "../../domain/model.ts";
import { generatePattern as snipmatePattern } from "../../driver/snipmate/pattern.ts";
import { generateFinder, Glober } from "../../adaptor/fileFinder.ts";
import { parse } from "../../driver/snipmate/parser.ts";
import { parseSnippetFile } from "../../driver/snipmate/snippetFile.ts";
import { convert } from "../../driver/snipmate/converter.ts";

export const snipmateSourceFactory = (
  rtp: string[],
  dirGlob: Glober,
  readFile: (filepath: string) => Promise<string>,
): { finder: Finder; loader: Loader } => {
  const finder = generateFinder(rtp, dirGlob)(snipmatePattern);
  const loader: Loader = async (filetype: FileType, filepath: string) => {
    const content = await readFile(filepath);
    const fileProps = filepath.endsWith(".snippet")
      ? parseSnippetFile(filepath, content)
      : parse(content);
    return convert(filetype, fileProps);
  };

  return {
    finder,
    loader,
  };
};
