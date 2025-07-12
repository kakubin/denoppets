import {
  BaseSource,
  GatherArguments,
} from "jsr:@shougo/ddc-vim@~9.5.0/./source";
import { DdcGatherItems } from "jsr:@shougo/ddc-vim@~9.5.0/./types";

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
