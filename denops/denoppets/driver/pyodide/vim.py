"""A subset of the module `vim`, for Python that runs outside of the editor."""

import json

from _denoppets_host import evaluate, execute
from pyodide.ffi import JsException, run_sync


class error(Exception):
    pass


def _wait(promise):
    try:
        return run_sync(promise)
    except JsException as e:
        raise error(str(e)) from None


def _convert(value):
    # Vim passes numbers as strings
    if isinstance(value, int) and not isinstance(value, bool):
        return str(value)
    if isinstance(value, list):
        return [_convert(item) for item in value]
    if isinstance(value, dict):
        return {key: _convert(item) for key, item in value.items()}
    return value


def _call(name, *args):
    arguments = ", ".join(json.dumps(arg, ensure_ascii=False) for arg in args)
    return json.loads(_wait(evaluate(f"{name}({arguments})")))


def eval(expression):
    return _convert(json.loads(_wait(evaluate(expression))))


def command(command):
    _wait(execute(command))


class Buffer:
    """Read-only lines of a buffer."""

    def __init__(self, number):
        self.number = number

    @property
    def name(self):
        return _call("fnamemodify", _call("bufname", self.number), ":p")

    def __len__(self):
        return len(self[:])

    def __iter__(self):
        return iter(self[:])

    def __getitem__(self, index):
        return _call("getbufline", self.number, 1, "$")[index]


class Window:
    def __init__(self, id):
        self._id = id

    @property
    def buffer(self):
        return Buffer(_call("winbufnr", self._id))

    @property
    def cursor(self):
        _, line, column, *_ = _call("getcurpos", self._id)
        return line, column - 1


class _Current:
    @property
    def buffer(self):
        return Buffer(_call("bufnr"))

    @property
    def window(self):
        return Window(_call("win_getid"))

    @property
    def line(self):
        return _call("getline", ".")


current = _Current()
