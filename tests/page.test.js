"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const H = require("./page-helper");
const { F, registry } = H;

const PROGRESS = "spanish-flashcards-progress-v1";
const CHOICES = "spanish-flashcards-choices-v1";

function progressOf(page) { return JSON.parse(page.storage.getItem(PROGRESS) || "{}"); }

test("the page loads every file and shows the start screen", async () => {
  const page = await H.openPage();
  assert.match(page.$("summary").textContent, new RegExp("^" + registry.cards.length + " cards, 0 learned"));
  assert.equal(page.$("problems").hidden, true, page.$("problems").textContent);
  assert.equal(page.document.querySelectorAll("input[name=category]").length, 5);
  assert.equal(page.document.querySelectorAll("input[name=lesson]").length, Object.keys(registry.lessons).length);
  assert.match(page.$("learned-list").textContent, /None yet/);
  page.window.close();
});

test("a multiple choice round: wrong, learned, right by keyboard, then the missed list", async () => {
  const page = await H.openPage();
  H.setRound(page, { direction: "en-es", mode: "choice", size: 3 });
  H.click(page, "start");
  assert.equal(page.$("quiz").hidden, false);
  assert.equal(page.$("hear").hidden, true, "no Spanish shown yet");

  // First card: pick a wrong option.
  const wrong = H.choiceButtons(page).find((b) => !H.isRightOption(page, b.dataset.option));
  wrong.click();
  assert.equal(page.$("result").className, "wrong-text");
  assert.match(page.$("result").textContent, /come back in a few cards/);
  assert.ok(wrong.classList.contains("picked-wrong"));
  assert.equal(H.choiceButtons(page).filter((b) => b.classList.contains("right")).length, 1);
  assert.match(page.$("position").textContent, /of 4/, "missed card added back");
  wrong.click(); // a second answer is ignored
  assert.match(page.$("position").textContent, /of 4/);

  // Mark it learned: it stops coming back this round.
  H.click(page, "learned");
  assert.equal(page.$("learned").disabled, true);
  assert.match(page.$("summary").textContent, /1 learned/);
  assert.match(page.$("position").textContent, /of 3/);
  H.click(page, "next");

  // The rest: answer right with number keys, move on with Enter.
  while (!page.$("quiz").hidden) {
    const i = H.choiceButtons(page).findIndex((b) => H.isRightOption(page, b.dataset.option));
    H.key(page, String(i + 1));
    assert.ok(/right-text|close-text/.test(page.$("result").className), page.$("result").textContent);
    page.$("next").blur();
    H.key(page, "Enter");
  }
  assert.equal(page.$("done").hidden, false);
  assert.match(page.$("score").textContent, /2 right out of 3 answers/);
  assert.match(page.$("missed").value, /I missed/);
  assert.equal(Object.values(progressOf(page)).filter((e) => e.learned).length, 1);

  H.click(page, "copy-missed");
  await H.waitFor(() => page.$("copy-note").textContent === "Copied.");
  assert.match(page.copied[0], /I missed/);

  // Unmark the learned card.
  page.$("learned-list").querySelector("button").click();
  assert.match(page.$("summary").textContent, /0 learned/);

  H.click(page, "again");
  assert.equal(page.$("setup").hidden, false);
  assert.equal(JSON.parse(page.storage.getItem(CHOICES)).size, 3, "choices remembered");
  page.window.close();
});

