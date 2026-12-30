import type { Denops } from "../deps.ts";
import type { PythonRequest, PythonResult, PythonRuntime } from "../python.ts";

/** Runs Python in Vim or Neovim, which has to support it. */
export class EditorRuntime implements PythonRuntime {
  constructor(private denops: Denops) {}

  async evaluate(request: PythonRequest): Promise<PythonResult> {
    const result = await this.denops.call(
      "denoppets#python#evaluate",
      JSON.stringify(request),
    );
    return JSON.parse(result as string);
  }
}
