import type { Transform } from "../../domain/node.ts";
import { compile } from "./pythonRegex.ts";

const untilSlash = String.raw`((?:\\\/|[^\\/]|\\(?!\/))*)\/`;

/**
 * Matches `${1/pattern/replacement/options}`, and the same for `VISUAL` with an
 * optional default. Captures the name, default, pattern, replacement and
 * options.
 */
export const transformationSyntax = new RegExp(
  String.raw`\$\{(?:(\d+)|VISUAL(?::((?:\\[^]|[^\\/}])*))?)\/` +
    untilSlash + untilSlash + String.raw`([^}]*)\}`,
);

/** Returns undefined if the transformation is not supported. */
export const createTransform = (
  pattern: string,
  replacement: string,
  options: string,
): Transform | undefined => {
  // The option "a" needs a table to convert characters to ASCII
  if (/[^gim]/.test(options)) return;
  const regex = compile(pattern, [...new Set(options)].join(""));
  if (!regex) return;

  return (text) =>
    text.replace(regex, (...args) => {
      // The groups are followed by the offset, which is a number
      const end = args.findIndex((arg) => typeof arg === "number");
      return replace(replacement, args.slice(0, end));
    });
};

/** Stands for a backslash that must not be taken as an escape */
const BACKSLASH = "\0";

const whitespaces: Record<string, string> = {
  n: "\n",
  t: "\t",
  r: "\r",
  a: "\x07",
  b: "\b",
};

type Groups = (string | undefined)[];

/** Follows the order of UltiSnips, which affects the result. */
const replace = (replacement: string, groups: Groups): string => {
  const text = replacement
    .replace(
      /\$(\d+)/g,
      (_, id) => (groups[Number(id)] ?? "").replaceAll("\\", BACKSLASH),
    )
    .replaceAll("\\\\", BACKSLASH)
    .replace(/\\u(.)/gsu, (_, char) => char.toUpperCase())
    .replace(/\\l(.)/gsu, (_, char) => char.toLowerCase())
    .replace(/\\U(.*?)\\E/gs, (_, chars) => chars.toUpperCase())
    .replace(/\\L(.*?)\\E/gs, (_, chars) => chars.toLowerCase());
  return unescape(
    replaceConditionals(text, groups)
      .replace(/\\([ntrab])/g, (_, char) => whitespaces[char]),
  ).replaceAll(BACKSLASH, "\\");
};

const unescape = (text: string): string => text.replace(/\\([^])/g, "$1");

/** Replaces `(?1:yes:no)` depending on whether the group has text. */
const replaceConditionals = (text: string, groups: Groups): string => {
  let matched;
  while ((matched = /\(\?(\d+):/.exec(text))) {
    const start = matched.index + matched[0].length;
    const { branches, end } = splitBranches(text, start);
    const branch = branches[groups[Number(matched[1])] ? 0 : 1] ?? "";
    text = text.slice(0, matched.index) +
      unescape(replaceConditionals(branch, groups)) + text.slice(end);
  }
  return text;
};

const splitBranches = (
  text: string,
  start: number,
): { branches: string[]; end: number } => {
  const branches = [""];
  let depth = 0;
  let pos = start;
  for (; pos < text.length; pos++) {
    let char = text[pos];
    if (char === "\\") {
      char += text[++pos] ?? "";
    } else if (char === "(") {
      depth++;
    } else if (char === ")") {
      if (!depth) return { branches, end: pos + 1 };
      depth--;
    } else if (char === ":" && !depth) {
      branches.push("");
      continue;
    }
    branches[branches.length - 1] += char;
  }
  return { branches, end: pos };
};
