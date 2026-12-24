# Coding style

How Joseph wants code written and reviewed, in this repo and in his other projects. The first part
holds for any language and is the same in substance as the shared part of
[STYLE.md in echo-house-sim](https://github.com/aaron-p-lehmann/echo-house-sim/blob/main/STYLE.md),
where these rules were first stated; when a shared rule changes, change it in both files. Every
shared rule is one Joseph stated himself, and the link after it goes to where he said it. His
Python rules live only in that file, since this repo has no Python. The last part holds only for
this repo, the Spanish flashcards.

Abbreviations in the links: #11 is
[echo-house-sim issue 11](https://github.com/aaron-p-lehmann/echo-house-sim/issues/11), and PR
numbers are echo-house-sim's pull requests.

## Any language

### Readable first

- Write code Joseph can read, review and change himself: "The goal is so I can read it, both to
  provide you with better reviews and so I can branch and code myself, if necessary."
  ([#11](https://github.com/aaron-p-lehmann/echo-house-sim/issues/11#issuecomment-8044324700))
- No single-letter names, for variables, parameters or attributes. "Letters for variable names are
  almost always a code smell." The one near-exception is an index into an array, "although in that
  case you probably want to be iterating over the iterable directly."
  ([#11](https://github.com/aaron-p-lehmann/echo-house-sim/issues/11#issuecomment-8041843335),
  [#11](https://github.com/aaron-p-lehmann/echo-house-sim/issues/11#issuecomment-8044324700))
- One statement per line. "Definitely disallow a; b." A one-line `if (x) y;` is a judgment call that
  "usually should be split", depending on how complex the condition and the result are; one that
  stays is marked so the linters accept it.
  ([#11](https://github.com/aaron-p-lehmann/echo-house-sim/issues/11#issuecomment-8041843335),
  [PR 14](https://github.com/aaron-p-lehmann/echo-house-sim/pull/14#discussion_r5049229200))
- Lines up to 100 characters.
  ([#11](https://github.com/aaron-p-lehmann/echo-house-sim/issues/11#issuecomment-8041843335))
- Clear function names. Tiny helpers need no doc comment if their name says what they do; larger
  functions have one.
  ([#11](https://github.com/aaron-p-lehmann/echo-house-sim/issues/11#issuecomment-8041843335))
- Be explicit rather than clever: for example, test labels written out on each test file, not
  looked up through a dict-based alias.
  ([PR 3](https://github.com/aaron-p-lehmann/echo-house-sim/pull/3#discussion_r5039135223))
- "Dead code is bad code."
  ([PR 3](https://github.com/aaron-p-lehmann/echo-house-sim/pull/3#discussion_r5039559031))

### Don't repeat yourself

- A fact lives in one place. Don't restate in a comment or a data file what the code or a document
  already says: "Putting it here is a DRY violation and is asking for bitrot." A data file's note
  holds only its name and the document it comes from.
  ([PR 14](https://github.com/aaron-p-lehmann/echo-house-sim/pull/14#discussion_r5049566562))

### Linters and formatters

- Lint the code and the data files with linters, not with tests: "This should not be part of the
  automated tests. We should run a linter on our json and python files."
  ([PR 8](https://github.com/aaron-p-lehmann/echo-house-sim/pull/8#discussion_r5041643638))
- Never turn a check off globally: "Somewhere or other there will almost always be a situation
  where the check would be useful." Allow an exception on the line or block where it applies.
  ([#11](https://github.com/aaron-p-lehmann/echo-house-sim/issues/11#issuecomment-8041843335))
- No autoformatter as a standing tool: "I don't like running autoformatters as a general thing."
  One run to clean up existing code is fine.
  ([#11](https://github.com/aaron-p-lehmann/echo-house-sim/issues/11#issuecomment-8041843335))

### Data files

- Two-space indents.
  ([PR 8](https://github.com/aaron-p-lehmann/echo-house-sim/pull/8#discussion_r5040754040))
- One value goes on one line, even if it has parts, like a coordinate `"at": [4.5, 6]`: splitting
  its x, y and z apart is like splitting a number's whole and decimal parts. A short array isn't
  kept on one line just for being short.
  ([PR 14](https://github.com/aaron-p-lehmann/echo-house-sim/pull/14#discussion_r5049280448),
  [PR 17](https://github.com/aaron-p-lehmann/echo-house-sim/pull/17#discussion_r5049986854))
- Don't bake in what should be passed in when the code runs.
  ([PR 8](https://github.com/aaron-p-lehmann/echo-house-sim/pull/8#discussion_r5040786649))

### Tests

- Test each function on its own, and parametrize tests that differ only in their inputs and
  expected results (Dec 23, echo-house-sim's shared tests task).
- Don't write automated tests of individual settings files. Test how settings files are built in
  general, and check a file when it's loaded for use, raising a clear error then (Dec 24).
- Name each test so it says what it checks.
  ([PR 3](https://github.com/aaron-p-lehmann/echo-house-sim/pull/3#discussion_r5039607201))
- Keep the test suite small enough to follow: it "shouldn't be so complex that it needs 1000
  tests."
  ([echo-house-sim issue 12](https://github.com/aaron-p-lehmann/echo-house-sim/issues/12))
- Tests must pass, with line coverage of at least 90%, before a pull request can merge (Dec 23).

### Pull requests and issues

- Open a draft pull request as soon as work starts on a branch, so Joseph can follow the changes
  (Dec 24).
- One concern per pull request ("New PR for the readability cleanup", "Yes make the package PR"),
  and separate commits for separate changes in one pull request.
  ([PR 8](https://github.com/aaron-p-lehmann/echo-house-sim/pull/8#discussion_r5047670891),
  [PR 14](https://github.com/aaron-p-lehmann/echo-house-sim/pull/14#discussion_r5049432782),
  [#11](https://github.com/aaron-p-lehmann/echo-house-sim/issues/11#issuecomment-8043730851))
- Ask design questions as replies on the pull request, so other people and agents working on it
  can follow the conversation (Dec 24).
- When a review comment needs a code change: reply first with what will change, then push, then
  reply again (Dec 24).
- Future work goes into the issue tracker, not TODO comments: "you should make issues, rather than
  TODOs."
  ([PR 3](https://github.com/aaron-p-lehmann/echo-house-sim/pull/3#issuecomment-8012183372))
- In a public repo, commits carry a placeholder email, never Joseph's real address.

## This repo only (the Spanish flashcards)

Joseph hasn't reviewed this part yet. Each line says what it rests on: **(repo)** means it's what
the repo does today, **(suggested)** means it's a proposal drawn from the shared rules above. Until
he confirms them, treat them as proposals, not his rules.

### JavaScript

- The page runs by opening `index.html`: no server, no build step, nothing to install. Only the
  tests and the command line need Node.js. **(repo)**
- Types are written as JSDoc comments (`/** @param {Card} card */`) and checked with the TypeScript
  compiler (`tsc --checkJs --noEmit`) as part of `npm test`. Plain JavaScript, not TypeScript, so
  there is still no build step. Not set up yet.
  ([PR 3](https://github.com/aaron-p-lehmann/spanish-flashcards/pull/3#discussion_r5050650575))
- Every file runs in strict mode (`"use strict"`). **(repo)**
- Declare names with `const`, or `let` when they change; never `var`. The browsers and Node versions
  this repo supports all have both. **(suggested)**
- Give a required module a full, plain name and reach its parts through it:
  `const flashcards = require("../lib/flashcards")`, then `flashcards.checkAnswer(...)`. Not a
  one-letter name like `F`, and not pulling names out with `const { loadAll } = require(...)`, which
  reads as an undefined variable until you scroll to the top (the same reason as his Python import
  rule). **(suggested)**
- Lint with ESLint at 100 characters, with one statement per line (`max-statements-per-line`). No
  Prettier. Not set up yet. **(suggested)**
- Single-letter names are out, whatever a linter allows or misses: "Single letter names are bad, I
  don't care what the linter thinks."
  ([PR 3](https://github.com/aaron-p-lehmann/spanish-flashcards/pull/3#discussion_r5050631412))

### Word and settings files

- Word and settings files are `.js`, not `.json`, because browsers won't let a page opened from a
  file read JSON. They hold data only: one `FLASHCARDS.add(...)`, `FLASHCARDS.spacing(...)` or
  `FLASHCARDS.speech(...)` call, with no logic. **(repo)**
- The card format is described once, in the README's "Adding cards" section. A word file's note
  holds only its lesson's name and where its words come from (the lesson and date), per the DRY
  rule above. **(suggested)**
- A card is one value, so it goes on one line. **(suggested)** Open question: a card often runs past
  100 characters, so either cards may run long (with a line-level exception the linter accepts) or
  long cards split one field per line.
- Each lesson's new words go in a new word file, listed in `words/list.js`. **(repo)**
- Things a person may want to tune, like review spacing and the voice, live in `settings/`, not in
  the code. **(repo)**
- Word files are checked when they load: the page lists problems at the top, and
  `node cli.js validate` prints them. **(repo)**

### Tests

- `npm test` runs Node's built-in test runner, with jsdom so the page can be tested without a
  browser. **(repo)**
- Coverage must be at least 90% for lines, branches and functions, each counted separately, with
  word files, settings files and the tests themselves left out. This is stricter than the shared
  rule, which counts lines only. **(repo)**
- The tests run on every push and pull request, and `main` needs them to pass before a merge.
  **(repo)**
