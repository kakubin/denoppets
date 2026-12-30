import { assertEquals } from "../../dev/deps.ts";
import { createTransform, transformationSyntax } from "./transformation.ts";

/** Applies `${1/.../.../}`. The results are the same as those of UltiSnips. */
const apply = (syntax: string, text: string) => {
  const matched = syntax.match(transformationSyntax);
  if (!matched) return;
  const [, , , pattern, replacement, options] = matched;
  return createTransform(pattern, replacement, options)?.(text);
};

Deno.test("transformation: options", () => {
  assertEquals(apply("${1/o/0/}", "foo"), "f0o");
  assertEquals(apply("${1/o/0/g}", "foo"), "f00");
  assertEquals(apply("${1/O/0/gi}", "foo"), "f00");
  assertEquals(apply("${1/^/# /gm}", "a\nb"), "# a\n# b");
  assertEquals(apply("${1/a.b/x/}", "a\nb"), "x");
});

Deno.test("transformation: replacements", () => {
  assertEquals(apply("${1/(\\w)(\\w*)/\\u$1-$2-$0/}", "foo"), "F-oo-foo");
  assertEquals(apply("${1/.*/\\U$0\\E\\L$0\\E/}", "Foo"), "FOOfoo");
  assertEquals(apply("${1/./\\l$0/}", "Foo"), "foo");
  assertEquals(apply("${1/, /\\n\\t\\/\\\\-/g}", "a, b"), "a\n\t/\\-b");
  assertEquals(apply("${1/.*/$0/}", "\\n\\u$1"), "\\n\\u$1");
});

Deno.test("transformation: conditionals", () => {
  const nested = "${1/^.*?(-)?(>)?$/(?2::(?1:>:.))/}";
  assertEquals(apply(nested, "a->"), "");
  assertEquals(apply(nested, "a-"), ">");
  assertEquals(apply(nested, "a"), ".");
  assertEquals(apply("${1/.+/(?0:\\:\\)(x\\)))/}", "a"), ":)(x))");
  assertEquals(apply("${1/(a)|b/(?1:x)/g}", "ab"), "x");
});

Deno.test("transformation: regular expressions of Python", () => {
  assertEquals(apply("${1/\\w+/x/}", "日本語 a"), "x a");
  assertEquals(apply("${1/\\b[\\w\\-]/x/g}", "あ い"), "x x");
  assertEquals(apply("${1/[]x]+/y/}", "a]x"), "ay");
  assertEquals(apply("${1/a{,2}{|}/-/}", "aa{"), "-");
  assertEquals(apply("${1/(?P<q>o)(?P=q)/0/}", "foo"), "f0");
  assertEquals(apply("${1/[\\']$/x/}", "a'\n"), "ax\n");
  assertEquals(apply("${1/\\Aa\\Z/x/m}", "a\na"), "a\na");
});

Deno.test("transformation: rejects what cannot be converted", () => {
  for (const syntax of ["(?i)a/b/", "\\ga/b/", "(/b/", "a/b/a", "a/b"]) {
    assertEquals(apply(`\${1/${syntax}}`, "a"), undefined, syntax);
  }
});
