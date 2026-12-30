" Calls a function in pythonx/denoppets_snippet.py, which takes and returns JSON
function! denoppets#python#call(name, request) abort
  " Python in Neovim cannot read local variables
  let g:denoppets#python#_request = a:request
  python3 import vim, denoppets_snippet
  return py3eval(printf(
        \ 'denoppets_snippet.%s(vim.eval("g:denoppets#python#_request"))', a:name))
endfunction
