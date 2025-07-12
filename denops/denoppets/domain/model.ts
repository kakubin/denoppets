export type Snippet = {
  trigger: string;
  description: string | null;
  value: string;
  filetype: FileType;
  priority: number;
  snippetType: SnippetType;
};

export type FileType = string;

export type SnippetType = "snipmate" | "UltiSnip";

export type Finder = (filetype: FileType) => Promise<string[]>;

export type Loader = (
  filetype: FileType,
  filepath: string,
) => Promise<{ dependencies: FileType[]; snippets: Snippet[] }>;
