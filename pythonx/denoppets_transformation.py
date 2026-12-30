"""Transformations such as `${1/pattern/replacement/options}`."""

import re

# Stands for a backslash that must not be taken as an escape
_BACKSLASH = "\0"
_WHITESPACES = {"n": "\n", "t": "\t", "r": "\r", "a": "\a", "b": "\b"}


def transform(text, pattern, replacement, options):
    if "a" in options:
        try:
            from unidecode import unidecode

            text = unidecode(text)
        except ImportError:
            pass  # It is optional in UltiSnips, too
    flags = re.DOTALL
    if "i" in options:
        flags |= re.IGNORECASE
    if "m" in options:
        flags |= re.MULTILINE
    return re.sub(
        pattern,
        lambda match: _replace(replacement, match),
        text,
        count=0 if "g" in options else 1,
        flags=flags,
    )


def _replace(text, match):
    """Follows the order of UltiSnips, which affects the result."""

    def group(m):
        return (match[int(m[1])] or "").replace("\\", _BACKSLASH)

    text = re.sub(r"\$(\d+)", group, text).replace(r"\\", _BACKSLASH)
    text = re.sub(r"(?s)\\u(.)", lambda m: m[1].upper(), text)
    text = re.sub(r"(?s)\\l(.)", lambda m: m[1].lower(), text)
    text = re.sub(r"(?s)\\U(.*?)\\E", lambda m: m[1].upper(), text)
    text = re.sub(r"(?s)\\L(.*?)\\E", lambda m: m[1].lower(), text)
    text = _replace_conditionals(text, match)
    text = re.sub(r"\\([ntrab])", lambda m: _WHITESPACES[m[1]], text)
    return _unescape(text).replace(_BACKSLASH, "\\")


def _unescape(text):
    return re.sub(r"(?s)\\(.)", r"\1", text)


def _replace_conditionals(text, match):
    """Replaces `(?1:yes:no)` depending on whether the group has text."""
    while condition := re.search(r"\(\?(\d+):", text):
        branches, end = _split_branches(text, condition.end())
        branch = branches[0 if match[int(condition[1])] else 1]
        branch = _unescape(_replace_conditionals(branch, match))
        text = text[: condition.start()] + branch + text[end:]
    return text


def _split_branches(text, start):
    branches = [""]
    depth = 0
    for token in re.compile(r"(?s)\\.|.").finditer(text, start):
        if token[0] == ")" and not depth:
            return branches + [""], token.end()
        if token[0] == ":" and not depth:
            branches.append("")
            continue
        depth += {"(": 1, ")": -1}.get(token[0], 0)
        branches[-1] += token[0]
    return branches + [""], len(text)
