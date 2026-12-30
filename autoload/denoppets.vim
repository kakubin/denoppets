let s:script = expand('<sfile>:p:h:h') .. '/denops/denoppets/main.ts'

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

let s:selection = v:null

" Cuts the selected text and starts Insert mode. The next snippet uses the text
" for ${VISUAL}. Call this in Visual mode with a <Cmd> mapping.
function! denoppets#cut_selection() abort
  let l:mode = mode()
  if l:mode !=# 'v' && l:mode !=# 'V'
    return v:false
  endif

  let l:lines = getregion(getpos('v'), getpos('.'), {'type': l:mode})
  let l:indent = matchstr(getline(min([line('v'), line('.')])), '^\s*')
  let s:selection = {'mode': l:mode, 'lines': l:lines, 'indent': l:indent}

  let l:keys = '"_c'
  if l:mode ==# 'V'
    let l:keys ..= printf("\<Cmd>call denoppets#_set_line(%s)\<CR>", string(l:indent))
  endif
  call feedkeys(l:keys, 'ni')
  return v:true
endfunction

function! denoppets#_set_line(text) abort
  call setline('.', a:text)
  call cursor(line('.'), strlen(a:text) + 1)
endfunction

function! denoppets#_clear_selection() abort
  let s:selection = v:null
endfunction

function! s:request(method) abort
  if denops#server#status() !=# 'running' || !denops#plugin#is_loaded('denoppets')
    return v:false
  endif
  return denops#request('denoppets', a:method, [])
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
        \ 'tabstop': &tabstop,
        \ 'selection': s:selection,
        \ 'completing': complete_info(['mode']).mode !=# '' ? v:true : v:false,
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
  for l:i in range(min([l:old, l:new]))
    " Leave unchanged lines alone, especially while completing in one of them
    if getline(a:first + l:i) !=# a:lines[l:i]
      call setline(a:first + l:i, a:lines[l:i])
    endif
  endfor
endfunction

" Watches the input in the buffer, or stops watching if it is 0
function! denoppets#_watch(bufnr) abort
  augroup denoppets-watch
    autocmd!
    if a:bufnr
      " InsertLeavePre is for input that is followed by <Esc> too quickly for
      " TextChangedI
      execute printf('autocmd TextChangedI,TextChangedP,CompleteDone,InsertLeavePre'
            \ .. ' <buffer=%d> call s:request("updateMirrors")', a:bufnr)
    endif
  augroup END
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
