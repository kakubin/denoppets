import { expandGlob, ExpandGlobOptions, WalkEntry } from "./../deps.ts";

const defaultOption = { includeDirs: false };

export const extractPath = (entry: WalkEntry) => entry.path;

export const dirGlob = (
  path: string,
  patterns: string[],
) => {
  const option: ExpandGlobOptions = {
    ...defaultOption,
    root: path,
  };

  return async function* (
    patterns: string[],
    option: ExpandGlobOptions,
  ) {
    for (const pattern of patterns) {
      yield* map(pattern, option);
    }
    return;
  }(patterns, option);
};

async function* map(pattern: string, option: ExpandGlobOptions) {
  for await (const entry of expandGlob(pattern, option)) {
    yield extractPath(entry);
  }
}
