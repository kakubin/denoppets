" Runs scenarios in a real editor. See editor_test.ts for the caller.
"
" $E2E_INPUT is a JSON file of scenarios, and $E2E_OUTPUT receives the results.

set nocompatible nomore noswapfile hidden shortmess+=I
let s:root = expand('<sfile>:p:h:h')
let &runtimepath = join([$DENOPS_PATH, s:root, s:root .. '/e2e/fixtures', $VIMRUNTIME], ',')

let s:input = json_decode(join(readfile($E2E_INPUT), "\n"))
let &selection = s:input.selection
let s:output = {'mappings': [], 'results': []}

augroup e2e
augroup END

function! s:finish(error) abort
  let s:output.error = a:error
  let s:output.messages = execute('messages')
  call writefile([json_encode(s:output)], $E2E_OUTPUT)
  qall!
endfunction

function! s:start(...) abort
  let s:output.mappings = filter(
        \ split(execute('map') .. execute('map!'), "\n"), 'v:val =~# "denoppets"')

  " The mappings in the README
  inoremap <C-e> <Cmd>call denoppets#expand_snippet()<CR>
  xnoremap <C-e> <Cmd>call denoppets#cut_selection()<CR>
  inoremap <C-b> <Cmd>call denoppets#jump_forwards()<CR>
  snoremap <C-b> <Cmd>call denoppets#jump_forwards()<CR>
  inoremap <C-z> <Cmd>call denoppets#jump_backwards()<CR>
  snoremap <C-z> <Cmd>call denoppets#jump_backwards()<CR>

  call s:next_scenario()
endfunction

function! s:next_scenario() abort
  if empty(s:input.scenarios)
    return s:finish('')
  endif

  let s:scenario = remove(s:input.scenarios, 0)
  let s:actual = []
  autocmd! e2e
  call feedkeys("\<C-\>\<C-n>", 'n')
  call timer_start(10, function('s:prepare'))
endfunction

" :normal cannot leave Insert mode from a timer, so wait for the keys above
function! s:prepare(timer) abort
  if mode() !=# 'n'
    call timer_start(10, function('s:prepare'))
    return
  endif

  enew!
  setlocal expandtab shiftwidth=2 noautoindent completeopt=menuone
  setlocal filetype=e2e
  call setline(1, s:scenario.lines)
  for l:command in s:scenario.commands
    execute l:command
  endfor
  call s:next_step()
endfunction

function! s:next_step() abort
  if len(s:actual) == len(s:scenario.steps)
    call add(s:output.results, s:actual)
    return s:next_scenario()
  endif

  let l:keys = s:scenario.steps[len(s:actual)].keys
  call feedkeys(eval('"' .. substitute(escape(l:keys, '\"'), '<', '\\<', 'g') .. '"'), 't')
  let s:matched = 0
  let s:deadline = reltime()
  call timer_start(20, function('s:check'))
endfunction

" Waits until the state is the expected one twice in a row
function! s:check(timer) abort
  let l:state = s:state()
  let s:matched = l:state ==# s:scenario.steps[len(s:actual)].expected ? s:matched + 1 : 0
  " Pyodide is downloaded and started when it is used for the first time
  if s:matched < 2 && reltimefloat(reltime(s:deadline)) < 20.0
    call timer_start(20, function('s:check'))
    return
  endif

  call add(s:actual, l:state)
  if s:matched < 2
    " The rest of the steps depends on this one
    call add(s:output.results, s:actual)
    return s:next_scenario()
  endif
  call s:next_step()
endfunction

" Returns the mode and the buffer, with | at the cursor in Insert mode, and
" [ and ] around the selection in Select mode
function! s:state() abort
  let l:mode = mode()
  let l:lines = getline(1, '$')
  if l:mode ==# 'i'
    call s:insert(l:lines, getpos('.')[1:2], '|')
  elseif l:mode ==# 's'
    let [l:start, l:end] = [getpos('v')[1:2], getpos('.')[1:2]]
    if &selection !=# 'exclusive'
      let l:end[1] += strlen(matchstr(l:lines[l:end[0] - 1], '.', l:end[1] - 1))
    endif
    call s:insert(l:lines, l:end, ']')
    call s:insert(l:lines, l:start, '[')
  endif
  return [l:mode] + l:lines
endfunction

function! s:insert(lines, position, marker) abort
  let [l:lnum, l:col] = a:position
  let l:line = a:lines[l:lnum - 1]
  let a:lines[l:lnum - 1] = strpart(l:line, 0, l:col - 1) .. a:marker .. strpart(l:line, l:col - 1)
endfunction

autocmd User DenopsPluginPost:denoppets call timer_start(0, function('s:start'))
" Wait a little, because the cause is reported after this event
autocmd User DenopsPluginFail:denoppets
      \ call timer_start(500, {-> s:finish('Failed to load denoppets')})
execute 'source' fnameescape($DENOPS_PATH .. '/plugin/denops.vim')
