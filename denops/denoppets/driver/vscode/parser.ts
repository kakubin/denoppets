import { is, parseJsonc } from "../../deps.ts";
import { choicesSyntax } from "../body.ts";
import { vscodeTransformationSyntax } from "./transformation.ts";
import { isSupportedVariable } from "./variables.ts";

export type Definition = {
  trigger: string;
  description: string | null;
  value: string;
};

const isText = is.UnionOf([is.String, is.ArrayOf(is.String)]);

// Snippets without a prefix can only be chosen from a menu in VSCode
const isSnippet = is.ObjectOf({ prefix: isText, body: isText });

/**
 * Parses a snippet file of VSCode, which is JSON with comments.
 *
 * Snippets that cannot be expanded correctly yet are left out, so that they
 * do not hide another snippet with the same trigger.
 */
export const parse = (contents: string): Definition[] => {
  const file = parseJsonc(contents);
  if (!is.Record(file)) throw new Error("Snippets must be in an object");

  return Object.entries(file).flatMap(([name, snippet]) => {
    if (!isSnippet(snippet)) return [];
    const value = [snippet.body].flat().join("\n").replace(/\r\n/g, "\n");
    if (!isSupported(value)) return [];

    const { description } = snippet as { description?: unknown };
    return [snippet.prefix].flat().filter((trigger) => trigger).map(
      (trigger) => ({
        trigger,
        description: isText(description)
          ? [description].flat().join("\n")
          : name,
        value,
      }),
    );
  });
};

const syntax = new RegExp(
  [/\\[$}\\]/, choicesSyntax, vscodeTransformationSyntax].map((r) => r.source)
    .join("|"),
  "g",
);

/**
 * Checks for unsupported variables, choices for `$0`, where the snippet is
 * already finished, and tabstops that only have transformations, where there is
 * no place for the input.
 */
const isSupported = (value: string): boolean => {
  const transformed: string[] = [];
  const rest = value.replace(
    syntax,
    (all, choiceId?: string, _choices?: string, name?: string) => {
      if (choiceId) return Number(choiceId) === 0 ? all : `\${${choiceId}}`;
      if (!name) return "";
      if (!/^\d/.test(name)) return `\${${name}}`;
      transformed.push(name);
      return "";
    },
  );
  const names = [...rest.matchAll(/\$\{?([A-Za-z_]\w*)/g)];
  const ids = new Set([...rest.matchAll(/\$\{?(\d+)/g)].map(([, id]) => id));
  return names.every(([, name]) => isSupportedVariable(name)) &&
    transformed.every((id) => ids.has(id)) && !/\$\{0+\|/.test(rest);
};
