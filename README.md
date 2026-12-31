# Denoppets

*Denoppets* is a snippet plugin for Vim and Neovim that works on
[denops.vim](https://github.com/vim-denops/denops.vim). It expands snippets for
snipMate, UltiSnips and VSCode.

## Requirements

- [Deno](https://deno.com/), and a version of Vim or Neovim that denops.vim
  supports
- Python in the editor for some UltiSnips snippets (see
  [Python code](#python-code))
- [ddc.vim](https://github.com/Shougo/ddc.vim) for completion (optional)

## Install

```viml
call plug#begin()

Plug 'vim-denops/denops.vim'
Plug 'kakubin/denoppets'
Plug 'honza/vim-snippets'

call plug#end()

inoremap <C-e> <Cmd>call denoppets#expand_snippet()<CR>
xnoremap <C-e> <Cmd>call denoppets#cut_selection()<CR>
inoremap <C-b> <Cmd>call denoppets#jump_forwards()<CR>
snoremap <C-b> <Cmd>call denoppets#jump_forwards()<CR>
inoremap <C-z> <Cmd>call denoppets#jump_backwards()<CR>
snoremap <C-z> <Cmd>call denoppets#jump_backwards()<CR>
```

If you load denoppets lazily, call `denoppets#enable()` after loading it.

### Completion

The source `denoppets` for ddc.vim completes triggers. ddc.vim needs a UI and a
matcher, which are separate plugins. Add them before `plug#end()`:

```viml
Plug 'Shougo/ddc.vim'
Plug 'Shougo/ddc-ui-native'
Plug 'Shougo/ddc-filter-matcher_head'
```

Then configure ddc.vim:

```viml
call ddc#custom#patch_global('ui', 'native')
call ddc#custom#patch_global('sources', ['denoppets'])
call ddc#custom#patch_global('sourceOptions', {
      \ '_': {'matchers': ['matcher_head']},
      \ 'denoppets': {'mark': 'snip'},
      \ })
call ddc#enable()
```

Regular expression triggers are not listed.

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

Snippets are loaded from the following files in `'runtimepath'`, where `ft` is
the filetype:

- snipMate: `snippets/ft.snippets`, `snippets/ft_*.snippets`,
  `snippets/ft/*.snippets`, `snippets/ft/trigger.snippet` and
  `snippets/ft/trigger/description.snippet`
- UltiSnips: `UltiSnips/ft.snippets`, `UltiSnips/ft_*.snippets` and
  `UltiSnips/ft/*`
- VSCode: files listed in `contributes.snippets` of `package.json`, such as the
  ones of [friendly-snippets](https://github.com/rafamadriz/friendly-snippets)

For snippets in all filetypes, use `_` in snipMate and `all` in UltiSnips and
VSCode instead of the filetype. Language identifiers of VSCode that differ from
the filetype, such as `shellscript`, are converted.

If several have the same trigger, UltiSnips comes first, then snipMate, then
VSCode. The priority of snipMate snippets is -1000 as in UltiSnips, and the one
of VSCode snippets is -2000.

The following syntax is supported:

- Tabstops: `$1`, `${1:default}` (defaults can be nested) and `$0`
- Mirrors: other occurrences of the same tabstop, updated as you type
- Substitutions in UltiSnips: `${1/pattern/replacement/options}` and
  `${VISUAL/pattern/replacement/options}`
- Substitutions in VSCode, such as `${1/(.*)/${1:/upcase}/}` and
  `${TM_FILENAME/\..*$//}`
- Choices in UltiSnips and VSCode: `${1|first,second|}`, chosen by typing their number
- Regular expression triggers in UltiSnips (option `r`)
- Vim expressions: `` `strftime("%Y")` `` in snipMate and
  `` `!v strftime("%Y")` `` in UltiSnips
- Variables in VSCode, such as `$TM_FILENAME` and `$CURRENT_YEAR`. The workspace
  is the current directory.
- Python code in UltiSnips: `` `!p snip.rv = t[1].upper()` `` and `global !p`
- Selected text: `${VISUAL}` and `${VISUAL:default}`, or `$TM_SELECTED_TEXT` in
  VSCode

To use the selected text, select text in Visual mode, call
`denoppets#cut_selection()`, and expand a snippet. Blockwise selections are not
supported.

The following is not supported:

- Substitutions in snipMate
- Variables in VSCode for comments, random values, milliseconds, the name of the
  timezone, the cursor number, and the current line and word. Snippets with them
  are not loaded.
- `.code-snippets` files of VSCode
- Shell code, `context` and actions in UltiSnips. Snippets with them are not
  loaded.
- `clearsnippets` and options other than `b`, `i`, `r` and `w` in UltiSnips.
  They are ignored.

### Python code

Python code in snippets runs in the editor, and so do substitutions and regular
expression triggers, because they use the regular expressions of Python. They
need Vim with `+python3`, or Neovim with
[pynvim](https://github.com/neovim/pynvim). Check it with
`:echo has("python3")`. Without it, these snippets are not loaded.

## License

[MIT](LICENSE)
