# Denoppets

*Denoppets* is a snippet plugin works on denops.vim

## Install

```viml
call plug#begin()

Plug 'vim-denops/denops.vim'
Plug 'Shougo/ddc.vim'
Plug 'kakubin/denoppets.vim'
Plug 'honza/vim-snippets'

call plug#end()

" ddc
call ddc#custom#patch_global('sources', ['denoppets'])
call ddc#custom#patch_global('sourceOptions', {
      \ 'denoppets': {'mark': 'snip'},
      \ })
call ddc#enable()

call denoppets#enable()

inoremap <C-e> <Cmd>call denoppets#expand_snippet()<CR>
xnoremap <C-e> <Cmd>call denoppets#cut_selection()<CR>
inoremap <C-b> <Cmd>call denoppets#jump_forwards()<CR>
snoremap <C-b> <Cmd>call denoppets#jump_forwards()<CR>
inoremap <C-z> <Cmd>call denoppets#jump_backwards()<CR>
snoremap <C-z> <Cmd>call denoppets#jump_backwards()<CR>
```

## Usage

denoppets does not define any key mappings. Map the functions below to the keys
you like, as in the example above.

| Function | Description |
| --- | --- |
| `denoppets#expand_snippet()` | Expands the trigger before the cursor |
| `denoppets#jump_forwards()` | Moves to the next tabstop |
| `denoppets#jump_backwards()` | Moves to the previous tabstop |
| `denoppets#cut_selection()` | Cuts the selected text for `${VISUAL}` |

They return whether they did something. `denoppets#can_expand_snippet()`,
`denoppets#can_jump_forwards()` and `denoppets#can_jump_backwards()` only check
whether it is possible.

Snippets are loaded from the following files in `'runtimepath'`:

- snipMate: `snippets/*.snippets` and `snippets/*/*.snippet`
- UltiSnips: `UltiSnips/*.snippets` and `UltiSnips/*/*`

If both have the same trigger, the one of UltiSnips is used, because the
priority of snipMate snippets is -1000 as in UltiSnips.

The following syntax is supported:

- Tabstops: `$1`, `${1:default}` (defaults can be nested) and `$0`
- Mirrors: other occurrences of the same tabstop, updated as you type
- Substitutions in UltiSnips: `${1/pattern/replacement/options}` and
  `${VISUAL/pattern/replacement/options}`, except for the option `a`
- Vim expressions: `` `strftime("%Y")` `` in snipMate and
  `` `!v strftime("%Y")` `` in UltiSnips
- Python code in UltiSnips: `` `!p snip.rv = t[1].upper()` `` and `global !p`
- Selected text: `${VISUAL}` and `${VISUAL:default}`

To use `${VISUAL}`, select text in Visual mode, call
`denoppets#cut_selection()`, and expand a snippet. Blockwise selections are not
supported.

Substitutions in snipMate snippets are not supported yet.

UltiSnips support is in progress. Snippets with shell code, choices, regular
expression triggers, `context` or actions are not loaded yet. The options `b`,
`i` and `w` are supported. Other options and `clearsnippets` are ignored.

### Python code

Python code in snippets runs on [Pyodide](https://pyodide.org), so Python does
not have to be installed. It is downloaded once, and starts when a snippet with
Python code is expanded for the first time.

Python runs apart from your system: it cannot read files except for modules in
`python3/` and `pythonx/` of `'runtimepath'`, start processes, or use packages
that you installed. The module `vim` only has `eval()`, `command()`, `error` and
a read-only `current`.
