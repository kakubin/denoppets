import { type Node, transform } from "../domain/node.ts";
import {
  createConverter,
  vscodeTransformationSyntax,
} from "./vscode/transformation.ts";
import { variableConverter } from "./vscode/variables.ts";

/** Vim expressions (`!v`) and Python code (`!p`) */
export const ultisnipsCode = /`!([vp])(?=\s)[ \t]?((?:\\`|[^`])*)`/;

const untilSlash = String.raw`((?:\\\/|[^\\/]|\\(?!\/))*)\/`;

/**
 * Matches `${1/pattern/replacement/options}`, and the same for `VISUAL` with an
 * optional default. Captures the id, default, pattern, replacement and options.
 */
export const transformationSyntax = new RegExp(
  String.raw`\$\{(?:(\d+)|VISUAL(?::((?:\\[^]|[^\\/}])*))?)\/` +
    untilSlash + untilSlash + String.raw`([^}]*)\}`,
);

/** Matches `${1|a,b|}`. Captures the id and the choices. */
export const choicesSyntax = /\$\{(\d+)\|((?:\\[^]|[^\\|])*)\|\}/;

type Parsed = [node: Node | Node[], end: number];

type Dialect = {
  /** Characters that lose their meaning after a backslash */
  escapable: string;
  /** Whether `{` and `}` in a default can be used in pairs without escaping */
  balancesBraces: boolean;
  /** Captures the language, if any, and the code */
  code?: RegExp;
  transformation?: (src: string, pos: number) => Parsed | undefined;
  /** Matches escapes in choices. Without it, choices are not supported. */
  choiceEscape?: RegExp;
  /** Converts `$name`, `${name}` and `${name:default}` */
  variable?: (name: string, children: Node[]) => Node[];
};

const createParser = (dialect: Dialect) => (body: string): Node[] =>
  parseNodes(body, 0, false, dialect)[0];

/** Parses the body of a snipMate snippet. */
export const parseSnipmateBody = createParser({
  escapable: "$`\\}",
  balancesBraces: false,
  code: /`()([^`]*)`/,
});

/** Parses the body of an UltiSnips snippet. */
export const parseUltisnipsBody = createParser({
  escapable: "$`\\{}",
  balancesBraces: true,
  code: ultisnipsCode,
  transformation: (src, pos) => parseTransformation(src, pos),
  choiceEscape: /\\([,|])/g,
});

/** Parses the body of a VSCode snippet. */
export const parseVscodeBody = (body: string): Node[] => {
  const variable = variableConverter(body);
  return createParser({
    escapable: "$\\}",
    balancesBraces: false,
    transformation: (src, pos) => {
      const matched = matchAt(vscodeTransformationSyntax, src, pos);
      if (!matched) return;

      const [all, name, pattern, format, options] = matched;
      const convert = createConverter(pattern, format, options);
      if (!convert) return;

      const end = pos + all.length;
      if (/^\d/.test(name)) {
        const mirror: Node = {
          type: "tabstop",
          id: Number(name),
          children: [],
        };
        return [{ type: "converted", children: [mirror], convert }, end];
      }
      const children = variable(name, []);
      // VSCode ignores transformations of unknown variables
      return children[0].type === "tabstop"
        ? [children, end]
        : [{ type: "converted", children, convert }, end];
    },
    choiceEscape: /\\([,|\\])/g,
    variable,
  })(body);
};

