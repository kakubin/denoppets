import type { FileType, Finder, Loader, Snippet } from "./model.ts";

type DependencyMap = Map<FileType, FileType[]>;

export class InternalSource {
  _dependencyMap: DependencyMap = new Map();
  _snippets: Snippet[] = [];

  constructor(private _finder: Finder, private _loader: Loader) {}

  async entry(filetype: FileType) {
    if (this._dependencyMap.get(filetype)) return;

    const paths = await this._finder(filetype);
    paths.forEach(async (path) => {
      const loaded = await this._loader(filetype, path);
      this._register(...loaded.snippets);
      this._registerDependency(filetype, loaded.dependencies);
      loaded.dependencies.forEach((dependency) => this.entry(dependency));
    });
  }

  _register(...snippets: Snippet[]) {
    this._snippets.push(...snippets);
  }

  _registerDependency(filetype: FileType, dependencies: FileType[]) {
    this._dependencyMap.set(filetype, dependencies);
  }

  snippetsFor(filetype: FileType): Snippet[] {
    const pure = this._snippets.filter((snippet) =>
      snippet.filetype === filetype
    );
    const ext = this._dependencyMap.get(filetype);

    if (!ext) return pure;
    const extSnippets = ext.flatMap((extension) => this.snippetsFor(extension));

    return [...pure, ...extSnippets];
  }
}
