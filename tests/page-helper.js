"use strict";
// Opens index.html in jsdom (a browser simulator), with stand-ins for the parts
// of a browser that jsdom lacks: saved storage, speech, the clipboard and downloads.
const path = require("path");
const { JSDOM, ResourceLoader, VirtualConsole } = require("jsdom");
const F = require("../lib/flashcards");
const { loadAll, ROOT } = require("../lib/load-node");

const registry = loadAll();

class TestLoader extends ResourceLoader {
  constructor(opts) { super(); this.opts = opts; }
  fetch(url, options) {
    const name = url.slice(url.indexOf(ROOT) + ROOT.length + 1);
    if (this.opts.missing && this.opts.missing.includes(name)) return Promise.reject(new Error("not found"));
    if (this.opts.replace && this.opts.replace[name] !== undefined) return Promise.resolve(Buffer.from(this.opts.replace[name]));
    return super.fetch(url, options);
  }
}

function fakeStorage(initial, failWrites) {
  const data = new Map(Object.entries(initial || {}));
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { if (failWrites) throw new Error("quota exceeded"); data.set(k, String(v)); },
    removeItem: (k) => data.delete(k)
  };
}

async function openPage(opts = {}) {
  const spoken = [];
  const voiceListeners = [];
  const downloads = [];
  const copied = [];
  const state = { confirm: true, execCommand: true };
  const storage = opts.storage === false ? null : fakeStorage(opts.saved, opts.failWrites);
  const virtualConsole = new VirtualConsole();
  const dom = await JSDOM.fromFile(path.join(ROOT, "index.html"), {
    runScripts: "dangerously",
    resources: new TestLoader(opts),
    virtualConsole,
    beforeParse(window) {
      if (storage) Object.defineProperty(window, "localStorage", { value: storage, configurable: true });
      if (opts.speech !== false) {
        window.speechSynthesis = {
          getVoices: () => [{ name: "Samantha", lang: "en-US" }, { name: "Jorge", lang: "es-ES" }, { name: "Mónica", lang: "es-ES" }],
          speak: (u) => spoken.push(u),
          cancel: () => {},
          addEventListener: (type, fn) => voiceListeners.push(fn)
        };
        window.SpeechSynthesisUtterance = function (text) { this.text = text; };
      }
      window.confirm = () => state.confirm;
      window.HTMLElement.prototype.scrollIntoView = () => {};
      window.document.execCommand = () => state.execCommand;
      if (opts.clipboard !== false) {
        Object.defineProperty(window.navigator, "clipboard", {
          value: { writeText: (t) => (opts.clipboard === "fail" ? Promise.reject(new Error("denied")) : (copied.push(t), Promise.resolve())) },
          configurable: true
        });
      }
      window.URL.createObjectURL = (blob) => { downloads.push(blob); return "blob:test"; };
      window.URL.revokeObjectURL = () => {};
      window.HTMLAnchorElement.prototype.click = function () { downloads.push(this.download); };
    }
  });
  const window = dom.window;
  const document = window.document;
  await waitFor(() => document.getElementById("summary").textContent !== "" || !document.getElementById("problems").hidden && opts.expectProblem);
  return { dom, window, document, $: (id) => document.getElementById(id), spoken, voiceListeners, downloads, copied, state, storage };
}

function waitFor(check, ms = 4000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    (function poll() {
      let ok = false;
      try { ok = check(); } catch (e) { ok = false; }
      if (ok) return resolve();
      if (Date.now() - start > ms) return reject(new Error("timed out waiting"));
      setTimeout(poll, 20);
    })();
  });
}

// The card on screen, worked out from the prompt and the direction.
function cardsOnScreen(page) {
  const prompt = page.$("prompt").textContent;
  const dir = page.$("direction-label").textContent.startsWith("Say it") ? "en-es" : "es-en";
  return { dir, cards: registry.cards.filter((c) => F.promptFor(c, dir) === prompt) };
}

function rightAnswer(page) {
  const { dir, cards } = cardsOnScreen(page);
  return F.answersFor(cards[0], dir)[0];
}

function choiceButtons(page) { return Array.from(page.$("choices").children); }

function isRightOption(page, text) {
  const { dir, cards } = cardsOnScreen(page);
  return cards.some((c) => F.checkAnswer(c, dir, text).result === "right");
}

function click(page, id) { page.$(id).click(); }

function setRound(page, { direction = "en-es", mode = "choice", size = 3, categories, lessons } = {}) {
  page.$("direction").value = direction;
  page.$("mode").value = mode;
  page.$("size").value = String(size);
  if (categories) page.document.querySelectorAll("input[name=category]").forEach((b) => { b.checked = categories.includes(b.value); });
  if (lessons) page.document.querySelectorAll("input[name=lesson]").forEach((b) => { b.checked = lessons.includes(b.value); });
}

function key(page, k) {
  page.document.dispatchEvent(new page.window.KeyboardEvent("keydown", { key: k, bubbles: true }));
}

function submitTyping(page, text) {
  page.$("answer").value = text;
  page.$("typing").dispatchEvent(new page.window.Event("submit", { cancelable: true, bubbles: true }));
}

module.exports = { openPage, waitFor, registry, rightAnswer, choiceButtons, isRightOption, click, setRound, key, submitTyping, F };
