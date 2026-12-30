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

call denoppets#register_key_map({
      \ 'expand': '<C-e>',
      \ 'forward': '<C-b>',
      \ 'backward': '<C-z>',
      \ })
```

## Usage

Type a trigger and press the `expand` key. Then use the `forward` and
`backward` keys to move between tabstops. When there is nothing to expand or
jump to, each key keeps its original behavior.

The following snipMate syntax is supported:

- Tabstops: `$1`, `${1:default}` (defaults can be nested) and `$0`
- Mirrors: other occurrences of the same tabstop, updated when you jump
- Vim expressions: `` `strftime("%Y")` ``

`${VISUAL}` always expands to its default value, and substitutions like
`${1/pat/rep/}` are not supported yet.
