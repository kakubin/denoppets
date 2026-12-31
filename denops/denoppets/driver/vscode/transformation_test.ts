import { assertEquals } from "../../dev/deps.ts";
import {
  createConverter,
  vscodeTransformationSyntax,
} from "./transformation.ts";

/** Applies `/pattern/format/options` to the text. */
const convert = (transformation: string, text: string) => {
  const matched = vscodeTransformationSyntax.exec(
    "${1" + transformation + "}",
  )!;
  const [, , pattern, format, options] = matched;
  return createConverter(pattern, format, options)!(text);
};

Deno.test("createConverter: groups and options", () => {
  assertEquals(convert("/(.)(x)?/<$1${2}$3$0>/", "ab"), "<aa>b");
  assertEquals(convert("/B/$0$0/gi", "abB"), "abbBB");
  assertEquals(convert("/(?<name>a)/$1$2/", "ab"), "ab");
  assertEquals(convert(String.raw`/\/(.)/\/\\\n$1/`, "/a"), "/\\\\na");
  assertEquals(convert("/x/y/", "ab"), "ab");
});

Deno.test("createConverter: conditions", () => {
  const words = "/([a-z]+)|([^a-z]+)/${1:/upcase}${2:+_}/g";
  assertEquals(convert(words, "a, bc"), "A_BC");
  assertEquals(convert("/(a)|b/${1:?x/y:z\\}}/g", "ab"), "x/yz}");
  assertEquals(convert("/(a)|b/${1:-x}${1:y}/g", "ab"), "aaxy");
  // The default is also used if nothing matches
  assertEquals(convert("/(a)/<${1:-x}>/", "b"), "<x>");
});

Deno.test("createConverter: cases", () => {
  const to = (name: string, text: string) =>
    convert("/(.*)/${1:/" + name + "}/", text);
  assertEquals(to("upcase", "aB"), "AB");
  assertEquals(to("downcase", "aB"), "ab");
  assertEquals(to("capitalize", "foo bar"), "Foo bar");
  assertEquals(to("pascalcase", "foo-bar_baz"), "FooBarBaz");
  assertEquals(to("camelcase", "Foo bar"), "fooBar");
  assertEquals(to("snakecase", "fooBar baz"), "foo_bar_baz");
  assertEquals(to("kebabcase", "fooBar_baz XMLHttp"), "foo-bar-baz-xml-http");
  assertEquals(to("upcase", ""), "");
});

Deno.test("createConverter: invalid regular expressions", () => {
  assertEquals(createConverter("(", "", ""), undefined);
  assertEquals(createConverter("a", "", "x"), undefined);
});
