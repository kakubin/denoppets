export type IndentOptions = { expandtab: boolean; shiftwidth: number };

/** Adjusts the indent of a snippet body to the line where it is expanded. */
export const indentBody = (
  body: string,
  currentLine: string,
  { expandtab, shiftwidth }: IndentOptions,
): string => {
  const base = currentLine.match(/^\s*/)![0];
  const unit = expandtab ? " ".repeat(shiftwidth) : "\t";
  return body.split("\n").map((line, index) => {
    const indented = line.replace(/^\t+/, (tabs) => unit.repeat(tabs.length));
    // The first line follows the existing indent, and blank lines need none
    return index === 0 || line === "" ? indented : base + indented;
  }).join("\n");
};

/** Removes `indent` from each line as far as the line starts with it. */
export const dedent = (lines: string[], indent: string): string =>
  lines.map((line) => {
    let length = 0;
    while (length < indent.length && line[length] === indent[length]) length++;
    return line.slice(length);
  }).join("\n");

/** Converts an offset to a line number and a 1-based byte column of Vim. */
export const toPosition = (
  text: string,
  offset: number,
  firstLine: number,
): [lnum: number, col: number] => {
  const lines = text.slice(0, offset).split("\n");
  const col = new TextEncoder().encode(lines[lines.length - 1]).length + 1;
  return [firstLine + lines.length - 1, col];
};
