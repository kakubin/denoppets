import type { Node } from "../../domain/node.ts";

/** Parses the body of a snipMate snippet. */
export const parseBody = (body: string): Node[] => {
  const [nodes] = parseNodes(body, 0, false);
  return nodes;
};

const parseNodes = (
  src: string,
  start: number,
  nested: boolean,
): [nodes: Node[], end: number, closed: boolean] => {
  const nodes: Node[] = [];
  let text = "";
  let pos = start;

  const push = (node: Node) => {
    if (text) nodes.push({ type: "text", value: text });
    text = "";
    nodes.push(node);
  };
  const finish = (
    end: number,
    closed: boolean,
  ): [Node[], number, boolean] => {
    if (text) nodes.push({ type: "text", value: text });
    return [nodes, end, closed];
  };

  while (pos < src.length) {
    const char = src[pos];

    if (char === "\\" && isEscapable(src[pos + 1])) {
      text += src[pos + 1];
      pos += 2;
      continue;
    }

    if (nested && char === "}") return finish(pos + 1, true);

    if (char === "`") {
      const close = src.indexOf("`", pos + 1);
      if (close !== -1) {
        push({ type: "eval", expr: src.slice(pos + 1, close) });
        pos = close + 1;
        continue;
      }
    }

    if (char === "$") {
      const parsed = parseDollar(src, pos);
      if (parsed) {
        push(parsed[0]);
        pos = parsed[1];
        continue;
      }
    }

    text += char;
    pos++;
  }

  return finish(pos, false);
};

const isEscapable = (char: string | undefined) =>
  char !== undefined && "$`\\}".includes(char);

const parseDollar = (
  src: string,
  pos: number,
): [node: Node, end: number] | undefined => {
  const pattern = /\$(?:(\d+)|\{(\d+|VISUAL)([:}]))/y;
  pattern.lastIndex = pos;
  const matched = pattern.exec(src);
  if (!matched) return;

  const [, bare, braced, delimiter] = matched;
  const create = (name: string, children: Node[]): Node =>
    name === "VISUAL"
      ? { type: "visual", children }
      : { type: "tabstop", id: Number(name), children };

  if (bare !== undefined || delimiter === "}") {
    return [create(bare ?? braced, []), pattern.lastIndex];
  }

  const [children, end, closed] = parseNodes(src, pattern.lastIndex, true);
  // Without a closing brace, it is just text
  return closed ? [create(braced, children), end] : undefined;
};
