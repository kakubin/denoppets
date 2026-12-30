"""Runs the Python code in UltiSnips snippets.

This does not depend on where Python runs. It only needs the module `vim`.
"""

import json
import os
import random
import re
import string
import traceback
import warnings
from collections import namedtuple

import vim
from denoppets_transformation import transform

VisualContent = namedtuple("VisualContent", ["mode", "text"])

# Variables of each expanded snippet, which its code blocks share
_scopes = {}


def _with_json(function):
    """Makes a function take and return JSON. See python.ts for the types."""

    # Vim takes warnings as errors, for example the one for "\\w" in snippets
    def wrapper(request):
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            return json.dumps(function(json.loads(request)))

    return wrapper


def _describe(error):
    # More than one line would stop the editor with a prompt
    return traceback.format_exception_only(type(error), error)[-1].strip()


def _match(pattern, text):
    """Finds a match at the end of the text."""
    for found in re.finditer(pattern, text):
        if found.end() == len(text):
            return found


@_with_json
def match(request):
    """Returns the text that each pattern matches."""
    matches = []
    error = None
    for pattern in request["patterns"]:
        found = None
        try:
            found = _match(pattern, request["text"])
        except re.error as e:
            error = error or f"{_describe(e)}: {pattern}"
        matches.append(found and found[0])
    return {"matches": matches, "error": error}


@_with_json
def evaluate(request):
    """Evaluates the code blocks of a snippet once."""
    for key in set(_scopes) - set(request["live"]):
        del _scopes[key]

    is_new = request["id"] not in _scopes
    if is_new:
        _scopes[request["id"]] = {
            "re": re,
            "os": os,
            "vim": vim,
            "string": string,
            "random": random,
            "match": request["match"] and _match(**request["match"]),
            "_transform": transform,
        }
    scope = _scopes[request["id"]]
    path = vim.eval('expand("%")') or ""
    scope.update(path=path, fn=os.path.basename(path), context=None)
    scope["t"] = Tabstops(request["tabstops"])

    values = []
    error = None
    for index, block in enumerate(request["blocks"]):
        current = block["value"]
        snip = Snip(request, current)
        scope.update(snip=snip, cur=current, res=current)
        try:
            if is_new and index == 0:
                for code in request["globals"]:
                    exec(compile(code, "<global>", "exec"), scope)
            exec(compile(block["code"], "<snippet>", "exec"), scope)
            values.append(str(snip.rv if snip._changed else scope["res"]))
        except Exception as e:
            values.append(current)
            error = error or _describe(e)
    return {"values": values, "error": error}


class Tabstops:
    """`t`, which gives the text of tabstops."""

    def __init__(self, texts):
        self._texts = texts

    def __getitem__(self, number):
        return self._texts.get(str(int(number)), "")


class Snip:
    """`snip`, which receives the result and has helpers for indentation."""

    def __init__(self, request, current):
        self._options = request["options"]
        self._rv = ""
        self._changed = False
        self._has_line = False
        self._initial_indent = request["indent"].expandtabs(
            self._options["tabstop"]
        )
        self.c = current
        self.v = VisualContent(**request["visual"])
        self.context = None
        self.reset_indent()

    @property
    def rv(self):
        return self._rv

    @rv.setter
    def rv(self, value):
        self._changed = True
        self._rv = value

    @property
    def fn(self):
        return vim.eval('expand("%:t")') or ""

    @property
    def basename(self):
        return vim.eval('expand("%:t:r")') or ""

    @property
    def ft(self):
        return self.opt("&filetype", "")

    @property
    def buffer(self):
        return vim.current.buffer

    def opt(self, name, default=None):
        if int(vim.eval("exists('%s')" % name.replace("'", "''"))):
            return vim.eval(name)
        return default

    def reset_indent(self):
        self.indent = self._initial_indent

    def shift(self, amount=1):
        self.indent += " " * self._options["shiftwidth"] * amount

    def unshift(self, amount=1):
        width = self._options["shiftwidth"] * amount
        self.indent = self.indent[: max(len(self.indent) - width, 0)]

    def mkline(self, line="", indent=None):
        if indent is None:
            indent = self.indent
            # The snippet already has the indent of its first line
            if not self._has_line and "\n" not in self._rv:
                indent = indent[len(self._initial_indent) :]
            self._has_line = True
            if not self._options["expandtab"]:
                tabs, spaces = divmod(len(indent), self._options["tabstop"])
                indent = "\t" * tabs + " " * spaces
        return indent + line

    def __add__(self, line):
        self.rv += "\n"
        self.rv += self.mkline(line)
        return self

    def __rshift__(self, amount):
        self.shift(amount)

    def __lshift__(self, amount):
        self.unshift(amount)
