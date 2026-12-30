import type { Snippet, TriggerPosition } from "./model.ts";

/**
 * Finds the snippet whose trigger is right before the cursor.
 * Longer triggers win, then higher priorities, then snippets for a specific
 * filetype over global ones.
 */
export const findByTrigger = (
  snippets: Snippet[],
  textBeforeCursor: string,
): Snippet | undefined => {
  let found: Snippet | undefined;
  for (const snippet of snippets) {
    if (!matches(snippet, textBeforeCursor)) continue;
    if (!found || isPreferred(snippet, found)) found = snippet;
  }
  return found;
};

/** Leaves only the preferred snippet for each trigger. */
export const dropShadowed = (snippets: Snippet[]): Snippet[] => {
  const preferred = new Map<string, Snippet>();
  for (const snippet of snippets) {
    if (!snippet.trigger) continue;
    const current = preferred.get(snippet.trigger);
    if (!current || isPreferred(snippet, current)) {
      preferred.set(snippet.trigger, snippet);
    }
  }
  return [...preferred.values()];
};

const matches = ({ trigger, position }: Snippet, text: string): boolean =>
  trigger !== "" && text.endsWith(trigger) &&
  isAllowed[position ?? "word"](text.slice(0, -trigger.length), trigger);

const isAllowed: Record<
  TriggerPosition,
  (before: string, trigger: string) => boolean
> = {
  lineStart: (before) => /^\s*$/.test(before),
  space: (before) => /(^|\s)$/.test(before),
  // Do not match in the middle of a word, such as "def" in "undef"
  word: (before, trigger) =>
    !(/^[\p{L}\p{N}_]/u.test(trigger) && /[\p{L}\p{N}_]$/u.test(before)),
  anywhere: () => true,
};

const isPreferred = (a: Snippet, b: Snippet): boolean => {
  if (a.trigger.length !== b.trigger.length) {
    return a.trigger.length > b.trigger.length;
  }
  if (a.priority !== b.priority) return a.priority > b.priority;
  return a.filetype !== "_" && b.filetype === "_";
};
