" Runs pythonx/denoppets_snippet.py in the Python of the editor
function! denoppets#python#evaluate(request) abort
  " Python in Neovim cannot read local variables
  let g:denoppets#python#_request = a:request
  python3 import vim, denoppets_snippet
  return py3eval('denoppets_snippet.evaluate(vim.eval("g:denoppets#python#_request"))')
endfunction
