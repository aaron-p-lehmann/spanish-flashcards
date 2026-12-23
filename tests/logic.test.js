"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../lib/flashcards");

const playa = { es: "la playa", en: "the beach", categories: ["noun"], gender: "f", lesson: "x" };
const esta = { es: "está", en: ["he/she is (estar)", "he is", "she is"], categories: ["verb"], lesson: "x" };
const vecina = { es: ["la vecina", "el vecino"], en: ["the neighbour", "the neighbor"], categories: ["noun"], gender: "f", lesson: "x" };
const hablar = { es: "hablar", en: ["to speak", "to talk"], categories: ["verb"], lesson: "x" };
const soy = { es: "soy", en: ["I am (ser)", "I am"], categories: ["verb"], lesson: "x" };
const estoy = { es: "estoy", en: ["I am (estar)", "I am"], categories: ["verb"], lesson: "x" };
const muy = { es: "muy", en: "very", categories: ["adverb"], lesson: "x" };
const pan = { es: "el pan", en: "the bread", categories: ["noun"], gender: "m", lesson: "x" };
const pollo = { es: "el pollo", en: "the chicken", categories: ["noun"], gender: "m", lesson: "x" };
const deck = [playa, esta, vecina, hablar, soy, estoy, muy, pan, pollo];

test("Spanish answers: exact, case and punctuation don't matter", () => {
  assert.equal(F.checkAnswer(playa, "en-es", "la playa").result, "right");
  assert.equal(F.checkAnswer(playa, "en-es", "  La Playa! ").result, "right");
  const q = { es: "¿De dónde eres?", en: "Where are you from?", categories: ["phrase"] };
  assert.equal(F.checkAnswer(q, "en-es", "de dónde eres").result, "right");
});

test("missing accents count as right but say so", () => {
  const r = F.checkAnswer(esta, "en-es", "esta");
  assert.equal(r.result, "accent");
  assert.equal(r.correct, true);
  assert.match(r.message, /está/);
  assert.equal(F.checkAnswer({ es: "el niño", en: "the boy", categories: ["noun"], gender: "m" }, "en-es", "el nino").result, "accent");
});

test("nouns need the right article", () => {
  const missing = F.checkAnswer(playa, "en-es", "playa");
  assert.equal(missing.result, "article");
  assert.equal(missing.correct, false);
  assert.match(missing.message, /need their article/);
  const wrong = F.checkAnswer(playa, "en-es", "el playa");
  assert.equal(wrong.result, "article");
  assert.match(wrong.message, /feminine/);
  assert.equal(F.checkAnswer(playa, "en-es", "el plaza").result, "wrong");
});

test("other accepted Spanish forms count", () => {
  assert.equal(F.checkAnswer(vecina, "en-es", "el vecino").result, "right");
});

test("English answers ignore 'the', 'to', brackets and contractions", () => {
  assert.equal(F.checkAnswer(playa, "es-en", "beach").result, "right");
  assert.equal(F.checkAnswer(hablar, "es-en", "talk").result, "right");
  assert.equal(F.checkAnswer(estoy, "es-en", "I'm").result, "right");
  assert.equal(F.checkAnswer(esta, "es-en", "she is").result, "right");
  assert.equal(F.checkAnswer(esta, "es-en", "they are").result, "wrong");
  assert.equal(F.checkAnswer(vecina, "es-en", "neighbor").result, "right");
  assert.equal(F.checkAnswer(playa, "es-en", "").result, "wrong");
});

test("multiple choice has the answer once, no look-alikes, and the wrong article for nouns", () => {
  const random = F.makeRandom(1);
  for (let i = 0; i < 20; i++) {
    const options = F.choicesFor(playa, deck, "en-es", random, 4);
    assert.equal(options.length, 4);
    assert.equal(options.filter((o) => o === "la playa").length, 1);
    assert.ok(options.includes("el playa"));
    assert.equal(new Set(options).size, 4);
  }
  const forSoy = F.choicesFor(soy, deck, "es-en", F.makeRandom(2), 4);
  assert.equal(forSoy.filter((o) => F.normalizeEnglish(o) === "i am").length, 1, "only one 'I am' option");
});

test("multiple choice answers check correctly", () => {
  const options = F.choicesFor(pan, deck, "en-es", F.makeRandom(3), 4);
  const results = options.map((o) => F.checkAnswer(pan, "en-es", o).result);
  assert.equal(results.filter((r) => r === "right").length, 1);
});

