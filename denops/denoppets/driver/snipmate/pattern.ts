export const generatePattern = (ft: string): string[] => {
  return [
    `**/snippets/${ft}.snippets`,
    `**/snippets/${ft}/*.snippets`,
    `**/snippets/${ft}/*.snippet`,
    `**/snippets/${ft}*/*.snippet`,
  ];
};

export const filenameRegex = /([^\/]*)\.snippets?/;
