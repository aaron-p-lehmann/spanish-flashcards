/* The web page. All the quiz rules are in lib/flashcards.js. */
(function () {
  "use strict";
  var F = window.Flashcards;
  var STORE = "spanish-flashcards-progress-v1";
  var SETTINGS_STORE = "spanish-flashcards-choices-v1";
  var registry = F.makeRegistry();
  window.FLASHCARDS = registry;

  var progress = {};
  var cards = [];
  var spacing, speech;
  var round = null;
  var voices = [];

  function $(id) { return document.getElementById(id); }
  function show(id, yes) { $(id).hidden = !yes; }
  function el(tag, text, cls) {
    var e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  }

  var problems = [];
  function problem(text) {
    problems.push(text);
    $("problems").textContent = "Something needs fixing:\n" + problems.join("\n");
    show("problems", true);
  }

  // ---------- loading ----------

  function loadScript(src, done) {
    var s = document.createElement("script");
    s.src = src;
    s.onload = function () { done(null); };
    s.onerror = function () { done(new Error("Couldn't load " + src + ". Check the file exists and the name in words/list.js matches.")); };
    document.body.appendChild(s);
  }

  function loadAll(done) {
    var steps = ["words/list.js"];
    function next(i) {
      if (i >= steps.length) return done();
      var src = steps[i];
      if (src.indexOf("words/") === 0 && src !== "words/list.js") registry.currentFile = src.slice(6);
      try {
        loadScript(src, function (err) {
          registry.currentFile = null;
          if (err) problem(err.message);
          if (src === "words/list.js") {
            registry.files.forEach(function (f) { steps.push("words/" + f); });
            steps.push("settings/spacing.js", "settings/speech.js");
          }
          next(i + 1);
        });
      } catch (e) { problem(src + ": " + e.message); next(i + 1); }
    }
    next(0);
  }

  window.addEventListener("error", function (e) {
    if (e.filename) problem(e.filename.split("/").slice(-2).join("/") + " line " + e.lineno + ": " + e.message);
  });

  // ---------- storage ----------

  function loadProgress() {
    try { progress = JSON.parse(window.localStorage.getItem(STORE) || "{}") || {}; }
    catch (e) {
      problem("This browser won't keep progress for a page opened from a file (" + e.message + "). " +
        "Progress will last until you close the page. Use \"Save progress to a file\" before closing, or try another browser.");
      progress = {};
    }
  }
  function saveProgress() {
    try { window.localStorage.setItem(STORE, JSON.stringify(progress)); }
    catch (e) { if (!saveProgress.warned) { saveProgress.warned = true; problem("Couldn't save progress in this browser: " + e.message); } }
  }
  function saveChoices() {
    var c = readChoices();
    try { window.localStorage.setItem(SETTINGS_STORE, JSON.stringify(c)); } catch (e) { /* not important */ }
  }
  function loadChoices() {
    try { return JSON.parse(window.localStorage.getItem(SETTINGS_STORE) || "null"); } catch (e) { return null; }
  }

  // ---------- setup screen ----------

  function buildSetup() {
    var saved = loadChoices() || {};
    var catBox = $("category-list");
    catBox.innerHTML = "";
    Object.keys(F.CATEGORIES).forEach(function (cat) {
      var count = cards.filter(function (c) { return F.hasCategory(c, cat); }).length;
      var label = el("label");
      var box = el("input");
      box.type = "checkbox"; box.value = cat; box.name = "category";
      box.checked = !saved.categories || saved.categories.indexOf(cat) !== -1;
      label.appendChild(box);
      label.appendChild(document.createTextNode(F.CATEGORIES[cat] + " (" + count + ")"));
      catBox.appendChild(label);
    });
    var lessonBox = $("lesson-list");
    lessonBox.innerHTML = "";
    Object.keys(registry.lessons).forEach(function (id) {
      var count = cards.filter(function (c) { return c.lesson === id; }).length;
      var label = el("label");
      var box = el("input");
      box.type = "checkbox"; box.value = id; box.name = "lesson";
      box.checked = !saved.lessons || saved.lessons.indexOf(id) !== -1;
      label.appendChild(box);
      label.appendChild(document.createTextNode(registry.lessons[id] + " (" + count + ")"));
      lessonBox.appendChild(label);
    });
    if (saved.direction) $("direction").value = saved.direction;
    if (saved.mode) $("mode").value = saved.mode;
    $("size").value = saved.size || spacing.sessionSize;
    updateSummary();
  }

  function checked(name) {
    return Array.prototype.slice.call(document.querySelectorAll("input[name=" + name + "]:checked")).map(function (b) { return b.value; });
  }

  function readChoices() {
    return {
      categories: checked("category"),
      lessons: checked("lesson"),
      direction: $("direction").value,
      mode: $("mode").value,
      size: Math.max(1, parseInt($("size").value, 10) || spacing.sessionSize)
    };
  }

  function updateSummary() {
    var learned = cards.filter(function (c) { return F.isLearned(progress, F.cardId(c)); }).length;
    var due = F.dueCount(cards, progress, Date.now());
    $("summary").textContent = cards.length + " cards, " + learned + " learned, " + due + " ready to practise.";
    renderLearned();
  }

  // ---------- a round ----------

  function startRound() {
    var c = readChoices();
    saveChoices();
    if (!c.categories.length || !c.lessons.length) {
      $("start-note").textContent = "Pick at least one category and one lesson.";
      return;
    }
    var picked = F.buildSession(cards, progress, {
      categories: c.categories, lessons: c.lessons, size: c.size, spacing: spacing, now: Date.now()
    });
    if (!picked.length) {
      $("start-note").textContent = "No cards to practise with those choices. They may all be marked learned.";
      return;
    }
    $("start-note").textContent = "";
    round = { queue: picked.map(function (card) { return makeQuestion(card, c); }), index: 0, right: 0, answered: 0, missed: [], choices: c };
    show("setup", false); show("done", false); show("quiz", true);
    showQuestion();
  }

  function makeQuestion(card, c) {
    var dir = c.direction === "mixed" ? (Math.random() < 0.5 ? "en-es" : "es-en") : c.direction;
    var mode = c.mode === "mixed" ? (Math.random() < 0.5 ? "choice" : "typing") : c.mode;
    return { card: card, direction: dir, mode: mode };
  }

  function current() { return round.queue[round.index]; }

  function updatePosition() {
    $("position").textContent = "Card " + (round.index + 1) + " of " + round.queue.length;
  }

  function showQuestion() {
    var q = current();
    var card = q.card;
    updatePosition();
    var tags = $("tags"); tags.innerHTML = "";
    F.asList(card.categories).forEach(function (cat) { tags.appendChild(el("span", F.CATEGORIES[cat])); });
    tags.appendChild(el("span", registry.lessons[card.lesson] || card.lesson));
    $("direction-label").textContent = q.direction === "en-es" ? "Say it in Spanish:" : "What does this mean in English?";
    $("prompt").textContent = F.promptFor(card, q.direction);
    $("hear").hidden = !(window.speechSynthesis && q.direction === "es-en");
    show("feedback", false);
    $("learned").disabled = false;
    $("learned").textContent = "Mark as learned";

    var box = $("choices"); box.innerHTML = "";
    if (q.mode === "choice") {
      show("typing", false);
      F.choicesFor(card, cards, q.direction, Math.random, 4).forEach(function (option, i) {
        var b = el("button", (i + 1) + ". " + option);
        b.dataset.option = option;
        b.addEventListener("click", function () { answer(option, b); });
        box.appendChild(b);
      });
    } else {
      show("typing", true);
      $("answer").value = "";
      $("answer").disabled = false;
      $("accent-keys").hidden = q.direction !== "en-es";
      $("answer").focus();
    }
  }

  function answer(text, button) {
    var q = current();
    if (q.answered) return;
    q.answered = true;
    var check = F.checkAnswer(q.card, q.direction, text);
    var id = F.cardId(q.card);
    F.recordAnswer(progress, id, check.correct, Date.now(), spacing);
    saveProgress();
    round.answered++;
    if (check.correct) round.right++;
    else {
      round.missed.push({ direction: q.direction, prompt: F.promptFor(q.card, q.direction), answer: text, expected: check.expected, result: check.result });
      q.requeued = F.requeueMissed(round.queue, round.index, spacing);
      updatePosition();
    }

    if (q.mode === "choice") {
      Array.prototype.forEach.call($("choices").children, function (b) {
        b.disabled = true;
        if (F.checkAnswer(q.card, q.direction, b.dataset.option).result === "right") b.classList.add("right");
      });
      if (!check.correct && button) button.classList.add("picked-wrong");
    } else {
      $("answer").disabled = true;
    }

    var result = $("result");
    result.textContent = check.message + (q.requeued ? " It'll come back in a few cards." : "");
    result.className = check.result === "right" ? "right-text" : check.result === "accent" ? "close-text" : "wrong-text";
    var note = q.card.note || "";
    if (F.hasCategory(q.card, "noun") && q.card.gender) {
      note = (q.card.gender === "f" ? "Feminine." : "Masculine.") + (note ? " " + note : "");
    }
    if (q.direction === "en-es" && F.asList(q.card.es).length > 1) {
      note += (note ? " " : "") + "Also right: " + F.asList(q.card.es).slice(1).join(", ") + ".";
    }
    $("note").textContent = note;
    $("hear").hidden = !window.speechSynthesis;
    show("feedback", true);
    $("next").focus();
  }

  function nextQuestion() {
    round.index++;
    if (round.index >= round.queue.length) finishRound();
    else showQuestion();
  }

  function finishRound() {
    show("quiz", false); show("done", true);
    $("score").textContent = round.right + " right out of " + round.answered + " answers.";
    $("missed").value = F.missedReport(round.missed, Date.now());
    $("copy-note").textContent = "";
    updateSummary();
  }

  // ---------- speech ----------

  function speak() {
    if (!window.speechSynthesis) return;
    var q = current();
    var text = F.asList(q.card.es)[0];
    var u = new SpeechSynthesisUtterance(text);
    var v = F.pickVoice(voices, speech);
    u.lang = (v && v.lang) || speech.lang;
    if (v) u.voice = v;
    u.rate = speech.rate;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }

  function loadVoices() {
    if (!window.speechSynthesis) return;
    voices = window.speechSynthesis.getVoices();
  }

  // ---------- learned list and progress files ----------

  function renderLearned() {
    var list = $("learned-list");
    list.innerHTML = "";
    var learned = cards.filter(function (c) { return F.isLearned(progress, F.cardId(c)); });
    if (!learned.length) { list.appendChild(el("li", "None yet.", "muted")); return; }
    learned.forEach(function (c) {
      var li = el("li", F.asList(c.es)[0] + " = " + F.asList(c.en)[0]);
      var b = el("button", "Unmark");
      b.addEventListener("click", function () {
        F.setLearned(progress, F.cardId(c), false, Date.now());
        saveProgress(); updateSummary();
      });
      li.appendChild(b);
      list.appendChild(li);
    });
  }

  function saveToFile() {
    var text = F.exportProgress(progress, Date.now());
    var blob = new Blob([text], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "spanish-flashcards-progress-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    $("progress-note").textContent = "Saved. It's in your Downloads folder.";
  }

  function loadFromFile(e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        progress = F.importProgress(reader.result);
        saveProgress(); updateSummary();
        $("progress-note").textContent = "Loaded progress from " + file.name + ".";
      } catch (err) {
        $("progress-note").textContent = err.message;
      }
      e.target.value = "";
    };
    reader.onerror = function () { $("progress-note").textContent = "Couldn't read " + file.name + ": " + reader.error; };
    reader.readAsText(file);
  }

  function copyMissed() {
    var box = $("missed");
    var text = box.value;
    function fallback() {
      box.focus(); box.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      $("copy-note").textContent = ok ? "Copied." : "Couldn't copy automatically. The text is selected, so press Command+C.";
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { $("copy-note").textContent = "Copied."; }, fallback);
    } else fallback();
  }

  // ---------- start ----------

  function wire() {
    $("start").addEventListener("click", startRound);
    $("stop").addEventListener("click", finishRound);
    $("next").addEventListener("click", nextQuestion);
    $("again").addEventListener("click", function () { show("done", false); show("setup", true); buildSetup(); });
    $("learned").addEventListener("click", function () {
      var id = F.cardId(current().card);
      F.setLearned(progress, id, true, Date.now());
      saveProgress();
      round.queue = round.queue.filter(function (q, i) { return i <= round.index || F.cardId(q.card) !== id; });
      $("learned").disabled = true;
      $("learned").textContent = "Marked as learned";
      updatePosition();
      updateSummary();
    });
    $("typing").addEventListener("submit", function (e) { e.preventDefault(); answer($("answer").value); });
    $("hear").addEventListener("click", speak);
    $("copy-missed").addEventListener("click", copyMissed);
    $("save-progress").addEventListener("click", saveToFile);
    $("load-progress").addEventListener("change", loadFromFile);
    $("reset-progress").addEventListener("click", function () {
      if (!window.confirm("Clear all progress, including learned marks? Save it to a file first if you might want it back.")) return;
      progress = {}; saveProgress(); updateSummary();
      $("progress-note").textContent = "Progress cleared.";
    });
    "á é í ó ú ñ ü ¿ ¡".split(" ").forEach(function (ch) {
      var b = el("button", ch);
      b.type = "button";
      b.addEventListener("click", function () {
        var input = $("answer");
        var start = input.selectionStart || input.value.length, end = input.selectionEnd || input.value.length;
        input.value = input.value.slice(0, start) + ch + input.value.slice(end);
        input.focus();
        input.setSelectionRange(start + ch.length, start + ch.length);
      });
      $("accent-keys").appendChild(b);
    });
    document.addEventListener("keydown", function (e) {
      if ($("quiz").hidden) return;
      var q = round && current();
      if (!q) return;
      if (!q.answered && q.mode === "choice" && /^[1-9]$/.test(e.key)) {
        var b = $("choices").children[parseInt(e.key, 10) - 1];
        if (b) b.click();
      } else if (q.answered && e.key === "Enter" && document.activeElement !== $("next")) {
        e.preventDefault(); nextQuestion();
      }
    });
    if (window.speechSynthesis) {
      loadVoices();
      window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    }
  }

  loadAll(function () {
    spacing = F.mergeSpacing(registry.spacingSettings);
    speech = Object.assign({}, F.DEFAULT_SPEECH, registry.speechSettings || {});
    cards = registry.cards;
    if (!registry.spacingSettings) problem("settings/spacing.js didn't load, so the default spacing is in use.");
    if (!registry.speechSettings) problem("settings/speech.js didn't load, so the default voice settings are in use.");
    F.validateCards(cards, registry.lessons).forEach(problem);
    loadProgress();
    wire();
    buildSetup();
  });
})();
