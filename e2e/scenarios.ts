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
        expected: ["i", "  def foo|(arg)", "    ", "  end # name"],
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
      expected: ["i", "def foo(arg)", "  ", "end # name", "hi|"],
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
