import type { Node } from "../../domain/node.ts";

/** Variables of VSCode and the same in Vim */
const expressions: Record<string, string> = {
  TM_FILENAME: "expand('%:t')",
  TM_FILENAME_BASE: "expand('%:t:r')",
  TM_DIRECTORY: "expand('%') ==# '' ? '' : expand('%:p:h')",
  TM_DIRECTORY_BASE: "expand('%') ==# '' ? '' : expand('%:p:h:t')",
  TM_FILEPATH: "expand('%:p')",
  RELATIVE_FILEPATH: "expand('%:.')",
  TM_LINE_INDEX: "line('.') - 1",
  TM_LINE_NUMBER: "line('.')",
  WORKSPACE_NAME: "fnamemodify(getcwd(), ':t')",
  WORKSPACE_FOLDER: "getcwd()",
  CLIPBOARD: "getreg('+')",
  CURRENT_YEAR: "strftime('%Y')",
  CURRENT_YEAR_SHORT: "strftime('%y')",
  CURRENT_MONTH: "strftime('%m')",
  CURRENT_MONTH_NAME: "strftime('%B')",
  CURRENT_MONTH_NAME_SHORT: "strftime('%b')",
  CURRENT_DATE: "strftime('%d')",
  CURRENT_DAY_NAME: "strftime('%A')",
  CURRENT_DAY_NAME_SHORT: "strftime('%a')",
  CURRENT_HOUR: "strftime('%H')",
  CURRENT_MINUTE: "strftime('%M')",
  CURRENT_SECOND: "strftime('%S')",
  CURRENT_SECONDS_UNIX: "localtime()",
  // "+0900" to "+09:00"
  CURRENT_TIMEZONE_OFFSET: "substitute(strftime('%z'), '..$', ':&', '')",
};

/** They must not be taken for unknown variables. */
const unsupported = new Set([
  "BLOCK_COMMENT_END",
  "BLOCK_COMMENT_START",
  "CURRENT_MILLISECOND",
  "CURRENT_MILLISECONDS_UNIX",
  "CURRENT_TIMEZONE_NAME",
  "CURSOR_INDEX",
  "CURSOR_NUMBER",
  "LINE_COMMENT",
  "RANDOM",
  "RANDOM_HEX",
  "TM_CURRENT_LINE",
  "TM_CURRENT_WORD",
  "UUID",
]);

export const isSupportedVariable = (name: string) => !unsupported.has(name);

/**
 * Converts the variables in a body. As in VSCode, an unknown one without a
 * default becomes a tabstop with its name, after the others.
 */
export const variableConverter = (body: string) => {
  const ids = [...body.matchAll(/\$\{?(\d+)/g)].map(([, id]) => Number(id));
  const last = Math.max(0, ...ids);
  const unknown = new Map<string, number>();

  return (name: string, children: Node[]): Node[] => {
    if (name === "TM_SELECTED_TEXT" || name === "SELECTION") {
      return [{ type: "visual", children }];
    }
    if (Object.hasOwn(expressions, name)) {
      return [{ type: "eval", expr: expressions[name], children }];
    }
    if (children.length) return children;

    const id = unknown.get(name) ?? last + unknown.size + 1;
    unknown.set(name, id);
    return [{ type: "tabstop", id, children: [{ type: "text", value: name }] }];
  };
};
