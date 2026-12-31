import type { Denops } from "./deps.ts";
import { Expansion } from "./domain/expansion.ts";
import type { Snippet, SnippetType } from "./domain/model.ts";
import { type Node, resolve } from "./domain/node.ts";
import {
  dedent,
  indentBody,
  type IndentOptions,
  toPosition,
} from "./domain/text.ts";
import type { PythonRequest, PythonResult, PythonRuntime } from "./python.ts";
import {
  parseSnipmateBody,
  parseUltisnipsBody,
  parseVscodeBody,
} from "./driver/body.ts";

/** Result of denoppets#_context() */
export type Context = IndentOptions & {
  tabstop: number;
  bufnr: number;
  lnum: number;
  lineCount: number;
  /** Text before the cursor in the current line */
  before: string;
  /** Text after the cursor in the current line */
  after: string;
  /** Completion may be active even if its menu is not visible */
  completing: boolean;
  /** Text cut by denoppets#cut_selection() and the indent of its first line */
  selection: { mode: string; lines: string[]; indent: string } | null;
};

type Frame = {
  expansion: Expansion;
  bufnr: number;
  firstLine: number;
  /** Number of lines below the snippet, which locates its last line */
  linesBelow: number;
  /** Fixed part of requests to run Python code */
  python: Omit<PythonRequest, "live" | "blocks" | "tabstops">;
};

export type Direction = 1 | -1;

const parsers: Record<SnippetType, (body: string) => Node[]> = {
  snipmate: parseSnipmateBody,
  UltiSnip: parseUltisnipsBody,
  vscode: parseVscodeBody,
};

/** Reflects expansions to the buffer. */
export class Session {
  /** Snippets can be expanded in a tabstop of another one, innermost last. */
  #frames: Frame[] = [];
  /** Buffer whose input is watched, or 0 */
  #watching = 0;
  #lastId = 0;

  constructor(private denops: Denops, private runtime?: PythonRuntime) {}

  context(): Promise<Context> {
    return this.denops.call("denoppets#_context") as Promise<Context>;
  }

  /** Replaces the trigger before the cursor with the snippet. */
  async expand(snippet: Snippet, context: Context): Promise<void> {
    const body = indentBody(snippet.value, context.before, context);
    const prefix = context.before.slice(0, -snippet.trigger.length);
    const { selection } = context;
    const selected = selection
      ? dedent(selection.lines, selection.indent)
      : undefined;
    const nodes = await resolve(
      parsers[snippet.snippetType](body),
      (expr) => this.#evaluate(expr),
      {
        prefix,
        selection: selected,
      },
    );
    if (selection) await this.denops.call("denoppets#_clear_selection");
    const frame: Frame = {
      expansion: new Expansion(nodes, prefix, context.after),
      bufnr: context.bufnr,
      firstLine: context.lnum,
      linesBelow: context.lineCount - context.lnum,
      python: {
        id: ++this.#lastId,
        globals: snippet.globals ?? [],
        visual: { mode: selection?.mode ?? "", text: selected ?? "" },
        indent: prefix.match(/^\s*/)![0],
        match: snippet.pattern === undefined
          ? null
          : { pattern: snippet.pattern, text: context.before },
        options: {
          expandtab: context.expandtab,
          shiftwidth: context.shiftwidth,
          tabstop: context.tabstop,
        },
      },
    };
    this.#frames.push(frame);
    await this.#runPython(frame);
    frame.expansion.refresh();
    await this.#apply(frame, context.before + context.after);
    await this.#watch();
  }

  async jumpable(direction: Direction): Promise<boolean> {
    return await this.#findTarget(direction) !== undefined;
  }

  /** Returns false if there is nowhere to jump. */
  async jump(direction: Direction): Promise<boolean> {
    const target = await this.#findTarget(direction);
    if (!target) return false;

    // Leaving a nested snippet finishes it
    this.#frames.length = target.depth;
    const frame = this.#frames[target.depth - 1];
    if (frame.expansion.isStale) await this.#runPython(frame);
    frame.expansion.moveTo(target.id);
    await this.#apply(frame, target.actual);
    await this.#watch();
    return true;
  }

