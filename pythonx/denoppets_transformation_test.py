import unittest

from denoppets_transformation import transform


class TransformTest(unittest.TestCase):
    """The results are the same as those of UltiSnips."""

    def check(self, expected, text, pattern, replacement, options=""):
        self.assertEqual(
            transform(text, pattern, replacement, options), expected
        )

    def test_options(self):
        self.check("f0o", "foo", "o", "0")
        self.check("f00", "foo", "O", "0", "gi")
        self.check("# a\n# b", "a\nb", "^", "# ", "gm")
        self.check("x", "a\nb", "a.b", "x")

    def test_replacements(self):
        self.check("F-oo-foo", "foo", r"(\w)(\w*)", r"\u$1-$2-$0")
        self.check("FOOfoo", "Foo", ".*", r"\U$0\E\L$0\E")
        self.check("foo", "Foo", ".", r"\l$0")
        self.check("a\n\t/\\-b", "a, b", ", ", r"\n\t\/\\-")
        self.check(r"\n\u$1", r"\n\u$1", ".*", "$0")

    def test_conditionals(self):
        nested = (r"^.*?(-)?(>)?$", "(?2::(?1:>:.))")
        self.check("", "a->", *nested)
        self.check(">", "a-", *nested)
        self.check(".", "a", *nested)
        self.check(":)(x))", "a", ".+", r"(?0:\:\)(x\)))")
        self.check("x", "ab", "(a)|b", "(?1:x)", "g")
