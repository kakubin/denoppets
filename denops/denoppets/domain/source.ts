import type { Finder, Loader } from "./model.ts";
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

  snippetsFor(filetype: string) {
    const defaults = this._internalSources.flatMap((source) =>
      source.snippetsFor("_")
    );
    const snippets = this._internalSources.flatMap((source) =>
      source.snippetsFor(filetype)
    );
    return [...defaults, ...snippets];
  }
}
