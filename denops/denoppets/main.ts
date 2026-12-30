import { autocmd, Denops, ensure, execute, is } from "./deps.ts";
import { Denoppets } from "./denoppets.ts";

export async function main(denops: Denops) {
  const unknown_rtp = await denops.eval("&rtp");
  const rtp = ensure(unknown_rtp, is.String);
  const denoppets = new Denoppets(rtp.split(","));

  denops.dispatcher = {
    async entry(arg1: unknown) {
      const ftEval = ensure(arg1, is.String);
      const filetypes = ftEval.split(".");
      await Promise.all(
        filetypes.map((filetype) => denoppets.entry(filetype)),
      );
    },

    async snippetsInCurrentScope(): Promise<unknown> {
      const filetype = ensure(await denops.eval("&filetype"), is.String);
      const snippets = denoppets.currentSnippets(filetype);
      return snippets;
    },
  };

  await autocmd.group(denops, "register-source", (helper) => {
    helper.define(
      "BufEnter",
      "*",
      `call denops#notify('${denops.name}', 'entry', [&filetype])`,
    );
  });

  await execute(
    denops,
    `
    inoremap <expr><silent> g:denoppets#key_map.expand call denops#notify('${denops.name}', 'expand')
    snoremap <expr><silent> g:denoppets#key_map.expand call denops#notify('${denops.name}', 'expand')
    `,
  );
}
