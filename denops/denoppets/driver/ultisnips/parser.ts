import type { TriggerPosition } from "../../domain/model.ts";
import { transformationSyntax, ultisnipsCode } from "../body.ts";

export type Definition = {
  trigger: string;
  pattern?: string;
  position: TriggerPosition;
  description: string | null;
  value: string;
  /** Code in `global !p` of the file, if the snippet has Python code */
  globals?: string[];
  priority: number;
};

type Head = Pick<Definition, "trigger" | "description"> & { options: string };

/**
 * Parses a `.snippets` file of UltiSnips.
 *
 * Snippets that cannot be expanded correctly yet are left out, so that they
 * do not hide another snippet with the same trigger.
 * Python code, transformations and regular expression triggers need a runtime,
 * so they are up to the caller.
 */
export const parse = (
  contents: string,
  { python = false } = {},
): { definitions: Definition[]; extensions: string[] } => {
  const lines = contents.split(/\r?\n/);
  const definitions: Definition[] = [];
  const extensions: string[] = [];
  /** Shared by all snippets in the file, even if they are above */
  const globals: string[] = [];
  let priority = 0;
  /** Whether something like `context` precedes the next snippet */
  let hasPython = false;

  for (let i = 0; i < lines.length; i++) {
    const [, keyword, rest] = lines[i].match(/^\s*(\S*)\s*(.*?)\s*$/)!;
    switch (keyword) {
      case "extends":
        extensions.push(...parseExtensions(rest));
        break;
      case "priority":
        priority = parseInt(rest) || 0;
        break;
      case "context":
      case "pre_expand":
      case "post_expand":
      case "post_jump":
      case "post_finish":
        hasPython = true;
        break;
      case "global":
      case "snippet": {
        const end = lines.findIndex((line, index) =>
          index > i && line.trimEnd() === `end${keyword}`
        );
        // Without its end, the rest of the file is not reliable
        if (end === -1) return { definitions, extensions };

        const value = lines.slice(i + 1, end).join("\n");
        i = end;
        if (keyword === "global" && rest === "!p") globals.push(value);
        const head = keyword === "snippet" ? parseHead(rest) : undefined;
        if (head && !hasPython && isSupported(head.options, value, python)) {
          const { trigger, description, options } = head;
          const position = toPosition(options);
          definitions.push({
            ...options.includes("r")
              ? { trigger: "", pattern: trigger }
              : { trigger },
            position,
            description,
            value,
            priority,
            ...value.includes("`!p") && { globals },
          });
        }
        hasPython = false;
        break;
      }
    }
  }

  return { definitions, extensions };
};

const parseExtensions = (names: string): string[] =>
  names.split(",").map((name) => name.trim().replace(/\.snippets$/, ""))
    .filter((name) => name);

/** Parses `trigger "description" options`, where only the trigger is needed. */
const parseHead = (head: string): Head | undefined => {
  let rest = head;
  let options = "";
  let description: string | null = null;

  const withOptions = rest.match(/^(\S.*\s.*")\s+([^\s"]+)$/);
  if (withOptions) [, rest, options] = withOptions;

  const withDescription = rest.match(/^(.*\S)\s*"([^"]*)"$/);
  if (withDescription && /\s/.test(rest)) {
    [, rest, description] = withDescription;
  }

  // Any character can quote a trigger with spaces
  if (/\s/.test(rest) || options.includes("r")) {
    if (rest.length < 3 || rest[0] !== rest.at(-1)) return;
    rest = rest.slice(1, -1);
  }
  return rest ? { trigger: rest, description, options } : undefined;
};

const toPosition = (options: string): TriggerPosition => {
  if (options.includes("b")) return "lineStart";
  if (options.includes("r")) return "anywhere";
  if (options.includes("w")) return "word";
  return options.includes("i") ? "anywhere" : "space";
};

const syntax = new RegExp(
  [/\\[{}\\$`]/, ultisnipsCode, transformationSyntax].map((r) => r.source)
    .join("|"),
  "g",
);

/**
 * Checks for custom contexts, choices for `$0`, where the snippet is already
 * finished, and code in unsupported languages.
 * Transformations and regular expression triggers are left to Python, too.
 */
const isSupported = (
  options: string,
  value: string,
  python: boolean,
): boolean => {
  if (options.includes("e") || (options.includes("r") && !python)) return false;
  const rest = value.replace(
    syntax,
    (all) => python || !/^`!p|^\$/.test(all) ? "" : all,
  );
  return !/`|\$\{\d+\/|\$\{0+\||\$\{VISUAL(:[^}]*)?\//.test(rest);
};
