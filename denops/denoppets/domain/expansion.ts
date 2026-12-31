import type { PythonBlock, ResolvedNode } from "./node.ts";

type Tabstop = Extract<ResolvedNode, { type: "tabstop" }>;

/** Offsets in the text of an expansion. `end` is exclusive. */
export type Range = { start: number; end: number };

/** `$0` always comes last. */
const order = (id: number) => id === 0 ? Infinity : id;

/**
 * State of an expanded snippet.
 *
 * It assumes that only the current tabstop is edited, and finds the input by
 * comparing the text around the tabstop. This needs no editor features such as
 * extmarks or text properties.
 */
export class Expansion {
  #nodes: ResolvedNode[];
  #definitions = new Map<number, Tabstop>();
  #inputs = new Map<number, string>();
  /** Tabstops where nothing has been chosen yet */
  #choices = new Map<number, string[]>();
  #current: number;
  #text: string;
  #range: Range;
  #values = new Map<PythonBlock, string>();
  #hasMirrors = false;
  #stale = false;

  /** `prefix` and `suffix` are the text around the snippet in its lines. */
  constructor(nodes: ResolvedNode[], prefix = "", suffix = "") {
    this.#collectDefinitions(nodes);
    if (!this.#definitions.has(0)) {
      const last: Tabstop = { type: "tabstop", id: 0, children: [] };
      nodes = [...nodes, last];
      this.#definitions.set(0, last);
    }
    this.#nodes = [
      { type: "text", value: prefix },
      ...nodes,
      { type: "text", value: suffix },
    ];