test("spaced review: right answers wait longer, wrong ones come straight back", () => {
  const progress = {};
  const now = 1000000;
  const spacing = { intervalsDays: [0, 1, 3] };
  F.recordAnswer(progress, "a", true, now, spacing);
  assert.equal(progress.a.box, 1);
  assert.equal(progress.a.due, now + F.DAY);
  F.recordAnswer(progress, "a", true, now, spacing);
  F.recordAnswer(progress, "a", true, now, spacing);
  assert.equal(progress.a.box, 2, "stops at the last box");
  F.recordAnswer(progress, "a", false, now, spacing);
  assert.equal(progress.a.box, 0);
  assert.equal(progress.a.due, now);
  assert.equal(progress.a.right, 3);
  assert.equal(progress.a.wrong, 1);
});

test("a round puts due cards first and leaves learned cards out", () => {
  const now = 50 * F.DAY;
  const progress = {};
  F.recordAnswer(progress, "la playa", true, now - 2 * F.DAY, { intervalsDays: [0, 1] }); // due 1 day ago
  F.recordAnswer(progress, "muy", true, now, { intervalsDays: [0, 5] }); // not due
  F.setLearned(progress, "el pan", true, now);
  const round = F.buildSession(deck, progress, { size: 3, now, random: F.makeRandom(4), spacing: {} });
  const ids = round.map(F.cardId);
  assert.ok(ids.includes("la playa"));
  assert.ok(!ids.includes("el pan"));
  assert.ok(!ids.includes("muy"), "new cards come before not-yet-due ones");
  const all = F.buildSession(deck, progress, { size: 100, now, spacing: {} }).map(F.cardId);
  assert.equal(all.length, deck.length - 1);
  assert.ok(!all.includes("el pan"));
});

test("learned cards come back now and then only when learned review is on", () => {
  const now = 100 * F.DAY;
  const progress = {};
  F.setLearned(progress, "el pan", true, now - 40 * F.DAY);
  const on = { learnedReview: { enabled: true, afterDays: 30, maxShare: 0.1 } };
  assert.ok(F.buildSession(deck, progress, { now, spacing: on }).map(F.cardId).includes("el pan"));
  assert.ok(!F.buildSession(deck, progress, { now, spacing: {} }).map(F.cardId).includes("el pan"));
  F.setLearned(progress, "el pollo", true, now - 5 * F.DAY);
  assert.ok(!F.buildSession(deck, progress, { now, spacing: on }).map(F.cardId).includes("el pollo"), "too recent");
});

test("filters by category and lesson; a card in two categories shows in both", () => {
  const two = { es: "un poco", en: "a little", categories: ["adverb", "phrase"], lesson: "y" };
  const cards = deck.concat([two]);
  assert.ok(F.filterCards(cards, { categories: ["phrase"] }).includes(two));
  assert.ok(F.filterCards(cards, { categories: ["adverb"] }).includes(two));
  assert.deepEqual(F.filterCards(cards, { lessons: ["y"] }), [two]);
});

test("progress saves to a file and loads back", () => {
  const progress = {};
  F.setLearned(progress, "la playa", true, 5);
  const text = F.exportProgress(progress, 0);
  assert.deepEqual(F.importProgress(text), progress);
  assert.throws(() => F.importProgress("not json"), /valid JSON/);
  assert.throws(() => F.importProgress("{\"x\":1}"), /saved progress file/);
});

test("voice picking prefers named voices, then Spain, then any Spanish", () => {
  const voices = [
    { name: "Samantha", lang: "en-US" },
    { name: "Paulina", lang: "es-MX" },
    { name: "Jorge", lang: "es-ES" },
    { name: "Mónica", lang: "es-ES" }
  ];
  assert.equal(F.pickVoice(voices, { lang: "es-ES", preferredVoices: ["Mónica"] }).name, "Mónica");
  assert.equal(F.pickVoice(voices, { lang: "es-ES", preferredVoices: [] }).name, "Jorge");
  assert.equal(F.pickVoice([voices[0], voices[1]], { lang: "es-ES" }).name, "Paulina");
  assert.equal(F.pickVoice([voices[0]], {}), null);
  assert.equal(F.pickVoice([{ name: "Monica", lang: "es_ES" }], { lang: "es-ES" }).name, "Monica");
});

test("missed cards report lists each miss", () => {
  const text = F.missedReport([{ direction: "en-es", prompt: "the beach", answer: "el playa", expected: "la playa", result: "article" }], 0);
  assert.match(text, /English → Spanish: "the beach"\. I answered "el playa", the answer is "la playa" \(article\)/);
  assert.equal(F.missedReport([]), "No missed cards yet.");
});

