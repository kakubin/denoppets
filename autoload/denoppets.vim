let s:script = expand('<sfile>:p:h:h') .. '/denops/denoppets/main.ts'
let s:mapped = v:false

" denops.vim discovers plugins in 'runtimepath' when it starts, so this only
" matters when denoppets is added to 'runtimepath' after that.
function! denoppets#enable() abort
  if !exists('g:loaded_denops') || denops#server#status() !=# 'running'
    return
  endif

  if !denops#plugin#is_loaded('denoppets')
    call denops#plugin#load('denoppets', s:script)
  endif
endfunction

let g:denoppets#key_map = {
      \ 'expand': '<C-e>',
      \ 'forward': '<C-b>',
      \ 'backward': '<C-z>',
      \ 'edit': '<C-d>'}

function! denoppets#register_key_map(new_key_map) abort
  let l:mapped = s:mapped
  if l:mapped
    call s:unmap()
  endif
  call extend(g:denoppets#key_map, a:new_key_map)
  if l:mapped
    call denoppets#_map()
  endif
endfunction

" The functions below return whether they could expand or jump

function! denoppets#expand_snippet() abort
  return s:request('expandSnippet')
endfunction

function! denoppets#jump_forwards() abort
  return s:request('jumpForwards')
endfunction

function! denoppets#jump_backwards() abort
  return s:request('jumpBackwards')
endfunction

function! denoppets#can_expand_snippet() abort
  return s:request('canExpandSnippet')
endfunction

function! denoppets#can_jump_forwards() abort
  return s:request('canJumpForwards')
endfunction

function! denoppets#can_jump_backwards() abort
  return s:request('canJumpBackwards')
endfunction

function! s:request(method) abort
  if denops#server#status() !=# 'running' || !denops#plugin#is_loaded('denoppets')
    return v:false
  endif
  return denops#request('denoppets', a:method, [])
endfunction

let s:actions = {
      \ 'expand': function('denoppets#expand_snippet'),
      \ 'forward': function('denoppets#jump_forwards'),
      \ 'backward': function('denoppets#jump_backwards'),
      \ }

function! denoppets#_map() abort
  for l:action in keys(s:actions)
    let l:key = g:denoppets#key_map[l:action]
    for l:map in ['inoremap', 'snoremap']
      execute printf('%s <silent> %s <Cmd>call denoppets#_press(%s, %s)<CR>',
            \ l:map, l:key, string(l:action),
            \ string(substitute(l:key, '<', '<lt>', 'g')))
    endfor
  endfor
  let s:mapped = v:true
endfunction

function! s:unmap() abort
  for l:action in keys(s:actions)
    execute 'silent! iunmap' g:denoppets#key_map[l:action]
    execute 'silent! sunmap' g:denoppets#key_map[l:action]
  endfor
endfunction

" Falls back to the original behavior of the key
function! denoppets#_press(action, key) abort
  if !s:actions[a:action]()
    let l:key = substitute(a:key, '<[^<>]\+>', '\=eval("\"\\" .. submatch(0) .. "\"")', 'g')
    call feedkeys(l:key, 'ni')
  endif
endfunction

function! denoppets#_context() abort
  let l:line = getline('.')
  let l:col = col('.') - 1
  return {
        \ 'bufnr': bufnr('%'),
        \ 'lnum': line('.'),
        \ 'lineCount': line('$'),
        \ 'before': strpart(l:line, 0, l:col),
        \ 'after': strpart(l:line, l:col),
        \ 'expandtab': &expandtab ? v:true : v:false,
        \ 'shiftwidth': shiftwidth(),
        \ }
endfunction

function! denoppets#_replace(first, last, lines) abort
  let l:old = a:last - a:first + 1
  let l:new = len(a:lines)
  if l:new > l:old
    call append(a:last, a:lines[l:old :])
  elseif l:new < l:old
    call deletebufline('%', a:first + l:new, a:last)
  endif
  call setline(a:first, a:lines[: min([l:old, l:new]) - 1])
endfunction

" Selects from start to end (exclusive), given as [lnum, col].
" Starts Insert mode instead if the range is empty.
function! denoppets#_move(start, end) abort
  let l:mode = mode()
  if a:start == a:end && l:mode ==# 'i'
    if pumvisible()
      " Stop the completion without leaving Insert mode, because autocommands
      " for InsertLeave may remove the indent before the cursor
      call feedkeys(printf("\<C-x>\<C-z>\<Cmd>call cursor(%s)\<CR>",
            \ string(a:start)), 'ni')
    else
      call cursor(a:start)
    endif
    return
  endif
  call feedkeys(printf("%s\<Cmd>call denoppets#_select(%s, %s)\<CR>",
        \ l:mode ==# 'n' ? '' : "\<Esc>", string(a:start), string(a:end)), 'ni')
endfunction

function! denoppets#_select(start, end) abort
  call cursor(a:start)
  if a:start == a:end
    call feedkeys(a:start[1] > strlen(getline(a:start[0])) ? 'A' : 'i', 'ni')
    return
  endif

  normal! v
  if &selection ==# 'exclusive'
    call cursor(a:end)
  elseif a:end[1] > 1
    let l:before = strpart(getline(a:end[0]), 0, a:end[1] - 1)
    call cursor(a:end[0], match(l:before, '.$') + 1)
  else
    " The range ends with a line break
    call cursor(a:end[0] - 1, 1)
    normal! $
  endif
  " It is already Select mode if 'selectmode' contains cmd
  if mode() ==# 'v'
    call feedkeys("\<C-g>", 'ni')
  endif
endfunction
