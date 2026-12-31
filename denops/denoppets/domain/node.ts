/** Python code, whose value may change after each input */
export type PythonBlock = { type: "python"; code: string };

/** `/pattern/replacement/options` */
export type Transformation = [string, string, string];

/** Leaves a transformation to Python. `text` is an expression of Python. */
export const transform = (
  text: string,
  transformation: Transformation,
): PythonBlock => {
  // Strings in JSON are also valid in Python
  const args = transformation.map((arg) => JSON.stringify(arg)).join(", ");
  return { type: "python", code: `snip.rv = _transform(${text}, ${args})` };
};

type Convert = (text: string) => string;

/** Syntax tree of a snippet body. */
export type Node =
  | { type: "text"; value: string }
  /** `$1`, `${1}` or `${1:default}` */
  | { type: "tabstop"; id: number; children: Node[]; choices?: string[] }
  /** `${VISUAL}` or `${VISUAL:default}` */
  | { type: "visual"; children: Node[]; transformation?: Transformation }
  /** An expression evaluated by Vim. `children` are used if it is empty. */
  | { type: "eval"; expr: string; children?: Node[] }
  /** Text of `children` converted without Python */
  | { type: "converted"; children: Node[]; convert: Convert }
  | PythonBlock;

/** Syntax tree without anything left to evaluate but Python. */
export type ResolvedNode =
  | { type: "text"; value: string }
  | {
    type: "tabstop";
    id: number;
    children: ResolvedNode[];
    /** Values that can be chosen by typing their number, counted from 1 */
    choices?: string[];
  }
  | { type: "converted"; children: ResolvedNode[]; convert: Convert }
  | PythonBlock;

/**
 * Evaluates expressions and fills in `${VISUAL}`.
 *
 * `selection` is the text for `${VISUAL}`, and `prefix` is the text before the
 * snippet in its first line.
 */
export const resolve = async (
  nodes: Node[],
  evaluate: (expr: string) => Promise<string>,
  { selection, prefix = "" }: { selection?: string; prefix?: string } = {},
): Promise<ResolvedNode[]> => {
  /** Current line so far, which tells the indent for the selection */
  let line = prefix;
  const text = (value: string) => {
    const lineBreak = value.lastIndexOf("\n");
    line = lineBreak === -1 ? line + value : value.slice(lineBreak + 1);
    return { type: "text" as const, value };
  };

  const walk = async (nodes: Node[]): Promise<ResolvedNode[]> => {
    const resolved: ResolvedNode[] = [];
    for (const node of nodes) {
      switch (node.type) {
        case "text":
          resolved.push(text(node.value));
          break;
        case "eval": {
          const value = await evaluate(node.expr);
          resolved.push(
            ...value === "" ? await walk(node.children ?? []) : [text(value)],
          );
          break;
        }
        case "visual": {
          const indent = line.match(/^\s*/)![0];
          const contents = selection === undefined
            ? await walk(node.children)
            : [text(selection.replace(/\n(?=[^\n])/g, `\n${indent}`))];
          const { transformation } = node;
          resolved.push(
            ...contents.map((content) =>
              transformation && content.type === "text"
                ? transform(JSON.stringify(content.value), transformation)
                : content
            ),
          );
          break;
        }
        case "converted": {
          const before = line;
          const children = await walk(node.children);
          const values = children.flatMap((child) =>
            child.type === "text" ? child.value : []
          );
          if (values.length < children.length) {
            resolved.push({ ...node, children });
          } else {
            line = before;
            resolved.push(text(node.convert(values.join(""))));
          }
          break;
        }
        case "python":
          resolved.push(node);
          break;
        case "tabstop":
          resolved.push({ ...node, children: await walk(node.children) });
          break;
      }
    }
    return resolved;
  };

  return await walk(nodes);
};
