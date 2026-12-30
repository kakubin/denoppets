/** `\w` and `\d` of Python also match characters other than ASCII. */
const WORD = "\\p{L}\\p{N}_";
const DIGIT = "\\p{Nd}";

const outsideClass: Record<string, string> = {
  w: `[${WORD}]`,
  W: `[^${WORD}]`,
  d: DIGIT,
  D: "\\P{Nd}",
  b: `(?:(?<![${WORD}])(?=[${WORD}])|(?<=[${WORD}])(?![${WORD}]))`,
  B: `(?:(?<=[${WORD}])(?=[${WORD}])|(?<![${WORD}])(?![${WORD}]))`,
  A: "(?<![^])",
  Z: "(?![^])",
};

const insideClass: Record<string, string> = {
  w: WORD,
  d: DIGIT,
  D: "\\P{Nd}",
  b: "\\b",
};

/**
 * Converts a regular expression of Python.
 * Returns undefined if JavaScript has no equivalent.
 */
export const compile = (source: string, flags: string): RegExp | undefined => {
  const converted = convert(source, flags.includes("m"));
  if (converted === undefined) return;
  try {
    return new RegExp(converted, `${flags}su`);
  } catch {
    return;
  }
};

const convert = (source: string, multiline: boolean): string | undefined => {
  let converted = "";
  let inClass = false;

  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    const rest = source.slice(i);

    if (char === "\\") {
      const escape = convertEscape(source[++i], inClass);
      if (escape === undefined) return;
      converted += escape;
    } else if (inClass) {
      if (char === "]") inClass = false;
      converted += char;
    } else if (char === "[") {
      // "]" right after the beginning is an ordinary character
      const [all, start, bracket] = rest.match(/^(\[\^?)(\]?)/)!;
      converted += bracket ? `${start}\\]` : start;
      i += all.length - 1;
      inClass = true;
    } else if (rest.startsWith("(?P<")) {
      converted += "(?";
      i += 2;
    } else if (rest.startsWith("(?P=")) {
      const reference = rest.match(/^\(\?P=(\w+)\)/);
      if (!reference) return;
      converted += `\\k<${reference[1]}>`;
      i += reference[0].length - 1;
    } else if (char === "$" && !multiline) {
      // It also matches before a line break at the end
      converted += "(?=\\n?(?![^]))";
    } else if (char === "{") {
      const quantifier = rest.match(/^\{(?:(\d+)(,\d*)?|(,\d+))\}/);
      if (quantifier) {
        const [all, , , max] = quantifier;
        converted += max ? `{0${max}}` : all;
        i += all.length - 1;
      } else {
        converted += "\\{";
      }
    } else {
      converted += char === "]" || char === "}" ? `\\${char}` : char;
    }
  }
  return converted;
};

const convertEscape = (
  char: string | undefined,
  inClass: boolean,
): string | undefined => {
  if (char === undefined) return;
  const special = (inClass ? insideClass : outsideClass)[char];
  if (special) return special;
  if (/[sSnrtfv]/.test(char) || (!inClass && /[1-9]/.test(char))) {
    return `\\${char}`;
  }
  if (/[A-Za-z0-9]/.test(char)) return;
  // Only these characters can be escaped with the flag `u`
  return /[\^$\\.*+?()[\]{}|/]/.test(char) || (inClass && char === "-")
    ? `\\${char}`
    : char;
};