  /**
   * Reflects the input to mirrors while typing.
   *
   * Only the innermost snippet is updated, because changes outside of it would
   * break its tracking. The others are updated on the next jump.
   */
  async updateMirrors(): Promise<void> {
    const frame = this.#frames.at(-1);
    if (!frame) return;

    const context = await this.context();
    const actual = await this.#sync(frame, context);
    const { expansion, firstLine } = frame;
    if (actual === undefined || !expansion.isStale) return;

    const cursor = actual.split("\n").slice(0, context.lnum - firstLine)
      .reduce((sum, line) => sum + line.length + 1, context.before.length);
    const { start, end } = expansion.range;
    if (cursor < start || cursor > end) return;

    await this.#runPython(frame);
    const updated = expansion.preview();
    const isShifted =
      actual.slice(0, start) !== updated.text.slice(0, updated.range.start);
    const isChosen = actual.slice(start, end) !==
      updated.text.slice(updated.range.start, updated.range.end);
    // Changing the text before the cursor would break the ongoing completion.
    // CompleteDone calls this again.
    if (context.completing && (isShifted || isChosen)) return;

    expansion.refresh();
    await this.#replace(frame, actual);
    if (isShifted || isChosen) {
      await this.denops.call(
        "cursor",
        toPosition(
          expansion.text,
          isChosen
            ? expansion.range.end
            : cursor - start + expansion.range.start,
          firstLine,
        ),
      );
    }
  }

  /** Watches the input only while it is needed. */
  async #watch(): Promise<void> {
    const frame = this.#frames.at(-1);
    const watching = frame?.expansion.hasMirrors ? frame.bufnr : 0;
    if (watching === this.#watching) return;
    this.#watching = watching;
    await this.denops.call("denoppets#_watch", watching);
  }

  /** Takes in the input and looks for a tabstop from the innermost snippet. */
  async #findTarget(
    direction: Direction,
  ): Promise<{ depth: number; id: number; actual: string } | undefined> {
    if (!this.#frames.length) return;
    const context = await this.context();

    for (let depth = this.#frames.length; depth > 0; depth--) {
      const frame = this.#frames[depth - 1];
      const actual = await this.#sync(frame, context);
      if (actual === undefined) {
        this.#frames.splice(depth - 1, 1);
        continue;
      }
      const id = frame.expansion.neighbor(direction);
      if (id !== undefined) return { depth, id, actual };
    }
  }

  /**
   * Returns the lines of the snippet, or undefined if it cannot be tracked
   * anymore.
   */
  async #sync(frame: Frame, context: Context): Promise<string | undefined> {
    const { expansion, firstLine, linesBelow } = frame;
    const lastLine = context.lineCount - linesBelow;
    if (
      context.bufnr !== frame.bufnr ||
      context.lnum < firstLine || context.lnum > lastLine
    ) return;

    const lines = await this.denops.call("getline", firstLine, lastLine);
    const actual = (lines as string[]).join("\n");
    return expansion.sync(actual) ? actual : undefined;
  }

  /** Runs Python code until the text settles, because blocks may depend on it. */
  async #runPython({ expansion, python }: Frame): Promise<void> {
    if (!this.runtime) return;
    const live = this.#frames.map((frame) => frame.python.id);
    const { indent } = python;

    for (let i = 0; i < 10; i++) {
      const { blocks, tabstops } = expansion.python;
      if (!blocks.length) return;
      const { values, error } = await this.#evaluatePython({
        ...python,
        live,
        tabstops,
        blocks: blocks.map(({ code, value }) => ({
          // The body has been indented as a whole
          code: indent ? code.replaceAll(`\n${indent}`, "\n") : code,
          value,
        })),
      });
      if (error) console.error(`Failed to run Python code: ${error}`);
      if (!expansion.setPythonValues(values) || error) return;
    }
  }

  /** The snippet is still useful even if Python does not work at all. */
  async #evaluatePython(request: PythonRequest): Promise<PythonResult> {
    try {
      return await this.runtime!.evaluate(request);
    } catch (error) {
      const [message] = String(error).split("\n");
      return {
        values: request.blocks.map(({ value }) => value),
        error: message,
      };
    }
  }

  /** Writes the expansion over `actual` and moves to the current tabstop. */
  async #apply(frame: Frame, actual: string): Promise<void> {
    const { expansion, firstLine } = frame;
    const { text, range } = expansion;

    await this.#replace(frame, actual);
    await this.denops.call(
      "denoppets#_move",
      toPosition(text, range.start, firstLine),
      toPosition(text, range.end, firstLine),
    );

    // The snippet is finished at $0
    if (expansion.current === 0) this.#frames.pop();
  }

  /** Writes the expansion over `actual`. */
  async #replace(
    { expansion: { text }, firstLine }: Frame,
    actual: string,
  ): Promise<void> {
    if (text === actual) return;
    await this.denops.call(
      "denoppets#_replace",
      firstLine,
      firstLine + actual.split("\n").length - 1,
      text.split("\n"),
    );
  }

  async #evaluate(expr: string): Promise<string> {
    try {
      const value = await this.denops.eval(expr);
      return typeof value === "string" ? value : JSON.stringify(value);
    } catch {
      // For example, g:snips_author may not be defined
      return "";
    }
  }
}
