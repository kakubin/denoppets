export type Step = {
  /** Keys in the notation of Vim, such as `<C-e>` */
  keys: string;
  /**
   * The mode and lines, with `|` at the cursor in Insert mode, and `[` and `]`
   * around the selection in Select mode
   */
  expected: [mode: string, ...lines: string[]];
};

export type Scenario = {
  name: string;
  lines?: string[];
  /** Ex commands to run before the steps */
  commands?: string[];
  steps: Step[];
};

const stripOnInsertLeave =
  "autocmd e2e InsertLeave * silent! keeppatterns %s/\\s\\+$//e";

const source = ["def a", "  foo do", "    bar", "  end", "end"];

const wrapped = (selected: string): [string, ...string[]] => [
  "s",
  "def a",
  `  if ${selected}`,
  "    foo do",
  "      bar",
  "    end",
  "  end",
  "end",
];

export const scenarios = (selection: string): Scenario[] => [
  {
    name: "expands and jumps between tabstops",
    steps: [
      {
        keys: "i  def<C-e>",
        expected: ["s", "  def [name](arg)", "    ", "  end # name"],
      },
      {
        keys: "foo",
        expected: ["i", "  def foo|(arg)", "    ", "  end # foo"],
      },
      {
        keys: "<C-b>",
        expected: ["s", "  def foo([arg])", "    ", "  end # foo"],
      },
      {
        keys: "<C-z>",
        expected: ["s", "  def [foo](arg)", "    ", "  end # foo"],
      },
      {
        keys: "<C-b><C-b>x",
        expected: ["i", "  def foo(arg)", "    x|", "  end # foo"],
      },
    ],
  },
  {
    name: "expands UltiSnips snippets",
    steps: [
      { keys: "iset2<C-e>", expected: ["s", "[{}] = {}"] },
      { keys: "a<C-b>", expected: ["i", "a = a|"] },
      { keys: "<CR>expr2<C-e>", expected: ["i", "a = a", "X`3|"] },
    ],
  },
  {
    name: "expands VSCode snippets",
    steps: [
      {
        keys: "i  vsfor<C-e>",
        expected: [
          "s",
          "  for (const [item] of items) { // item",
          "    ",
          "  }",
        ],
      },
      {
        keys: "x<C-b><C-b>",
        expected: ["i", "  for (const x of items) { // x", "    |", "  }"],
      },
      {
        keys: "vsall<C-e>",
        expected: [
          "s",
          "  for (const x of items) { // x",
          "    [1.let|2.const] `a`",
          "  }",
        ],
      },
      {
        keys: "2",
        expected: [
          "i",
          "  for (const x of items) { // x",
          "    const| `a`",
          "  }",
        ],
      },
    ],
  },
  {
    name: "expands variables of VSCode",
    commands: ["file foo.bar.e2e"],
    steps: [
      { keys: "ivsvar<C-e>", expected: ["s", "foo.bar 1 none [name] name"] },
      { keys: "x", expected: ["i", "foo.bar 1 none x| x"] },
      {
        keys: "<Esc>V<C-e>vsvar<C-e>",
        expected: ["s", "foo.bar 1 foo.bar 1 none x x [name] name"],
      },
    ],
  },
  {
    name: "converts mirrors of VSCode while typing",
    commands: ["file foo.state.e2e"],
    steps: [
      { keys: "ivsstate<C-e>", expected: ["s", "[[state], setState] = FOO"] },
      { keys: "a", expected: ["i", "[a|, setA] = FOO"] },
      { keys: "b<C-b>", expected: ["i", "[ab, setAb] = FOO|"] },
    ],
  },
  {
    name: "expands dates of VSCode",
    steps: [{
      keys: "ivsdate<C-e><Cmd>s/\\d/0/g<CR><Esc>",
      expected: ["n", "0000-00-00T00:00:00"],
    }],
  },
  {
    name: "prefers snipMate to VSCode",
    steps: [{ keys: "iset<C-e>", expected: ["s", "x = [x]; x"] }],
  },
  {
    name: "chooses a snippet allowed at the position",
    steps: [
      { keys: "ipos<C-e>", expected: ["i", "UltiSnips|"] },
      { keys: " pos<C-e>", expected: ["i", "UltiSnips snipMate|"] },
      { keys: "in<C-e>", expected: ["i", "UltiSnips snipMate!|"] },
    ],
  },
  {
    name: "runs Python code while typing",
    steps: [
      { keys: "ipymirror<C-e>", expected: ["s", "[name] = NAME!; 4"] },
      { keys: "f", expected: ["i", "f| = F!; short"] },
      { keys: "oo", expected: ["i", "foo| = FOO!; 3"] },
    ],
  },
  {
    name: "runs Python code in the default of a tabstop",
    steps: [
      { keys: "ipydefault<C-e>", expected: ["s", "[e2e]-e2e"] },
      { keys: "x", expected: ["i", "x|-x"] },
    ],
  },
  {
    name: "inserts lines from Python code with the indent",
    steps: [
      {
        keys: "i  pylines<C-e>",
        expected: ["i", "  {", "    a", "    b", "  }|"],
      },
    ],
  },
  {
    name: "goes on after an error in Python code",
    steps: [{ keys: "ipyerror<C-e>", expected: ["i", "ab2|"] }],
  },
  {
    name: "expands regular expression triggers",
    steps: [
      { keys: "ix = foo.twice<C-e>", expected: ["i", "x = foo * 2|"] },
      { keys: "px<C-e>", expected: ["i", "x = foo * 2 pixels|"] },
      { keys: "li<C-e>", expected: ["i", "x = foo * 2 pixelsli|"] },
      { keys: "<CR>li<C-e>", expected: ["i", "x = foo * 2 pixelsli", "- |"] },
    ],
  },
  {
    name: "chooses by number",
    steps: [
      {
        keys: "ichoice<C-e>",
        expected: [
          "s",
          "1.red|2.dark blue: [1.red|2.dark blue]; 1.red|2.dark blue",
        ],
      },
      { keys: "2", expected: ["i", "dark blue: dark blue|; dark blue"] },
      { keys: "1", expected: ["i", "dark blue1: dark blue1|; dark blue1"] },
      {
        keys: "<C-b>",
        expected: ["s", "dark blue1: dark blue1; [dark blue1]"],
      },
    ],
  },
  {
    name: "converts mirrors while typing",
    steps: [
      { keys: "iacc<C-e>", expected: ["s", "setName([name]) // name"] },
      { keys: "f", expected: ["i", "setF(f|) // f"] },
      { keys: "oo", expected: ["i", "setFoo(foo|) // foo"] },
      { keys: "<BS><BS><BS>", expected: ["i", "set(|)"] },
    ],
  },
  {
    name: "updates mirrors around the cursor while typing",
    steps: [
      { keys: "iset<C-e>", expected: ["s", "x = [x]; x"] },
      { keys: "あ", expected: ["i", "あ = あ|; あ"] },
      { keys: "b", expected: ["i", "あb = あb|; あb"] },
      { keys: "<Left>c", expected: ["i", "あcb = あc|b; あcb"] },
      { keys: "<BS><BS>", expected: ["i", "b = |b; b"] },
    ],
  },
  {
    name: "updates mirrors with multiple lines",
    steps: [
      {
        keys: "idef<C-e>a",
        expected: ["i", "def a|(arg)", "  ", "end # a"],
      },
      {
        keys: "<CR>",
        expected: ["i", "def a", "|(arg)", "  ", "end # a", ""],
      },
      {
        keys: "b",
        expected: ["i", "def a", "b|(arg)", "  ", "end # a", "b"],
      },
      {
        keys: "<BS><BS>",
        expected: ["i", "def a|(arg)", "  ", "end # a"],
      },
    ],
  },
  {
    name: "updates mirrors in other lines during completion",
    lines: ["", "foobar"],
    steps: [
      {
        keys: "idef<C-e>foo<C-x><C-n>",
        expected: ["i", "def foobar|(arg)", "  ", "end # foobar", "foobar"],
      },
      {
        keys: "<C-p>",
        expected: ["i", "def foo|(arg)", "  ", "end # foo", "foobar"],
      },
    ],
  },
  {
    name: "waits for the end of completion to update mirrors before the cursor",
    lines: ["", "foobar"],
    steps: [
      {
        keys: "iset<C-e>foo",
        expected: ["i", "foo = foo|; foo", "foobar"],
      },
      {
        keys: "<C-x><C-n><C-n>",
        expected: ["i", "foo = foobar|; foo", "foobar"],
      },
      {
        keys: "<C-y>",
        expected: ["i", "foobar = foobar|; foobar", "foobar"],
      },
    ],
  },
  {
    name: "undoes the input and mirrors at once",
    steps: [
      { keys: "iset<C-e>", expected: ["s", "x = [x]; x"] },
      { keys: "foo", expected: ["i", "foo = foo|; foo"] },
      { keys: "<Esc>u", expected: ["n", "x = x; x"] },
    ],
  },
  {
    name: "expands a snippet in a tabstop of another one",
    steps: [
      {
        keys: "idef<C-e>foo<C-b>pair<C-e>",
        expected: ["s", "def foo(<[あ], x y>)", "  ", "end # foo"],
      },
      {
        keys: "う<C-b>",
        expected: ["s", "def foo(<う, [x y]>)", "  ", "end # foo"],
      },
      {
        keys: "<C-b>",
        expected: ["s", "def foo(<う, x [y]>)", "  ", "end # foo"],
      },
      {
        keys: "Q<C-b>",
        expected: ["i", "def foo(<う, x Q>|)", "  ", "end # foo"],
      },
      {
        keys: "<C-b>",
        expected: ["i", "def foo(<う, x Q>)", "  |", "end # foo"],
      },
    ],
  },
  {
    name: "evaluates expressions and handles keys typed right after a jump",
    steps: [{ keys: "iexpr<C-e>k<C-b>!", expected: ["i", "k-kZ!|"] }],
  },
  {
    name: "does nothing without a trigger",
    steps: [{ keys: "iundef<C-e><C-b><C-z>", expected: ["i", "undef|"] }],
  },
  {
    name: "jumps after checking whether it is possible",
    steps: [{
      keys: "idef<C-e>foo<Cmd>call denoppets#can_jump_forwards()<CR><C-b>",
      expected: ["s", "def foo([arg])", "  ", "end # foo"],
    }],
  },
  {
    name: "does not jump from outside of the snippet",
    steps: [{
      keys: "idef<C-e>foo<Esc>Gohi<C-b>",
      expected: ["i", "def foo(arg)", "  ", "end # foo", "hi|"],
    }],
  },
  {
    name: "expands while the completion menu is open",
    steps: [
      {
        keys: "idef d<C-x><C-n><C-e>",
        expected: ["s", "def def [name](arg)", "  ", "end # name"],
      },
      {
        keys: "a<C-b><C-b>",
        expected: ["i", "def def a(arg)", "  |", "end # a"],
      },
    ],
  },
  {
    name: "keeps jumping when trailing whitespace is removed",
    commands: [stripOnInsertLeave],
    steps: [
      {
        keys: "ibeg<C-e>",
        expected: ["s", "begin", "", "rescue [StandardError] => e", "end"],
      },
      {
        keys: "<C-b>",
        expected: ["s", "begin", "  ", "rescue StandardError => [e]", "end"],
      },
      {
        keys: "<C-b>",
        expected: ["i", "begin", "  |", "rescue StandardError => e", "end"],
      },
    ],
  },
  {
    name: "keeps the indent of $0 while the completion menu is open",
    commands: [stripOnInsertLeave],
    steps: [{
      keys: "iitem i<C-x><C-n><C-e>",
      expected: ["i", "item it do", "  |", "end"],
    }],
  },
  {
    name: "wraps selected lines",
    lines: source,
    steps: [{ keys: "2GVjj<C-e>wrap<C-e>", expected: wrapped("[cond]") }],
  },
  {
    name: "wraps lines selected upwards",
    lines: source,
    steps: [{ keys: "4GVkk<C-e>wrap<C-e>", expected: wrapped("[cond]") }],
  },
  {
    name: "wraps a characterwise selection",
    lines: source,
    steps: [{
      keys: `2G^vjj^${selection === "exclusive" ? "3l" : "2l"}<C-e>wrap<C-e>`,
      expected: wrapped("[cond]"),
    }],
  },
  {
    name: "uses the selected text only once",
    lines: ["foo"],
    steps: [
      {
        keys: "V<C-e>wrap<C-e><C-b>",
        expected: ["s", "if cond", "  [foo]", "end"],
      },
      {
        keys: "<Esc>Gowrap<C-e><C-b>",
        expected: [
          "s",
          "if cond",
          "  foo",
          "end",
          "if cond",
          "  [none]",
          "end",
        ],
      },
    ],
  },
  {
    name: "ignores blockwise selections",
    lines: ["foo", "bar"],
    steps: [{ keys: "<C-v>j<C-e><Esc>0", expected: ["n", "foo", "bar"] }],
  },
];
