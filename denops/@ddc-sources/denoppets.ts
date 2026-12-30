import {
  BaseSource,
  type DdcGatherItems,
  type GatherArguments,
} from "./denoppets/deps.ts";

export type Snippet = {
  trigger: string;
  description?: string;
};

const snippetToDdcItem = (snippet: Snippet) => {
  return {
    word: snippet.trigger,
    menu: snippet.description,
  };
};

type Params = Record<PropertyKey, never>;

export class Source extends BaseSource<Params> {
  async gather(
    { denops }: GatherArguments<Params>,
  ): Promise<DdcGatherItems> {
    const snippets = await denops.dispatch(
      "denoppets",
      "snippetsInCurrentScope",
    ) as Snippet[];

    return snippets.map(snippetToDdcItem);
  }

  params(): Params {
    return {};
  }
}
