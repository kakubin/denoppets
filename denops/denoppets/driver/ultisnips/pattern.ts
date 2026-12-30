/** Follows the file layout supported by UltiSnips. */
export const generatePattern = (ft: string): string[] => {
  // An empty filetype would match the files of all filetypes
  if (!ft) return [];

  // Global snippets are in "all" instead of "_" of snipMate
  const name = ft === "_" ? "all" : ft;
  return [
    `UltiSnips/${name}.snippets`,
    `UltiSnips/${name}_*.snippets`,
    // Hidden files are, for example, undo files of Vim
    `UltiSnips/${name}/[!.]*`,
  ];
};
