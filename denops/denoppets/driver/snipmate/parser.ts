import { FileProps, SnippetDefinition } from "./snippet.ts";

type headProps = {
  trigger: string;
  description: string | null;
};

const parseHead = (header: string): headProps => {
  const props = header.split(" ");
  return (props.length > 2)
    ? { trigger: props[1], description: props.slice(2).join(" ") }
    : { trigger: props[1], description: null };
};

const parseExtensions = (line: string): string[] =>
  line.replace("extends", "").replace(/\s/g, "").split(",");

export const parse = (fileContents: string): FileProps => {
  const lines = fileContents.split("\n");
  const definitions: SnippetDefinition[] = [];
  const extensions: string[] = [];

  for (const line of lines) {
    if (line.startsWith("#")) {
      continue;
    } else if (line.startsWith("extends")) {
      const _extensions = parseExtensions(line);
      extensions.push(..._extensions);
    } else if (line.startsWith("snippet")) {
      const snipProps = parseHead(line);
      definitions.push({ ...snipProps, value: "" });
    } else if (definitions.length > 0) {
      // The leading tab only marks the line as part of the body
      definitions[definitions.length - 1].value += line.replace(/^\t/, "") +
        "\n";
    }
  }

  for (const definition of definitions) {
    // Drop blank lines separating this definition from the next one
    definition.value = definition.value.replace(/\n+$/, "");
  }

  return { definitions, extensions, priority: 0 };
};
