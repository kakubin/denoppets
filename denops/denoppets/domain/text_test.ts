import { assertEquals } from "../dev/deps.ts";
import { indentBody, toPosition } from "./text.ts";

Deno.test("indentBody: follows the current line and options", () => {
  const body = "if\n\tfoo\n\nend";
  assertEquals(
    indentBody(body, "  if", { expandtab: true, shiftwidth: 2 }),
    "if\n    foo\n\n  end",
  );
  assertEquals(
    indentBody(body, "\tif", { expandtab: false, shiftwidth: 8 }),
    "if\n\t\tfoo\n\n\tend",
  );
});

Deno.test("indentBody: keeps tabs that are not indent", () => {
  assertEquals(
    indentBody("\ta\tb", "", { expandtab: true, shiftwidth: 4 }),
    "    a\tb",
  );
});

Deno.test("toPosition: counts columns in bytes", () => {
  assertEquals(toPosition("abc", 0, 1), [1, 1]);
  assertEquals(toPosition("a\n\u3042b", 3, 10), [11, 4]);
  assertEquals(toPosition("a\n", 2, 10), [11, 1]);
});