const parseNodes = (
  src: string,
  start: number,
  nested: boolean,
  dialect: Dialect,
): [nodes: Node[], end: number, closed: boolean] => {
  const nodes: Node[] = [];
  let text = "";
  let pos = start;
  let openBraces = 0;

  const push = (...added: Node[]) => {
    if (text) nodes.push({ type: "text", value: text });
    text = "";
    nodes.push(...added);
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

    if (char === "\\" && isEscapable(src[pos + 1], dialect)) {
      text += src[pos + 1];
      pos += 2;
      continue;
    }

    if (nested && char === "}") {
      if (!openBraces) return finish(pos + 1, true);
      openBraces--;
    } else if (dialect.balancesBraces && char === "{") {
      openBraces++;
    }

    if (char === "`" && dialect.code) {
      const matched = matchAt(dialect.code, src, pos);
      if (matched) {
        const [all, language, escaped] = matched;
        const code = escaped.replaceAll("\\`", "`");
        push(
          language === "p"
            ? { type: "python", code }
            : { type: "eval", expr: code },
        );
        pos += all.length;
        continue;
      }
    }

    if (char === "$") {
      const parsed = parseDollar(src, pos, dialect);
      if (parsed) {
        push(...[parsed[0]].flat());
        pos = parsed[1];
        continue;
      }
    }

    text += char;
    pos++;
  }

  return finish(pos, false);
};

const matchAt = (pattern: RegExp, src: string, pos: number) => {
  const sticky = new RegExp(pattern, "y");
  sticky.lastIndex = pos;
  return sticky.exec(src);
};

const isEscapable = (char: string | undefined, { escapable }: Dialect) =>
  char !== undefined && escapable.includes(char);

const parseDollar = (
  src: string,
  pos: number,
  dialect: Dialect,
): Parsed | undefined => {
  const { variable, transformation } = dialect;
  const pattern = variable
    ? /\$(?:(\d+|[A-Za-z_]\w*)|\{(\d+|[A-Za-z_]\w*)([:}]))/y
    : /\$(?:(\d+)|\{(\d+|VISUAL)([:}]))/y;
  pattern.lastIndex = pos;
  const matched = pattern.exec(src);
  if (!matched) {
    return transformation?.(src, pos) ||
      (dialect.choiceEscape &&
        parseChoices(src, pos, dialect.choiceEscape)) ||
      undefined;
  }

  const [, bare, braced, delimiter] = matched;
  const create = (name: string, children: Node[]): Node | Node[] => {
    if (/^\d/.test(name)) {
      return { type: "tabstop", id: Number(name), children };
    }
    return variable ? variable(name, children) : { type: "visual", children };
  };

  if (bare !== undefined || delimiter === "}") {
    return [create(bare ?? braced, []), pattern.lastIndex];
  }

  if (transformation && braced === "VISUAL") {
    const parsed = transformation(src, pos);
    if (parsed) return parsed;
  }

  const [children, end, closed] = parseNodes(
    src,
    pattern.lastIndex,
    true,
    dialect,
  );
  // Without a closing brace, it is just text
  return closed ? [create(braced, children), end] : undefined;
};

/** The default shows the number of each choice, as in `1.a|2.b`. */
const parseChoices = (
  src: string,
  pos: number,
  escape: RegExp,
): [node: Node, end: number] | undefined => {
  const matched = matchAt(choicesSyntax, src, pos);
  if (!matched) return;

  const [all, id, list] = matched;
  const choices = [...list.matchAll(/(?:\\[^]|[^\\,])+/g)]
    .map(([choice]) => choice.replace(escape, "$1"));
  const value = choices.map((choice, i) => `${i + 1}.${choice}`).join("|");
  return [{
    type: "tabstop",
    id: Number(id),
    children: [{ type: "text", value }],
    choices,
  }, pos + all.length];
};

const parseTransformation = (
  src: string,
  pos: number,
): [node: Node, end: number] | undefined => {
  const matched = matchAt(transformationSyntax, src, pos);
  if (!matched) return;

  const [all, id, alternative = "", pattern, replacement, options] = matched;
  const end = pos + all.length;
  if (id !== undefined) {
    return [transform(`t[${id}]`, [pattern, replacement, options]), end];
  }
  const value = alternative.replace(/\\([^])/g, "$1");
  return [{
    type: "visual",
    children: [{ type: "text", value }],
    transformation: [pattern, replacement, options],
  }, end];
};
