#!/usr/bin/env node
/*
 * Command-line flashcards, using the same word files as the page.
 *
 *   node cli.js quiz                 practise in the terminal
 *   node cli.js pick [options]       print questions (for Claude to quiz you in chat)
 *   node cli.js check ID DIRECTION "answer"   check one answer
 *   node cli.js list [options]       list cards
 *   node cli.js validate             check the word files
 *
 * Options: --category noun,verb  --lesson lesson-2  --direction en-es|es-en|mixed
 *          --mode choice|typing|mixed  --count 10  --seed 42  --skip id1,id2
 */
"use strict";
const readline = require("readline");
const F = require("./lib/flashcards");
const { loadAll } = require("./lib/load-node");

// Where output goes. Tests swap these out.
let out = (text) => console.log(text);
let err = (text) => console.error(text);

function parseArgs(argv) {
  const opts = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) opts[key] = true;
      else { opts[key] = next; i++; }
    } else opts._.push(a);
  }
  return opts;
}

function list(v) { return v && v !== true ? String(v).split(",").map((s) => s.trim()).filter(Boolean) : []; }

function pickCards(registry, opts) {
  const skip = new Set(list(opts.skip));
  const random = F.makeRandom(opts.seed);
  const pool = F.filterCards(registry.cards, { categories: list(opts.category), lessons: list(opts.lesson) })
    .filter((c) => !skip.has(F.cardId(c)));
  const count = parseInt(opts.count, 10) || 10;
  return { random, cards: F.shuffle(pool, random).slice(0, count) };
}

function chooseDirection(opts, random) {
  const d = opts.direction || "mixed";
  if (d === "mixed") return random() < 0.5 ? "en-es" : "es-en";
  if (!F.DIRECTIONS[d]) throw new Error("Unknown direction \"" + d + "\". Use en-es, es-en or mixed.");
  return d;
}

function chooseMode(opts, random) {
  const m = opts.mode || "typing";
  if (m === "mixed") return random() < 0.5 ? "choice" : "typing";
  if (m !== "choice" && m !== "typing") throw new Error("Unknown mode \"" + m + "\". Use choice, typing or mixed.");
  return m;
}

function findCard(registry, id) {
  const card = registry.cards.find((c) => F.cardId(c) === id);
  if (!card) throw new Error("No card with id \"" + id + "\". Run \"node cli.js list\" to see ids.");
  return card;
}

function describeCheck(card, direction, answer) {
  const r = F.checkAnswer(card, direction, answer);
  const lines = [r.result.toUpperCase() + ": " + r.message];
  if (card.gender) lines.push("Gender: " + (card.gender === "f" ? "feminine" : "masculine"));
  const others = F.answersFor(card, direction).filter((a) => a !== r.expected);
  if (others.length) lines.push("Also accepted: " + others.join(" | "));
  if (card.note) lines.push("Note: " + card.note);
  return { r, text: lines.join("\n") };
}

function cmdPick(registry, opts) {
  const { random, cards } = pickCards(registry, opts);
  cards.forEach((card, i) => {
    const direction = chooseDirection(opts, random);
    const mode = chooseMode(opts, random);
    out((i + 1) + ". [" + F.cardId(card) + "] " + direction + " " + mode + ": " + F.promptFor(card, direction));
    if (mode === "choice") {
      F.choicesFor(card, registry.cards, direction, random, 4).forEach((o, j) => out("     " + "abcd"[j] + ") " + o));
    }
  });
  return 0;
}

function cmdCheck(registry, opts) {
  const [id, direction, ...rest] = opts._.slice(1);
  if (!id || !direction) throw new Error("Usage: node cli.js check ID en-es|es-en \"your answer\"");
  if (!F.DIRECTIONS[direction]) throw new Error("Unknown direction \"" + direction + "\". Use en-es or es-en.");
  const card = findCard(registry, id);
  const { r, text } = describeCheck(card, direction, rest.join(" "));
  out(text);
  return r.correct ? 0 : 1;
}

function cmdList(registry, opts) {
  F.filterCards(registry.cards, { categories: list(opts.category), lessons: list(opts.lesson) }).forEach((c) => {
    out(F.cardId(c) + "\t" + F.asList(c.en)[0] + "\t" + F.asList(c.categories).join(",") + "\t" + c.lesson);
  });
  return 0;
}

function cmdValidate(registry) {
  const errors = F.validateCards(registry.cards, registry.lessons);
  if (errors.length) { errors.forEach((e) => err(e)); return 1; }
  out("All " + registry.cards.length + " cards look fine.");
  return 0;
}

async function cmdQuiz(registry, opts, input) {
  const { random, cards } = pickCards(registry, opts);
  const rl = readline.createInterface({ input: input || process.stdin, terminal: false });
  const lines = rl[Symbol.asyncIterator]();
  const ask = async (q) => {
    out(q);
    const next = await lines.next();
    return next.done ? "" : next.value;
  };
  let right = 0;
  const missed = [];
  for (const card of cards) {
    const direction = chooseDirection(opts, random);
    const mode = chooseMode(opts, random);
    out("\n" + F.DIRECTIONS[direction] + ": " + F.promptFor(card, direction));
    let answer;
    if (mode === "choice") {
      const options = F.choicesFor(card, registry.cards, direction, random, 4);
      options.forEach((o, j) => out("  " + (j + 1) + ") " + o));
      const n = parseInt(await ask("Number: "), 10);
      answer = options[n - 1] || "";
    } else {
      answer = await ask("> ");
    }
    const { r, text } = describeCheck(card, direction, answer);
    out(text);
    if (r.correct) right++;
    else missed.push({ direction, prompt: F.promptFor(card, direction), answer, expected: r.expected, result: r.result });
  }
  rl.close();
  out("\n" + right + " of " + cards.length + " right.");
  if (missed.length) out("\n" + F.missedReport(missed, Date.now()));
  return 0;
}

/*
 * Runs one command. argv is the list of words after "node cli.js".
 * options (for tests): root (folder with words/ and settings/), input (stream
 * of answers for quiz), out and err (functions that take a line of text).
 * Gives back the exit code: 0 fine, 1 wrong answer or bad word files, 2 error.
 */
async function main(argv, options = {}) {
  if (options.out) out = options.out;
  if (options.err) err = options.err;
  try {
    return await run(argv, options);
  } catch (e) {
    err("Error: " + e.message);
    return 2;
  }
}

async function run(argv, options) {
  const opts = parseArgs(argv);
  const registry = loadAll(options.root);
  const cmd = opts._[0] || "help";
  if (cmd === "pick") return cmdPick(registry, opts);
  if (cmd === "check") return cmdCheck(registry, opts);
  if (cmd === "list") return cmdList(registry, opts);
  if (cmd === "validate") return cmdValidate(registry);
  if (cmd === "quiz") return cmdQuiz(registry, opts, options.input);
  out("Commands: quiz, pick, check, list, validate. See the top of cli.js or the README.");
  return 0;
}

module.exports = { main, parseArgs };

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
