/** Syntax tree of a snippet body. */
export type Node =
  | { type: "text"; value: string }
  /** `$1`, `${1}` or `${1:default}` */
  | { type: "tabstop"; id: number; children: Node[] }
  /** `${VISUAL}` or `${VISUAL:default}` */
  | { type: "visual"; children: Node[] }
  /** An expression evaluated by Vim, written in backticks */
  | { type: "eval"; expr: string };
