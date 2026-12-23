# Spanish flashcards

Flashcards for Spanish as spoken in Spain, built from my lessons. Plain HTML and
JavaScript: no server, no build step, nothing to install.

## Using it

Open `index.html` in a browser (double-click it). Pick categories and lessons,
a direction (English → Spanish, Spanish → English, or both) and an answer type
(multiple choice, typing, or both), then press Start.

- **Typing:** accents matter, but a missing accent counts as right and shows
  the fix. Nouns need their article (la playa, not playa). The buttons under
  the box type á é í ó ú ñ ü ¿ ¡.
- **Multiple choice:** press 1 to 4, or click. Enter goes to the next card.
- **Hear it:** reads the Spanish aloud with a Spain voice from your computer.
- **Mark as learned:** the card stops coming up. Unmark it under "Learned cards".
- **Spaced review:** cards you get right wait longer before coming back; missed
  cards come back a few cards later and are due again straight away.
- **Missed cards:** at the end of a round, copy the list and paste it to Claude
  to have the mistakes explained.

Progress is kept in the browser. "Save progress to a file" downloads it as a
file you can load back in, in this or another browser.

## Files

| What | Where |
| --- | --- |
| The words | `words/*.js`, listed in `words/list.js` |
| Spaced review settings | `settings/spacing.js` |
| Voice settings | `settings/speech.js` |
| Your progress | Kept in the browser; save it to a file from the page |
| Quiz logic | `lib/flashcards.js` |
| The page | `index.html`, `app.js`, `style.css` |
| Command line | `cli.js` |

The word and settings files are `.js` rather than `.json` because browsers
won't let a page opened from a file read JSON files. They're still just data.

## Adding cards

Add a line to any file in `words/`:

```js
{ es: "la casa", en: "the house", categories: ["noun"], gender: "f" },
```

- `es`, `en`: the Spanish and English. A list (`["the flat", "the apartment"]`)
  shows the first and accepts the rest.
- `categories`: one or more of `noun`, `verb`, `adjective`, `adverb`, `phrase`.
- `gender`: nouns only, `"m"` or `"f"`, matching the article.
- `note`: optional, shown after you answer.

For a new lesson, copy a word file, give it a new `lesson` and `name`, and add
its file name to `words/list.js`. Run `npm test` (or `node cli.js validate`) to
check for mistakes; the page also lists any problems at the top.

## Command line

Needs Node.js. Uses the same word files.

```
node cli.js quiz --count 10 --direction mixed --mode mixed
node cli.js pick --count 5 --category noun,verb
node cli.js check "la playa" en-es "el playa"
node cli.js list --lesson lesson-2
```

`pick` and `check` are there so Claude can quiz me in a chat and explain what
I got wrong.

## Tests

The page itself needs nothing installed. The tests need Node.js 22.8 or newer
and one test-only package, jsdom, which lets the tests run the page without a
browser. Run `npm install` once, then `npm test`.

The tests fail if they cover less than 90% of the code, counting lines,
branches and functions separately (word files, settings files and the tests
themselves don't count). They run on every push and pull request, and `main`
needs them to pass before a merge.
