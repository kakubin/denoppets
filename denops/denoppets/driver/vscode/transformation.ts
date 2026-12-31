const pattern = String.raw`((?:\\\/|[^\\/]|\\(?!\/))*)`;
/** `${1:/upcase}`, `${1:+if}`, `${1:?if:else}`, `${1:-else}` or `${1:else}` */
const conditional = String.raw`\$\{\d+:(?:\\[^]|[^\\}])*\}`;
// Slashes in the above do not end the format
const format = String
  .raw`((?:\\[\\/]|\\(?![\\/])|${conditional}|(?!${conditional})[^\\/])*)`;

/**
 * Matches `${1/pattern/format/options}`, and the same for variables. Captures
 * the id or name, pattern, format and options.
 */
export const vscodeTransformationSyntax = new RegExp(
  String.raw`\$\{(\d+|[A-Za-z_]\w*)\/${pattern}\/${format}\/([^}]*)\}`,
);

const formatSyntax = new RegExp(
  String.raw`\\([\\/])|\$(\d+)|\$\{(\d+)\}|(${conditional})`,
  "g",
);

type Groups = (string | undefined)[];

/** Returns undefined if the regular expression is invalid. */
export const createConverter = (
  pattern: string,
  format: string,
  options: string,
): ((text: string) => string) | undefined => {
  let regexp: RegExp;
  try {
    regexp = new RegExp(pattern, options);
  } catch {
    return;
  }

  let hasElse = false;
  const parts: ((groups: Groups) => string)[] = [];
  let end = 0;
  for (const matched of format.matchAll(formatSyntax)) {
    const [all, escaped, bare, braced, conditional] = matched;
    const literal = format.slice(end, matched.index) + (escaped ?? "");
    end = matched.index + all.length;
    parts.push(() => literal);
    if (conditional) {
      const [, index, body] = conditional.match(/^\$\{(\d+):([^]*)\}$/)!;
      const { convert, otherwise } = parseConditional(body);
      if (otherwise) hasElse = true;
      parts.push((groups) => {
        const value = groups[Number(index)];
        return value ? convert(value) : otherwise;
      });
    } else if (escaped === undefined) {
      parts.push((groups) => groups[Number(bare ?? braced)] ?? "");
    }
  }
  const rest = format.slice(end);
  const render = (groups: Groups) =>
    parts.map((part) => part(groups)).join("") + rest;

  return (text) => {
    let isMatched = false;
    const converted = text.replace(regexp, (...args) => {
      isMatched = true;
      // The offset follows the groups
      return render(args.slice(0, args.findIndex(Number.isInteger)));
    });
    return !isMatched && hasElse ? render([]) : converted;
  };
};

/** Parses what follows the colon, as in `${1:/upcase}`. */
const parseConditional = (
  body: string,
): { convert: (value: string) => string; otherwise: string } => {
  const unescape = (text: string) => text.replace(/\\([$}\\])/g, "$1");
  const keep = (value: string) => value;

  switch (body[0]) {
    case "/": {
      const name = body.slice(1);
      const convert = Object.hasOwn(shorthands, name) ? shorthands[name] : keep;
      return { convert, otherwise: "" };
    }
    case "+":
      return { convert: () => unescape(body.slice(1)), otherwise: "" };
    case "?": {
      const [, then, otherwise = ""] = body.match(/^\?([^:]*):?([^]*)$/)!;
      return { convert: () => unescape(then), otherwise: unescape(otherwise) };
    }
    default:
      return { convert: keep, otherwise: unescape(body.replace(/^-/, "")) };
  }
};

const capitalize = (text: string) =>
  text[0].toLocaleUpperCase() + text.slice(1);

const joinWords = (
  text: string,
  convert: (word: string, index: number) => string,
) => text.match(/[\p{L}0-9]+/gu)?.map(convert).join("") ?? text;

/** Words in "fooBar", "XMLHttp" and "foo_bar" */
const caseWords =
  /\p{Lu}{2,}(?=\p{Lu}\p{Ll}+[0-9]*|[\s_-]|$)|\p{Lu}?\p{Ll}+[0-9]*|\p{Lu}(?=\p{Lu}\p{Ll})|\p{Lu}(?=[\s_-]|$)|[0-9]+/gu;

/** They follow VSCode. The text is not empty. */
const shorthands: Record<string, (text: string) => string> = {
  upcase: (text) => text.toLocaleUpperCase(),
  downcase: (text) => text.toLocaleLowerCase(),
  capitalize,
  pascalcase: (text) => joinWords(text, capitalize),
  camelcase: (text) =>
    joinWords(
      text,
      (word, index) =>
        index ? capitalize(word) : word[0].toLowerCase() + word.slice(1),
    ),
  kebabcase: (text) =>
    (text.match(caseWords) ?? text.split(/[\s_-]+/).filter((word) => word))
      .map((word) => word.toLowerCase()).join("-"),
  snakecase: (text) =>
    text.replace(/(\p{Ll})(\p{Lu})/gu, "$1_$2").replace(/[\s-]+/g, "_")
      .toLowerCase(),
};
