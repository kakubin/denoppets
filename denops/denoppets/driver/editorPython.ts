import type { Denops } from "../deps.ts";
import type { PythonRequest, PythonRuntime } from "../python.ts";

/** Runs Python in Vim or Neovim, which has to support it. */
export class EditorRuntime implements PythonRuntime {
  constructor(private denops: Denops) {}

  evaluate(request: PythonRequest) {
    return this.#call("evaluate", request);
  }

  match(request: { patterns: string[]; text: string }) {
    return this.#call("match", request);
  }

  /** Calls a function in `pythonx/denoppets_snippet.py`. */
  async #call(name: string, request: unknown) {
    const result = await this.denops.call(
      "denoppets#python#call",
      name,
      JSON.stringify(request),
    );
    return JSON.parse(result as string);
  }
}
