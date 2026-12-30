/** Syntax tree of a snippet body. */
export type Node =
  | { type: "text"; value: string }
  /** `$1`, `${1}` or `${1:default}` */
  | { type: "tabstop"; id: number; children: Node[] }
  /** `${VISUAL}` or `${VISUAL:default}` */
  | { type: "visual"; children: Node[] }
  /** An expression evaluated by Vim, written in backticks */
  | { type: "eval"; expr: string };

/** Syntax tree without anything left to evaluate. */
export type ResolvedNode =
  | { type: "text"; value: string }
  | { type: "tabstop"; id: number; children: ResolvedNode[] };

export const resolve = async (
  nodes: Node[],
  evaluate: (expr: string) => Promise<string>,
): Promise<ResolvedNode[]> => {
  const resolved: ResolvedNode[] = [];
  for (const node of nodes) {
    switch (node.type) {
      case "text":
        resolved.push(node);
        break;
      case "eval":
        resolved.push({ type: "text", value: await evaluate(node.expr) });
        break;
      case "visual":
        // Selected text is not supported yet, so always use the default
        resolved.push(...await resolve(node.children, evaluate));
        break;
      case "tabstop":
        resolved.push({
          ...node,
          children: await resolve(node.children, evaluate),
        });
        break;
    }
  }
  return resolved;
};
