export type FileProps = {
  priority: number;
  extensions: string[];
  definitions: SnippetDefinition[];
};

export type SnippetDefinition = {
  trigger: string;
  description: string | null;
  value: string;
};
