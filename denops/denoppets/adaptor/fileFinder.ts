export type Glober = (
  path: string,
  patterns: string[],
) => AsyncIterableIterator<string>;

export type PatternGenerator = (filetype: string) => string[];

export type Finder = (filetype: string) => Promise<string[]>;

export const generateFinder = (rtp: string[], glober: Glober) => {
  const dir = rtp.filter((path) => /snippet/.test(path));
  return (patternGenerator: PatternGenerator): Finder =>
  async (filetype: string) => {
    const patterns = patternGenerator(filetype);
    const paths = dir.map((path) => glober(path, patterns));
    const result: string[] = [];

    await Promise.all(paths.map(async (asyncIterator) => {
      for await (const entry of asyncIterator) {
        result.push(entry);
      }
    }));

    return result;
  };
};