    const { text, stops } = this.#render();
    this.#current = sortedIds(stops)[0];
    this.#text = text;
    this.#range = stops.get(this.#current)!;
  }

  /** Text that the buffer is expected to contain. */
  get text(): string {
    return this.#text;
  }

  get current(): number {
    return this.#current;
  }

  /** Whether some text depends on the input, including that of choices. */
  get hasMirrors(): boolean {
    return this.#hasMirrors;
  }

  /** Whether `text` has mirrors that do not reflect the input yet. */
  get isStale(): boolean {
    return this.#stale;
  }

  /** Range of the current tabstop in `text`. */
  get range(): Range {
    return this.#range;
  }

  /**
   * Takes in the text in the buffer.
   * Returns false if anything but the current tabstop has been edited, except
   * for the removal of trailing whitespace, which is often done on save.
   */
  sync(actual: string): boolean {
    if (actual === this.#text) return true;

    const before = trimmable(this.#text.slice(0, this.#range.start));
    const value = trimmable(
      this.#text.slice(this.#range.start, this.#range.end),
    );
    const after = trimmable(this.#text.slice(this.#range.end));
    const matched = new RegExp(`^(${before})([^]*?)${after}$`).exec(actual);
    if (!matched) return false;

    const [, { length: start }, input] = matched;
    // An untouched default keeps its nested tabstops
    if (
      this.#inputs.has(this.#current) || !new RegExp(`^${value}$`).test(input)
    ) {
      this.#inputs.set(this.#current, this.#choose(input));
      this.#stale = this.#hasMirrors;
    }
    // Mirrors are not updated until the next move or refresh, because `text`
    // has to match the buffer
    this.#text = actual;
    this.#range = { start, end: start + input.length };
    return true;
  }

  /** Turns the number of a choice into its value. */
  #choose(input: string): string {
    const choices = this.#choices.get(this.#current);
    if (!choices) return input;

    const [, number, space] = input.match(/^(\d*)( ?)$/) ?? [];
    const candidates = number === undefined
      ? []
      : choices.flatMap((_, i) => `${i + 1}`.startsWith(number) ? i + 1 : []);
    // 1 may be the beginning of 10, unless a space follows
    if ((candidates.length > 1 || number === "") && !space) return input;

    this.#choices.delete(this.#current);
    return candidates.length ? choices[Number(number) - 1] ?? input : input;
  }

  /** Code blocks in the snippet and the text of tabstops they refer to. */
  get python(): {
    blocks: { code: string; value: string }[];
    tabstops: Record<number, string>;
  } {
    const { text, stops, blocks } = this.#render();
    return {
      blocks: blocks.map((block) => ({
        code: block.code,
        value: this.#values.get(block) ?? "",
      })),
      tabstops: Object.fromEntries(
        [...stops].map(([id, { start, end }]) => [id, text.slice(start, end)]),
      ),
    };
  }

  /**
   * Sets the text of the blocks in `python`. Returns false if nothing changed.
   */
  setPythonValues(values: string[]): boolean {
    const changed = this.#render().blocks.filter((block, index) => {
      const old = this.#values.get(block) ?? "";
      this.#values.set(block, values[index]);
      return old !== values[index];
    });
    if (changed.length) this.#stale = true;
    return changed.length > 0;
  }

  /** Finds the tabstop to visit next (1) or the one before (-1). */
  neighbor(direction: 1 | -1): number | undefined {
    const ids = sortedIds(this.#render().stops);
    const current = order(this.#current);
    return direction === 1
      ? ids.find((id) => order(id) > current)
      : ids.findLast((id) => order(id) < current);
  }

  /** Returns the text and range after moving to a tabstop. */
  preview(id = this.#current): { text: string; range: Range } {
    const { text, stops } = this.#render();
    const range = stops.get(id);
    if (!range) throw new Error(`No such tabstop: ${id}`);
    return { text, range };
  }

  /** Moves to a tabstop and updates `text`, which reflects inputs to mirrors. */
  moveTo(id: number) {
    const { text, range } = this.preview(id);
    this.#current = id;
    this.#text = text;
    this.#range = range;
    this.#stale = false;
  }

  /** Updates `text` to reflect the input to mirrors. */
  refresh() {
    this.moveTo(this.#current);
  }

  /** The first tabstop with a default is the definition; others mirror it. */
  #collectDefinitions(nodes: ResolvedNode[]) {
    for (const node of nodes) {
      // A tabstop in a converted text is only a mirror
      if (node.type === "python" || node.type === "converted") {
        this.#hasMirrors = true;
      }
      if (node.type !== "tabstop") continue;
      const known = this.#definitions.get(node.id);
      if (known) this.#hasMirrors = true;
      if (!known || (!known.children.length && node.children.length)) {
        this.#definitions.set(node.id, node);
        if (node.choices) {
          this.#choices.set(node.id, node.choices);
          this.#hasMirrors = true;
        }
      }
      this.#collectDefinitions(node.children);
    }
  }

  #render(): {
    text: string;
    stops: Map<number, Range>;
    blocks: PythonBlock[];
  } {
    const stops = new Map<number, Range>();
    const blocks: PythonBlock[] = [];
    let text = "";

    const walk = (
      nodes: ResolvedNode[],
      parents: number[],
      mirror: boolean,
    ) => {
      for (const node of nodes) {
        if (node.type === "text") {
          text += node.value;
          continue;
        }
        if (node.type === "python") {
          text += this.#values.get(node) ?? "";
          if (!mirror) blocks.push(node);
          continue;
        }
        if (node.type === "converted") {
          const start = text.length;
          walk(node.children, parents, true);
          text = text.slice(0, start) + node.convert(text.slice(start));
          continue;
        }
        // Self reference such as ${1:$1}
        if (parents.includes(node.id)) continue;

        const definition = this.#definitions.get(node.id)!;
        const isMirror = mirror || definition !== node;
        const input = this.#inputs.get(node.id);
        const start = text.length;
        if (input !== undefined) {
          text += input;
        } else {
          walk(definition.children, [...parents, node.id], isMirror);
        }
        if (!isMirror) stops.set(node.id, { start, end: text.length });
      }
    };
    walk(this.#nodes, [], false);

    return { text, stops, blocks };
  }
}

const sortedIds = (stops: Map<number, Range>): number[] =>
  [...stops.keys()].sort((a, b) => order(a) < order(b) ? -1 : 1);

/** Pattern that matches the text with or without its trailing whitespace. */
const trimmable = (text: string): string =>
  text
    .replace(/[\\^$.*+?()[\]{}|\/]/g, "\\$&")
    .replace(/[ \t]+(?=\n|$)/g, "(?:$&)?");