test("validation catches mistakes in word files", () => {
  const bad = [
    { es: "playa", en: "beach", categories: ["noun"], gender: "f", lesson: "x" },
    { es: "la casa", en: "house", categories: ["noun"], gender: "m", lesson: "x" },
    { es: "rojo", en: "red", categories: ["colour"], lesson: "x" },
    { es: "rojo", en: "red", categories: ["adjective"], lesson: "x" },
    { es: "azul", categories: ["adjective"], lesson: "x", colour: true },
    { es: "verde", en: "green", categories: ["adjective"], lesson: "nope" }
  ];
  const errors = F.validateCards(bad, { x: "X" }).join("\n");
  assert.match(errors, /should start with its article/);
  assert.match(errors, /doesn't match the article/);
  assert.match(errors, /unknown category "colour"/);
  assert.match(errors, /same id/);
  assert.match(errors, /missing "en"/);
  assert.match(errors, /unknown field "colour"/);
  assert.match(errors, /lesson "nope" has no name/);
});

test("a missed card comes back a few cards later, a limited number of times", () => {
  const queue = ["a", "b", "c", "d", "e"].map((x) => ({ card: { es: x } }));
  const spacing = { missedComesBackAfter: 2, missedRepeatsPerRound: 2 };
  assert.equal(F.requeueMissed(queue, 0, spacing), true);
  assert.deepEqual(queue.map((q) => q.card.es), ["a", "b", "c", "a", "d", "e"]);
  assert.equal(F.requeueMissed(queue, 3, spacing), true);
  assert.equal(queue[6].card.es, "a");
  assert.equal(F.requeueMissed(queue, 6, spacing), false, "already back twice");
  assert.equal(queue.length, 7);
});

test("defaults and edge cases", () => {
  const reg = F.makeRegistry();
  reg.add({ lesson: "z" });
  reg.add({ lesson: "z", file: "f.js", cards: [{ es: "sí", en: "yes", categories: ["phrase"] }] });
  assert.equal(reg.cards[0]._file, "f.js");
  assert.equal(reg.cards[0].lesson, "z");
  assert.equal(typeof F.makeRandom(0)(), "number");
  assert.equal(F.shuffle([1, 2, 3]).length, 3);
  assert.equal(F.choicesFor(playa, deck, "en-es").length, 4);
  assert.deepEqual(F.mergeSpacing().intervalsDays, F.DEFAULT_SPACING.intervalsDays);
  const p = {};
  F.setLearned(p, "x", true, 1);
  F.setLearned(p, "x", false, 2);
  assert.equal(p.x.learned, false);
  assert.equal(p.x.learnedAt, undefined);
  assert.equal(F.filterCards(deck).length, deck.length);
  assert.equal(F.buildSession(deck, {}).length, deck.length);
  assert.equal(F.pickVoice(), null);
  assert.match(F.missedReport([{ direction: "es-en", prompt: "muy", expected: "very" }], 0), /I answered ""/);
  const noArticleAlt = { es: ["la tele", "televisión"], en: "the TV", categories: ["noun"], gender: "f" };
  assert.equal(F.checkAnswer(noArticleAlt, "en-es", "el tele").result, "article");
  assert.equal(F.checkAnswer(noArticleAlt, "en-es", "radio").result, "wrong");
});

test("validation catches empty values, spacing, categories, lessons and gender", () => {
  const cards = [
    { en: "x", categories: [], lesson: "x" },
    { es: " hola", en: "", categories: ["phrase", "phrase"] },
    { es: "rojo", en: "red", categories: ["adjective"], gender: "m", lesson: "x" },
    { es: "el sol", en: "the sun", categories: ["noun"], gender: "n", lesson: "x" },
    { es: "sol", en: ["sun", 5], categories: ["noun"], lesson: "x" }
  ];
  const errors = F.validateCards(cards).join("\n");
  assert.match(errors, /card 1 \(\?\): missing "es"/);
  assert.match(errors, /needs at least one category/);
  assert.match(errors, /spaces at the start or end/);
  assert.match(errors, /empty or non-text value/);
  assert.match(errors, /a category is listed twice/);
  assert.match(errors, /no lesson/);
  assert.match(errors, /only nouns take "gender"/);
  assert.match(errors, /nouns need "gender": "m" or "f"/);
});