test("typing: Spanish to English, accent keys, nearly right and article answers", async () => {
  const page = await H.openPage();
  H.setRound(page, { direction: "es-en", mode: "typing", size: 1 });
  H.click(page, "start");
  assert.equal(page.$("typing").hidden, false);
  assert.equal(page.$("accent-keys").hidden, true);
  assert.equal(page.$("hear").hidden, false);
  H.submitTyping(page, H.rightAnswer(page));
  assert.equal(page.$("result").className, "right-text");
  H.key(page, "x"); // other keys do nothing
  page.$("next").blur();
  H.key(page, "Enter");
  assert.equal(page.$("done").hidden, false);
  H.click(page, "again");

  // English to Spanish, nouns only, so the article check comes up.
  H.setRound(page, { direction: "en-es", mode: "typing", size: 2, categories: ["noun"] });
  H.click(page, "start");
  assert.equal(page.$("accent-keys").hidden, false);
  const answer = H.rightAnswer(page);
  H.submitTyping(page, answer.split(" ").slice(1).join(" "));
  assert.equal(page.$("result").className, "wrong-text");
  assert.match(page.$("result").textContent, /article/);
  assert.match(page.$("note").textContent, /^(Feminine|Masculine)\./);
  H.click(page, "next");

  // The accent buttons type at the cursor.
  const input = page.$("answer");
  input.value = "ca";
  input.setSelectionRange(2, 2);
  const keys = Array.from(page.$("accent-keys").children);
  assert.equal(keys.length, 9);
  keys.find((b) => b.textContent === "ñ").click();
  assert.equal(input.value, "cañ");
  H.submitTyping(page, F.stripAccents(H.rightAnswer(page)));
  assert.ok(/right-text|close-text/.test(page.$("result").className));
  H.click(page, "stop");
  assert.equal(page.$("done").hidden, false);
  page.window.close();
});

test("cards with other accepted answers say so, and nearly right answers show the accent fix", async () => {
  const page = await H.openPage();
  const lesson = registry.cards.find((c) => F.cardId(c) === "la vecina").lesson;
  // Round of every lesson-2 noun, typed, so "the neighbour" comes up.
  H.setRound(page, { direction: "en-es", mode: "typing", size: 100, categories: ["noun"], lessons: [lesson] });
  H.click(page, "start");
  let sawAlso = false;
  while (!page.$("quiz").hidden) {
    const a = H.rightAnswer(page);
    H.submitTyping(page, F.stripAccents(a));
    if (/Also right/.test(page.$("note").textContent)) sawAlso = true;
    H.click(page, "next");
  }
  assert.ok(sawAlso);
  page.window.close();
});

test("mixed directions and answer types", async () => {
  const page = await H.openPage();
  H.setRound(page, { direction: "mixed", mode: "mixed", size: 12 });
  H.click(page, "start");
  const seen = new Set();
  while (!page.$("quiz").hidden) {
    const choice = page.$("typing").hidden;
    seen.add(choice ? "choice" : "typing");
    if (choice) H.choiceButtons(page)[0].click(); else H.submitTyping(page, "no sé");
    H.click(page, "next");
  }
  assert.deepEqual([...seen].sort(), ["choice", "typing"]);
  page.window.close();
});

test("Hear it speaks with a Spain voice from the settings", async () => {
  const page = await H.openPage();
  page.voiceListeners.forEach((fn) => fn());
  H.setRound(page, { direction: "es-en", mode: "choice", size: 1 });
  H.click(page, "start");
  H.click(page, "hear");
  assert.equal(page.spoken.length, 1);
  assert.equal(page.spoken[0].voice.name, "Mónica");
  assert.equal(page.spoken[0].lang, "es-ES");
  assert.equal(page.spoken[0].rate, 0.9);
  page.window.close();
});

test("without speech the Hear it button stays hidden", async () => {
  const page = await H.openPage({ speech: false });
  H.setRound(page, { direction: "es-en", mode: "choice", size: 1 });
  H.click(page, "start");
  assert.equal(page.$("hear").hidden, true);
  H.choiceButtons(page)[0].click();
  assert.equal(page.$("hear").hidden, true);
  H.click(page, "hear");
  page.window.close();
});

test("copying falls back when the clipboard is refused", async () => {
  const page = await H.openPage({ clipboard: "fail" });
  H.setRound(page, { size: 1 });
  H.click(page, "start");
  H.click(page, "stop");
  H.click(page, "copy-missed");
  await H.waitFor(() => page.$("copy-note").textContent !== "");
  assert.equal(page.$("copy-note").textContent, "Copied.");
  page.window.close();

  const page2 = await H.openPage({ clipboard: false });
  page2.state.execCommand = false;
  H.setRound(page2, { size: 1 });
  H.click(page2, "start");
  H.click(page2, "stop");
  H.click(page2, "copy-missed");
  assert.match(page2.$("copy-note").textContent, /Command\+C/);
  page2.state.execCommand = () => { throw new Error("no"); };
  page2.document.execCommand = () => { throw new Error("no"); };
  H.click(page2, "copy-missed");
  assert.match(page2.$("copy-note").textContent, /Command\+C/);
  assert.match(page2.$("missed").value, /No missed cards/);
  page2.window.close();
});

