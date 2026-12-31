import { Source } from "./domain/source.ts";
import { dirGlob } from "./driver/denoFileFinder.ts";
import { readFile } from "./driver/denoFileReader.ts";
import {
  snipmateSourceFactory,
  ultisnipsSourceFactory,
  vscodeSourceFactory,
} from "./factory/sourceFactory.ts";

export class Denoppets {
  private _source: Source;

  constructor(rtp: string[], options: { python: boolean }) {
    this._source = new Source(
      snipmateSourceFactory(rtp, dirGlob, readFile),
      ultisnipsSourceFactory(rtp, dirGlob, readFile, options),
      vscodeSourceFactory(rtp, dirGlob, readFile),
    );
  }

  async entry(filetype: string) {
    await this._source.entry(filetype);
  }

  currentSnippets(filetype: string) {
    return this._source.snippetsFor(filetype);
  }
}
