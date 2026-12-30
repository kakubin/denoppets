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
}
