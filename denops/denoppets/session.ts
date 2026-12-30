import type { Denops } from "./deps.ts";
import { Expansion } from "./domain/expansion.ts";
import type { Snippet } from "./domain/model.ts";
import { resolve } from "./domain/node.ts";
import {
  dedent,
  indentBody,
  type IndentOptions,
  toPosition,
} from "./domain/text.ts";
import { parseBody } from "./driver/snipmate/body.ts";

/** Result of denoppets#_context() */
export type Context = IndentOptions & {
  bufnr: number;
  lnum: number;
  lineCount: number;
  /** Text before the cursor in the current line */
  before: string;
  /** Text after the cursor in the current line */
  after: string;
  /** Text cut by denoppets#cut_selection() and the indent of its first line */
  selection: { lines: string[]; indent: string } | null;
};

type Frame = {
  expansion: Expansion;
  bufnr: number;
  firstLine: number;
  /** Number of lines below the snippet, which locates its last line */
  linesBelow: number;
};

export type Direction = 1 | -1;

/** Reflects expansions to the buffer. */
export class Session {
  /** Snippets can be expanded in a tabstop of another one, innermost last. */
  #frames: Frame[] = [];

  constructor(private denops: Denops) {}

  context(): Promise<Context> {
    return this.denops.call("denoppets#_context") as Promise<Context>;
  }

  /** Replaces the trigger before the cursor with the snippet. */
  async expand(snippet: Snippet, context: Context): Promise<void> {
    const body = indentBody(snippet.value, context.before, context);
    const prefix = context.before.slice(0, -snippet.trigger.length);
    const { selection } = context;
    const nodes = await resolve(
      parseBody(body),
      (expr) => this.#evaluate(expr),
      {
        prefix,
        selection: selection
          ? dedent(selection.lines, selection.indent)
          : undefined,
      },
    );
    if (selection) await this.denops.call("denoppets#_clear_selection");
    const frame: Frame = {
      expansion: new Expansion(nodes, prefix, context.after),
      bufnr: context.bufnr,
      firstLine: context.lnum,
      linesBelow: context.lineCount - context.lnum,
    };
    this.#frames.push(frame);
    await this.#apply(frame, context.before + context.after);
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
    frame.expansion.moveTo(target.id);
    await this.#apply(frame, target.actual);
    return true;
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

  /** Writes the expansion over `actual` and moves to the current tabstop. */
  async #apply(frame: Frame, actual: string): Promise<void> {
    const { expansion, firstLine } = frame;
    const { text, range } = expansion;

    if (text !== actual) {
      await this.denops.call(
        "denoppets#_replace",
        firstLine,
        firstLine + actual.split("\n").length - 1,
        text.split("\n"),
      );
    }

    await this.denops.call(
      "denoppets#_move",
      toPosition(text, range.start, firstLine),
      toPosition(text, range.end, firstLine),
    );

    // The snippet is finished at $0
    if (expansion.current === 0) this.#frames.pop();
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
