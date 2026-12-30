/** Follows the file layout supported by snipMate. */
export const generatePattern = (ft: string): string[] => {
  // An empty filetype would match the files of all filetypes
  if (!ft) return [];

  return [
    `snippets/${ft}.snippets`,
    `snippets/${ft}_*.snippets`,
    `snippets/${ft}/*.snippets`,
    `snippets/${ft}/*.snippet`,
    `snippets/${ft}/*/*.snippet`,
  ];
};

export const filenameRegex = /([^\/]*)\.snippets?/;