test("progress saves to a file, loads back, and clears", async () => {
  const page = await H.openPage();
  H.setRound(page, { size: 1 });
  H.click(page, "start");
  H.click(page, "learned");
  H.click(page, "stop");
  H.click(page, "save-progress");
  assert.equal(page.downloads.length, 2);
  assert.match(page.downloads[1], /^spanish-flashcards-progress-\d{4}-\d\d-\d\d\.json$/);
  assert.match(page.$("progress-note").textContent, /Saved/);
  const saved = F.exportProgress(progressOf(page));

  page.state.confirm = false;
  H.click(page, "reset-progress");
  assert.match(page.$("summary").textContent, /1 learned/);
  page.state.confirm = true;
  H.click(page, "reset-progress");
  assert.match(page.$("summary").textContent, /0 learned/);

  async function load(text, name) {
    const input = page.$("load-progress");
    const file = new page.window.File([text], name, { type: "application/json" });
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    page.$("progress-note").textContent = "";
    input.dispatchEvent(new page.window.Event("change"));
    await H.waitFor(() => page.$("progress-note").textContent !== "");
  }
  await load(saved, "progress.json");
  assert.match(page.$("progress-note").textContent, /Loaded progress from progress\.json/);
  assert.match(page.$("summary").textContent, /1 learned/);
  await load("nonsense", "bad.json");
  assert.match(page.$("progress-note").textContent, /isn't valid JSON/);

  Object.defineProperty(page.$("load-progress"), "files", { value: [], configurable: true });
  page.$("load-progress").dispatchEvent(new page.window.Event("change"));
  page.window.close();
});

test("starting with nothing to practise explains why", async () => {
  const allLearned = {};
  registry.cards.forEach((c) => F.setLearned(allLearned, F.cardId(c), true, Date.now()));
  const page = await H.openPage({ saved: { [PROGRESS]: JSON.stringify(allLearned), [CHOICES]: JSON.stringify({ categories: ["verb"], lessons: ["lesson-1"], direction: "es-en", mode: "typing", size: 7 }) } });
  assert.equal(page.$("direction").value, "es-en");
  assert.equal(page.$("size").value, "7");
  assert.deepEqual(Array.from(page.document.querySelectorAll("input[name=category]:checked")).map((b) => b.value), ["verb"]);
  H.click(page, "start");
  assert.match(page.$("start-note").textContent, /all be marked learned/);
  page.document.querySelectorAll("input[name=category]").forEach((b) => { b.checked = false; });
  H.click(page, "start");
  assert.match(page.$("start-note").textContent, /at least one category/);
  page.window.close();
});

test("problems with the browser or the files are listed at the top", async () => {
  const noStorage = await H.openPage({ storage: false });
  assert.match(noStorage.$("problems").textContent, /won't keep progress/);
  noStorage.window.close();

  const fullStorage = await H.openPage({ failWrites: true });
  H.setRound(fullStorage, { size: 2 });
  H.click(fullStorage, "start");
  H.choiceButtons(fullStorage)[0].click();
  H.click(fullStorage, "next");
  H.choiceButtons(fullStorage)[0].click();
  assert.equal((fullStorage.$("problems").textContent.match(/Couldn't save progress/g) || []).length, 1);
  fullStorage.window.close();

  const broken = await H.openPage({
    missing: ["words/lucia-dec-22.js", "settings/speech.js"],
    replace: {
      "settings/spacing.js": "// empty",
      "words/lesson-1-ar-verbs.js": "FLASHCARDS.add({ lesson: 'lesson-1', name: 'One', cards: [{ es: 'casa', en: 'house', categories: ['noun'], gender: 'f' }] });",
      "words/lesson-2-ser-estar.js": "FLASHCARDS.add({ oops"
    },
    expectProblem: true
  });
  await H.waitFor(() => /speech\.js didn't load/.test(broken.$("problems").textContent));
  const text = broken.$("problems").textContent;
  assert.match(text, /Couldn't load words\/lucia-dec-22\.js/);
  assert.match(text, /spacing\.js didn't load/);
  assert.match(text, /should start with its article/);
  assert.match(text, /line \d+: .*Unexpected/);
  broken.window.close();
});
