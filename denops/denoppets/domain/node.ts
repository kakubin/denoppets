/** Converts text, such as `${1/pattern/replacement/}` */
export type Transform = (text: string) => string;

/** Mirror of a tabstop whose text is converted */
type TransformedMirror = { type: "mirror"; id: number; transform: Transform };

/** Python code, whose value may change after each input */
export type PythonBlock = { type: "python"; code: string };

/** Syntax tree of a snippet body. */
export type Node =
  | { type: "text"; value: string }
  /** `$1`, `${1}` or `${1:default}` */
  | { type: "tabstop"; id: number; children: Node[] }
  /** `${VISUAL}` or `${VISUAL:default}` */
  | { type: "visual"; children: Node[]; transform?: Transform }
  | TransformedMirror
  /** An expression evaluated by Vim, written in backticks */
  | { type: "eval"; expr: string }
  | PythonBlock;

/** Syntax tree without anything left to evaluate but Python. */
export type ResolvedNode =
  | { type: "text"; value: string }
  | { type: "tabstop"; id: number; children: ResolvedNode[] }
  | TransformedMirror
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
  const text = (value: string): ResolvedNode => {
    const lineBreak = value.lastIndexOf("\n");
    line = lineBreak === -1 ? line + value : value.slice(lineBreak + 1);
    return { type: "text", value };
  };

  const walk = async (nodes: Node[]): Promise<ResolvedNode[]> => {
    const resolved: ResolvedNode[] = [];
    for (const node of nodes) {
      switch (node.type) {
        case "text":
          resolved.push(text(node.value));
          break;
        case "eval":
          resolved.push(text(await evaluate(node.expr)));
          break;
        case "visual":
          if (selection === undefined) {
            resolved.push(...await walk(node.children));
          } else {
            const indent = line.match(/^\s*/)![0];
            const indented = selection.replace(/\n(?=[^\n])/g, `\n${indent}`);
            resolved.push(text(node.transform?.(indented) ?? indented));
          }
          break;
        case "mirror":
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
