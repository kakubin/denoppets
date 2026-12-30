import type { Finder, Loader, Snippet } from "./model.ts";
import { InternalSource } from "./internalSource.ts";

export class Source {
  _internalSources: InternalSource[];

  constructor(...factories: { finder: Finder; loader: Loader }[]) {
    this._internalSources = factories.map((factory) => {
      return new InternalSource(factory.finder, factory.loader);
    });
    this.entry("_");
  }

  async entry(filetype: string) {
    await Promise.all(
      this._internalSources.map((source) => source.entry(filetype)),
    );
  }

  /** Accepts a compound filetype such as "javascript.jsx". */
  snippetsFor(filetype: string): Snippet[] {
    const filetypes = ["_", ...filetype.split(".")];
    const snippets = filetypes.flatMap((ft) =>
      this._internalSources.flatMap((source) => source.snippetsFor(ft))
    );
    // Several filetypes may extend the same one
    return [...new Set(snippets)];
  }
}
