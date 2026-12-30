import { autocmd, Denops, ensure, is } from "./deps.ts";
import { Denoppets } from "./denoppets.ts";
import { dropShadowed, findByTrigger } from "./domain/trigger.ts";
import { EditorRuntime } from "./driver/editorPython.ts";
import { resolvePatterns } from "./python.ts";
import { Session } from "./session.ts";

export async function main(denops: Denops) {
  const unknown_rtp = await denops.eval("&rtp");
  const rtp = ensure(unknown_rtp, is.String);
  // Vim may lack +python3, and Neovim needs pynvim
  const runtime = await denops.call("has", "python3")
    ? new EditorRuntime(denops)
    : undefined;
  const denoppets = new Denoppets(rtp.split(","), {
    python: runtime !== undefined,
  });
  const session = new Session(denops, runtime);

  const load = async (ftEval: string) => {
    const filetypes = ["_", ...ftEval.split(".")];
    await Promise.all(filetypes.map((filetype) => denoppets.entry(filetype)));
  };

  const currentSnippets = async () => {
    const filetype = ensure(await denops.eval("&filetype"), is.String);
    await load(filetype);
    return denoppets.currentSnippets(filetype);
  };

  const findExpandable = async () => {
    const context = await session.context();
    const snippets = await resolvePatterns(
      await currentSnippets(),
      context.before,
      runtime,
    );
    const snippet = findByTrigger(snippets, context.before);
    return snippet && { snippet, context };
  };

  denops.dispatcher = {
    async entry(arg1: unknown) {
      await load(ensure(arg1, is.String));
    },

    async snippetsInCurrentScope(): Promise<unknown> {
      return dropShadowed(await currentSnippets());
    },

    async canExpandSnippet(): Promise<boolean> {
      return await findExpandable() !== undefined;
    },

    async expandSnippet(): Promise<boolean> {
      const found = await findExpandable();
      if (!found) return false;
      await session.expand(found.snippet, found.context);
      return true;
    },

    async updateMirrors(): Promise<void> {
      await session.updateMirrors();
    },

    async canJumpForwards(): Promise<boolean> {
      return await session.jumpable(1);
    },

    async canJumpBackwards(): Promise<boolean> {
      return await session.jumpable(-1);
    },

    async jumpForwards(): Promise<boolean> {
      return await session.jump(1);
    },

    async jumpBackwards(): Promise<boolean> {
      return await session.jump(-1);
    },
  };

  await autocmd.group(denops, "register-source", (helper) => {
    helper.define(
      "BufEnter",
      "*",
      `call denops#notify('${denops.name}', 'entry', [&filetype])`,
    );
  });
}
