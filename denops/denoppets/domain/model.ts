export type Snippet = {
  /** Empty if the snippet has `pattern` */
  trigger: string;
  /** Regular expression of Python used instead of `trigger` */
  pattern?: string;
  /** Where the trigger is expanded. The default is "word". */
  position?: TriggerPosition;
  description: string | null;
  value: string;
  /** Python code that has to run before the code in `value` */
  globals?: string[];
  filetype: FileType;
  priority: number;
  snippetType: SnippetType;
};

/**
 * - `lineStart`: only after the indent
 * - `space`: also after whitespace
 * - `word`: also after a symbol, but not in the middle of a word
 * - `anywhere`: even in the middle of a word
 */
export type TriggerPosition = "lineStart" | "space" | "word" | "anywhere";

export type FileType = string;

export type SnippetType = "snipmate" | "UltiSnip" | "vscode";

export type Finder = (filetype: FileType) => Promise<string[]>;

export type Loader = (
  filetype: FileType,
  filepath: string,
) => Promise<{ dependencies: FileType[]; snippets: Snippet[] }>;
