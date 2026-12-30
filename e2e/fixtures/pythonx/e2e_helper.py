import vim


def shout(text):
    return text.upper() + vim.eval("'!'")
