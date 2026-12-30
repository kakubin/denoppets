import type { Denops } from "../../deps.ts";
import type {
  PythonRequest,
  PythonResult,
  PythonRuntime,
} from "../../python.ts";

type Evaluate = (request: string) => Promise<string>;

const MODULES = "/denoppets";

/** Runs Python in this process, without any Python installed. */
export class PyodideRuntime implements PythonRuntime {
  #evaluate?: Promise<Evaluate>;

  constructor(private denops: Denops, private rtp: string[]) {}

  async evaluate(request: PythonRequest): Promise<PythonResult> {
    // Starting it takes time and memory, so wait until it is needed
    this.#evaluate ??= this.#start();
    const evaluate = await this.#evaluate;
    return JSON.parse(await evaluate(JSON.stringify(request)));
  }

  async #start(): Promise<Evaluate> {
    // deno-lint-ignore no-import-prefix
    const { loadPyodide } = await import("npm:pyodide@314.0.8");
    const pyodide = await loadPyodide();
    pyodide.registerJsModule("_denoppets_host", {
      evaluate: async (expr: string) =>
        JSON.stringify(await this.denops.eval(expr)),
      execute: (command: string) => this.denops.cmd(command),
    });

    pyodide.FS.mkdirTree(MODULES);
    for (
      const [name, url] of Object.entries({
        "vim.py": new URL("./vim.py", import.meta.url),
        "denoppets_snippet.py": new URL(
          "../../../../pythonx/denoppets_snippet.py",
          import.meta.url,
        ),
      })
    ) {
      pyodide.FS.writeFile(`${MODULES}/${name}`, await Deno.readTextFile(url));
    }

    const paths = [MODULES];
    for (
      const [index, directory] of (await this.#moduleDirectories()).entries()
    ) {
      const path = `/runtimepath/${index}`;
      await pyodide.mountNodeFS(path, directory);
      paths.push(path);
    }
    const sys = pyodide.pyimport("sys");
    // Do not leave files in the directories of other plugins
    sys.dont_write_bytecode = true;
    for (const path of paths) sys.path.append(path);

    const { evaluate } = pyodide.pyimport("denoppets_snippet");
    return (request) => evaluate.callPromising(request);
  }

  /** Vim can import modules from these directories in 'runtimepath'. */
  async #moduleDirectories(): Promise<string[]> {
    const candidates = this.rtp.flatMap((
      path,
    ) => [`${path}/python3`, `${path}/pythonx`]);
    const exists = await Promise.all(
      candidates.map((path) =>
        Deno.stat(path).then((stat) => stat.isDirectory, () => false)
      ),
    );
    return candidates.filter((_, index) => exists[index]);
  }
}
