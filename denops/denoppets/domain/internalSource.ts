import type { FileType, Finder, Loader, Snippet } from "./model.ts";

type DependencyMap = Map<FileType, FileType[]>;

export class InternalSource {
  _loading: Map<FileType, Promise<void>> = new Map();
  _dependencyMap: DependencyMap = new Map();
  _snippets: Snippet[] = [];

  constructor(private _finder: Finder, private _loader: Loader) {}

  /** Resolves once the filetype and everything it extends are loaded. */
  async entry(filetype: FileType, visited: Set<FileType> = new Set()) {
    if (visited.has(filetype)) return;
    visited.add(filetype);

    await this._loadOnce(filetype);
    const dependencies = this._dependencyMap.get(filetype) ?? [];
    await Promise.all(
      dependencies.map((dependency) => this.entry(dependency, visited)),
    );
  }

  _loadOnce(filetype: FileType): Promise<void> {
    let loading = this._loading.get(filetype);
    if (!loading) {
      loading = this._load(filetype);
      this._loading.set(filetype, loading);
    }
    return loading;
  }

  async _load(filetype: FileType) {
    const paths = await this._finder(filetype);
    const results = await Promise.allSettled(
      paths.map((path) => this._loader(filetype, path)),
    );

    const dependencies = new Set<FileType>();
    results.forEach((result, index) => {
      if (result.status === "rejected") {
        // A broken file should not prevent the others from being used
        console.error(`Failed to load ${paths[index]}:`, result.reason);
        return;
      }
      this._register(...result.value.snippets);
      result.value.dependencies.forEach((dep) => dependencies.add(dep));
    });
    this._registerDependency(filetype, [...dependencies]);
  }

  _register(...snippets: Snippet[]) {
    this._snippets.push(...snippets);
  }

  _registerDependency(filetype: FileType, dependencies: FileType[]) {
    this._dependencyMap.set(filetype, dependencies);
  }

  snippetsFor(filetype: FileType): Snippet[] {
    // A Set also iterates over the elements added during the iteration
    const filetypes = new Set([filetype]);
    for (const ft of filetypes) {
      this._dependencyMap.get(ft)?.forEach((dep) => filetypes.add(dep));
    }

    return [...filetypes].flatMap((ft) =>
      this._snippets.filter((snippet) => snippet.filetype === ft)
    );
  }
}
