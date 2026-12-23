"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Readable } = require("stream");
const cli = require("../cli");

async function run(args, options = {}) {
  const lines = [];
  const errors = [];
  const code = await cli.main(args, Object.assign({ out: (t) => lines.push(t), err: (t) => errors.push(t) }, options));
  return { code, out: lines.join("\n"), err: errors.join("\n") };
}

test("help, list and validate", async () => {
  assert.match((await run([])).out, /Commands: quiz, pick, check, list, validate/);
  const list = await run(["list", "--category", "noun", "--lesson", "lesson-2"]);
  assert.equal(list.code, 0);
  assert.match(list.out, /^la playa\tthe beach\tnoun\tlesson-2$/m);
  assert.doesNotMatch(list.out, /\tverb\t/);
  const ok = await run(["validate"]);
  assert.equal(ok.code, 0);
  assert.match(ok.out, /look fine/);
});

test("validate reports bad word files", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "flashcards-"));
  fs.mkdirSync(path.join(root, "words"));
  fs.mkdirSync(path.join(root, "settings"));
  fs.writeFileSync(path.join(root, "words", "list.js"), "FLASHCARDS.wordFiles(['bad.js']);");
  fs.writeFileSync(path.join(root, "words", "bad.js"), "FLASHCARDS.add({ lesson: 'x', name: 'X', cards: [{ es: 'casa', en: 'house', categories: ['noun'] }] });");
  fs.writeFileSync(path.join(root, "settings", "spacing.js"), "FLASHCARDS.spacing({});");
  fs.writeFileSync(path.join(root, "settings", "speech.js"), "FLASHCARDS.speech({});");
  const r = await run(["validate"], { root });
  assert.equal(r.code, 1);
  assert.match(r.err, /bad\.js, card 1 \(casa\): nouns need "gender"/);
  fs.rmSync(root, { recursive: true, force: true });
});

test("pick prints questions in each mode", async () => {
  const typing = await run(["pick", "--count", "2", "--seed", "1", "--direction", "es-en", "--mode", "typing"]);
  assert.equal(typing.out.split("\n").length, 2);
  assert.match(typing.out, /^1\. \[.+\] es-en typing: /);
  const choice = await run(["pick", "--count", "1", "--seed", "1", "--mode", "choice", "--skip", "la playa"]);
  assert.match(choice.out, /a\) .*\n.*b\) .*\n.*c\) .*\n.*d\) /);
  const mixed = await run(["pick", "--count", "20", "--seed", "2", "--mode", "mixed", "--direction", "mixed"]);
  assert.match(mixed.out, /en-es/);
  assert.match(mixed.out, /es-en/);
  assert.match(mixed.out, / choice: /);
  assert.match(mixed.out, / typing: /);
  const defaults = await run(["pick", "--seed", "3"]);
  assert.equal(defaults.out.split("\n").length, 10);
});

test("pick and check refuse bad options with a clear error", async () => {
  let r = await run(["pick", "--direction", "sideways"]);
  assert.equal(r.code, 2);
  assert.match(r.err, /Unknown direction "sideways"/);
  r = await run(["pick", "--mode", "shouting"]);
  assert.match(r.err, /Unknown mode "shouting"/);
  r = await run(["check", "la playa"]);
  assert.match(r.err, /Usage: node cli\.js check/);
  r = await run(["check", "la playa", "up-down", "x"]);
  assert.match(r.err, /Unknown direction "up-down"/);
  r = await run(["check", "nope", "en-es", "x"]);
  assert.match(r.err, /No card with id "nope"/);
});

test("check explains right, nearly right and wrong answers", async () => {
  let r = await run(["check", "la playa", "en-es", "la", "playa"]);
  assert.equal(r.code, 0);
  assert.match(r.out, /^RIGHT/);
  assert.match(r.out, /Gender: feminine/);
  r = await run(["check", "la vecina", "en-es", "el vecino"]);
  assert.match(r.out, /Also accepted: la vecina/);
  r = await run(["check", "el pan", "en-es", "pan"]);
  assert.equal(r.code, 1);
  assert.match(r.out, /Gender: masculine/);
  r = await run(["check", "está", "en-es", "esta"]);
  assert.match(r.out, /^ACCENT/);
  assert.match(r.out, /Note: Accent on the á/);
  r = await run(["check", "hablar", "es-en", "to", "talk"]);
  assert.match(r.out, /^RIGHT/);
});

test("quiz asks questions, checks answers and lists misses", async () => {
  const input = Readable.from(["1\n", "2\n", "nada\n", "también\n"]);
  const r = await run(["quiz", "--count", "4", "--seed", "4", "--mode", "mixed", "--direction", "en-es"], { input });
  assert.equal(r.code, 0);
  assert.match(r.out, /of 4 right\./);
  assert.match(r.out, /Number: |> /);
  const empty = await run(["quiz", "--count", "1", "--seed", "4", "--mode", "choice"], { input: Readable.from([]) });
  assert.match(empty.out, /0 of 1 right\./);
  assert.match(empty.out, /I missed/);
  const perfect = await run(["quiz", "--count", "1", "--seed", "5", "--mode", "typing", "--direction", "es-en", "--category", "noun", "--lesson", "lesson-2"], {
    input: Readable.from(["xx\n"])
  });
  assert.match(perfect.out, /0 of 1 right/);
});

test("parseArgs reads flags with and without values", () => {
  assert.deepEqual(cli.parseArgs(["pick", "--count", "3", "--verbose", "--seed", "1"]), { _: ["pick"], count: "3", verbose: true, seed: "1" });
  assert.deepEqual(cli.parseArgs(["--last"]), { _: [], last: true });
});
