import type { Snippet } from "./model.ts";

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
    if (!matches(snippet.trigger, textBeforeCursor)) continue;
    if (!found || isPreferred(snippet, found)) found = snippet;
  }
  return found;
};

/** Leaves only the snippet to be expanded for each trigger. */
export const dropShadowed = (snippets: Snippet[]): Snippet[] => {
  const preferred = new Map<string, Snippet>();
  for (const snippet of snippets) {
    const current = preferred.get(snippet.trigger);
    if (!current || isPreferred(snippet, current)) {
      preferred.set(snippet.trigger, snippet);
    }
  }
  return [...preferred.values()];
};

const matches = (trigger: string, text: string): boolean => {
  if (!trigger || !text.endsWith(trigger)) return false;
  // Do not match in the middle of a word, such as "def" in "undef"
  const rest = text.slice(0, -trigger.length);
  return !(/^[\p{L}\p{N}_]/u.test(trigger) && /[\p{L}\p{N}_]$/u.test(rest));
};

const isPreferred = (a: Snippet, b: Snippet): boolean => {
  if (a.trigger.length !== b.trigger.length) {
    return a.trigger.length > b.trigger.length;
  }
  if (a.priority !== b.priority) return a.priority > b.priority;
  return a.filetype !== "_" && b.filetype === "_";
};
