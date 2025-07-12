export const readFile = (filepath: string) => {
  return Deno.readTextFile(filepath);
};
