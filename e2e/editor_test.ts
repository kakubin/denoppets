/**
 * Tests with real editors. They need Vim, Neovim and denops.vim:
 *
 *   DENOPS_PATH=/path/to/denops.vim deno task test:e2e
 */
import { assertEquals } from "../denops/denoppets/dev/deps.ts";
import { scenarios } from "./scenarios.ts";

const TIMEOUT = 90_000;

// Vim reads keys from stdin, so it has to stay open
const editors: Record<string, string[]> = {
  vim: ["--not-a-term", "-T", "dumb", "-N", "-i", "NONE"],
  nvim: ["--headless", "-i", "NONE"],
};

type Output = {
  error: string;
  messages: string;
  mappings: string[];
  results: string[][][];
};

const run = async (editor: string, selection: string): Promise<Output> => {
  const denops = Deno.env.get("DENOPS_PATH");
  if (!denops) throw new Error("Set DENOPS_PATH to the path of denops.vim");

  const dir = await Deno.makeTempDir();
  try {
    const input = scenarios(selection).map((scenario) => ({
      lines: [],
      commands: [],
      ...scenario,
    }));
    await Deno.writeTextFile(
      `${dir}/input.json`,
      JSON.stringify({ selection, scenarios: input }),
    );
    const process = new Deno.Command(editor, {
      args: [
        ...editors[editor],
        "-u",
        new URL("./runner.vim", import.meta.url).pathname,
      ],
      env: {
        DENOPS_PATH: denops,
        E2E_INPUT: `${dir}/input.json`,
        E2E_OUTPUT: `${dir}/output.json`,
      },
      stdin: "piped",
      stdout: "null",
      stderr: "null",
    }).spawn();
    const timer = setTimeout(() => process.kill("SIGKILL"), TIMEOUT);
    await process.status;
    clearTimeout(timer);
    await process.stdin.close().catch(() => {});

    return JSON.parse(await Deno.readTextFile(`${dir}/output.json`));
  } finally {
    await Deno.remove(dir, { recursive: true });
  }
};

const targets = Object.keys(editors).flatMap((editor) =>
  ["inclusive", "exclusive"].map((selection) => ({ editor, selection }))
);
// Editors run at the same time, and each test below waits for its own
const outputs = targets.map(({ editor, selection }) => run(editor, selection));
// Failures are reported by the tests
outputs.forEach((output) => output.catch(() => {}));

targets.forEach(({ editor, selection }, index) => {
  Deno.test({
    name: `${editor} (selection=${selection})`,
    sanitizeOps: false,
    sanitizeResources: false,
    fn: async (t) => {
      const output = await outputs[index];
      assertEquals(output.error, "", output.messages);

      await t.step("defines no mappings by default", () => {
        assertEquals(output.mappings, []);
      });
      for (const [i, { name, steps }] of scenarios(selection).entries()) {
        await t.step(name, () => {
          assertEquals(
            output.results[i],
            steps.map(({ expected }) => expected),
          );
        });
      }
    },
  });
});
