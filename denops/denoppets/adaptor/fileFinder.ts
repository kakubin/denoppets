export type Glober = (
  path: string,
  patterns: string[],
) => AsyncIterableIterator<string>;

export type PatternGenerator = (filetype: string) => string[];

export type Finder = (filetype: string) => Promise<string[]>;

/** Finds files in the order of `rtp`, so that earlier directories win. */
export const generateFinder = (rtp: string[], glober: Glober) => {
  return (patternGenerator: PatternGenerator): Finder =>
  async (filetype: string) => {
    const patterns = patternGenerator(filetype);
    const paths = await Promise.all(
      rtp.map((path) => Array.fromAsync(glober(path, patterns))),
    );
    return paths.flat();
  };
};
