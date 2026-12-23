"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");
const F = require("../lib/flashcards");
const { loadAll, ROOT } = require("../lib/load-node");

const registry = loadAll();

test("every word file loads and passes the checks", () => {
  assert.ok(registry.cards.length > 0);
  const errors = F.validateCards(registry.cards, registry.lessons);
  assert.deepEqual(errors, [], errors.join("\n"));
});

test("every file in words/ is listed in words/list.js", () => {
  const onDisk = fs.readdirSync(path.join(ROOT, "words")).filter((f) => f.endsWith(".js") && f !== "list.js").sort();
  assert.deepEqual(Array.from(registry.files).sort(), onDisk);
});

test("all five categories have cards", () => {
  Object.keys(F.CATEGORIES).forEach((cat) => {
    assert.ok(registry.cards.some((c) => F.hasCategory(c, cat)), cat);
  });
});

test("spacing and speech settings files load", () => {
  const s = F.mergeSpacing(registry.spacingSettings);
  assert.ok(Array.isArray(s.intervalsDays) && s.intervalsDays.length > 1);
  assert.ok(s.intervalsDays.every((n, i) => typeof n === "number" && n >= 0 && (i === 0 || n >= s.intervalsDays[i - 1])));
  assert.ok(s.sessionSize > 0);
  assert.equal(registry.speechSettings.lang, "es-ES");
});

test("every card has a multiple choice set of 4", () => {
  const random = F.makeRandom(9);
  registry.cards.forEach((card) => {
    ["en-es", "es-en"].forEach((dir) => {
      const options = F.choicesFor(card, registry.cards, dir, random, 4);
      assert.equal(options.length, 4, F.cardId(card) + " " + dir);
      const right = options.filter((o) => F.checkAnswer(card, dir, o).correct);
      assert.equal(right.length, 1, F.cardId(card) + " " + dir + ": " + options.join(" | "));
    });
  });
});

test("every card's own answers check as right", () => {
  registry.cards.forEach((card) => {
    F.asList(card.es).forEach((a) => assert.equal(F.checkAnswer(card, "en-es", a).result, "right", a));
    F.asList(card.en).forEach((a) => assert.equal(F.checkAnswer(card, "es-en", a).result, "right", a));
  });
});

test("the page loads only files that exist", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 3);
  refs.forEach((r) => assert.ok(fs.existsSync(path.join(ROOT, r)), r));
  execFileSync(process.execPath, ["--check", path.join(ROOT, "app.js")]);
});

test("command line: validate, pick and check work", () => {
  const cli = path.join(ROOT, "cli.js");
  assert.match(execFileSync(process.execPath, [cli, "validate"], { encoding: "utf8" }), /look fine/);
  const pick = execFileSync(process.execPath, [cli, "pick", "--count", "3", "--seed", "5", "--mode", "choice"], { encoding: "utf8" });
  assert.equal(pick.split("\n").filter((l) => /^\d+\. \[/.test(l)).length, 3);
  const good = spawnSync(process.execPath, [cli, "check", "la playa", "en-es", "la playa"], { encoding: "utf8" });
  assert.equal(good.status, 0);
  assert.match(good.stdout, /^RIGHT/);
  const bad = spawnSync(process.execPath, [cli, "check", "la playa", "en-es", "el playa"], { encoding: "utf8" });
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /^ARTICLE/);
});
