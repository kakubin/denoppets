import type { Snippet } from "./domain/model.ts";

/** Everything that code in a snippet can refer to, except for Vim. */
export type PythonRequest = {
  /** Identifies the expanded snippet, whose code blocks share variables */
  id: number;
  /** Snippets that are still in use, including `id` */
  live: number[];
  /** Code in `global !p` */
  globals: string[];
  /** Code blocks and the text that they have inserted */
  blocks: { code: string; value: string }[];
  tabstops: Record<number, string>;
  visual: { mode: string; text: string };
  indent: string;
  /** Regular expression trigger and the text before the cursor */
  match: { pattern: string; text: string } | null;
  options: { expandtab: boolean; shiftwidth: number; tabstop: number };
};

export type PythonResult = {
  /** Text of each block, which is unchanged if the code failed */
  values: string[];
  error: string | null;
};

/** Runs `pythonx/denoppets_snippet.py` somewhere. */
export interface PythonRuntime {
  evaluate(request: PythonRequest): Promise<PythonResult>;
  /** Returns the text at the end of `text` that each pattern matches. */
  match(
    request: { patterns: string[]; text: string },
  ): Promise<{ matches: (string | null)[]; error: string | null }>;
}

/** Replaces regular expression triggers with the text that they match. */
export const resolvePatterns = async (
  snippets: Snippet[],
  text: string,
  runtime?: PythonRuntime,
): Promise<Snippet[]> => {
  const patterns = snippets.flatMap(({ pattern }) => pattern ?? []);
  if (!runtime || !patterns.length) return snippets;

  const { matches, error } = await runtime.match({ patterns, text });
  if (error) console.error(`Failed to match a trigger: ${error}`);
  return snippets.map((snippet) =>
    snippet.pattern === undefined
      ? snippet
      : { ...snippet, trigger: matches.shift() ?? "" }
  );
};
