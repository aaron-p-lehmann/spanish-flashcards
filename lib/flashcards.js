/*
 * Spanish flashcards: all the logic, with no page or file code.
 * Used by the web page (app.js), the command line (cli.js) and the tests.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.Flashcards = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var CATEGORIES = {
    noun: "Nouns",
    verb: "Verbs",
    adjective: "Adjectives",
    adverb: "Adverbs",
    phrase: "Common phrases"
  };

  var DIRECTIONS = { "en-es": "English → Spanish", "es-en": "Spanish → English" };

  var ARTICLE_GENDER = { el: "m", los: "m", un: "m", unos: "m", la: "f", las: "f", una: "f", unas: "f" };
  var ARTICLE_SWAP = { el: "la", la: "el", los: "las", las: "los", un: "una", una: "un", unos: "unas", unas: "unos" };

  var DAY = 24 * 60 * 60 * 1000;

  var DEFAULT_SPACING = {
    intervalsDays: [0, 1, 3, 7, 14, 30],
    sessionSize: 20,
    missedComesBackAfter: 3,
    missedRepeatsPerRound: 2,
    learnedReview: { enabled: false, afterDays: 30, maxShare: 0.1 }
  };

  var DEFAULT_SPEECH = { lang: "es-ES", preferredVoices: [], rate: 0.9 };

  // ---------- registry that the word and settings files call ----------

  function makeRegistry() {
    return {
      files: [],
      currentFile: null,
      lessons: {},
      cards: [],
      spacingSettings: null,
      speechSettings: null,
      wordFiles: function (list) { this.files = list.slice(); },
      add: function (group) {
        var lesson = group.lesson;
        if (lesson && group.name) this.lessons[lesson] = group.name;
        var list = group.cards || [];
        for (var i = 0; i < list.length; i++) {
          var card = Object.assign({}, list[i]);
          if (!card.lesson) card.lesson = lesson;
          card._file = group.file || this.currentFile || null;
          this.cards.push(card);
        }
      },
      spacing: function (s) { this.spacingSettings = s; },
      speech: function (s) { this.speechSettings = s; }
    };
  }

  // ---------- small helpers ----------

  function asList(value) {
    if (Array.isArray(value)) return value.slice();
    if (value === undefined || value === null) return [];
    return [value];
  }

  function main(value) { return asList(value)[0]; }

  function cardId(card) { return card.id || main(card.es); }

  function hasCategory(card, cat) { return asList(card.categories).indexOf(cat) !== -1; }

  function stripAccents(text) {
    return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC");
  }

  function cleanPunctuation(text) {
    return text
      .normalize("NFC")
      .toLowerCase()
      .replace(/[’‘`]/g, "'")
      .replace(/[¡!¿?.,;:"“”«»…]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  var CONTRACTIONS = {
    "i'm": "i am", "you're": "you are", "he's": "he is", "she's": "she is", "it's": "it is",
    "we're": "we are", "they're": "they are", "i've": "i have", "you've": "you have",
    "we've": "we have", "i'd": "i would", "don't": "do not", "doesn't": "does not",
    "what's": "what is", "where's": "where is", "how's": "how is", "i'll": "i will",
    "can't": "cannot", "can not": "cannot", "let's": "let us", "that's": "that is"
  };

  function normalizeSpanish(text) { return cleanPunctuation(String(text)); }

  function normalizeEnglish(text) {
    var t = String(text).replace(/\([^)]*\)/g, " ");
    t = stripAccents(cleanPunctuation(t));
    Object.keys(CONTRACTIONS).forEach(function (c) {
      t = t.replace(new RegExp("(^| )" + c + "(?= |$)", "g"), "$1" + CONTRACTIONS[c]);
    });
    t = t.replace(/^(the|a|an|to) /, "");
    return t.replace(/\s+/g, " ").trim();
  }

  function splitArticle(text) {
    var words = normalizeSpanish(text).split(" ");
    if (words.length > 1 && ARTICLE_GENDER[words[0]]) {
      return { article: words[0], rest: words.slice(1).join(" ") };
    }
    return { article: null, rest: words.join(" ") };
  }

  function genderWord(g) { return g === "f" ? "feminine" : "masculine"; }

  // ---------- questions and answers ----------

  function promptFor(card, direction) {
    return direction === "en-es" ? main(card.en) : main(card.es);
  }

  function answersFor(card, direction) {
    return direction === "en-es" ? asList(card.es) : asList(card.en);
  }

  /*
   * Checks a typed answer.
   * Gives back { result, correct, expected, message }:
   *   result "right"   - exactly right
   *   result "accent"  - right apart from accents (counts as right, shows the fix)
   *   result "article" - right word, missing or wrong article on a noun (counts as wrong)
   *   result "wrong"   - wrong
   */
  function checkAnswer(card, direction, answer) {
    var expectedList = answersFor(card, direction);
    var expected = expectedList[0];
    var given = String(answer || "");
    if (direction === "es-en") {
      var g = normalizeEnglish(given);
      for (var i = 0; i < expectedList.length; i++) {
        if (g && g === normalizeEnglish(expectedList[i])) {
          return { result: "right", correct: true, expected: expectedList[i], message: "Right!" };
        }
      }
      return { result: "wrong", correct: false, expected: expected, message: "The answer is \"" + expected + "\"." };
    }

    var s = normalizeSpanish(given);
    var j, alt;
    for (j = 0; j < expectedList.length; j++) {
      if (s && s === normalizeSpanish(expectedList[j])) {
        return { result: "right", correct: true, expected: expectedList[j], message: "¡Correcto!" };
      }
    }
    for (j = 0; j < expectedList.length; j++) {
      alt = expectedList[j];
      if (s && stripAccents(s) === stripAccents(normalizeSpanish(alt))) {
        return {
          result: "accent", correct: true, expected: alt,
          message: "Nearly perfect. Watch the accents: \"" + alt + "\"."
        };
      }
    }
    if (hasCategory(card, "noun")) {
      var mine = splitArticle(given);
      for (j = 0; j < expectedList.length; j++) {
        alt = expectedList[j];
        var theirs = splitArticle(alt);
        if (!theirs.article) continue;
        if (stripAccents(mine.rest) === stripAccents(theirs.rest)) {
          var word = theirs.rest;
          var g2 = genderWord(ARTICLE_GENDER[theirs.article]);
          var msg = mine.article
            ? "Right word, wrong article: " + word + " is " + g2 + ", so it's \"" + alt + "\"."
            : "Right word, but nouns need their article: \"" + alt + "\" (" + g2 + ").";
          return { result: "article", correct: false, expected: alt, message: msg };
        }
      }
    }
    return { result: "wrong", correct: false, expected: expected, message: "The answer is \"" + expected + "\"." };
  }

  function makeRandom(seed) {
    if (seed === undefined || seed === null) return Math.random;
    var x = (Number(seed) >>> 0) || 1;
    return function () {
      x ^= x << 13; x >>>= 0;
      x ^= x >>> 17;
      x ^= x << 5; x >>>= 0;
      return x / 4294967296;
    };
  }

  function shuffle(list, random) {
    random = random || Math.random;
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function sameAnswer(a, b, direction) {
    return direction === "en-es"
      ? stripAccents(normalizeSpanish(a)) === stripAccents(normalizeSpanish(b))
      : normalizeEnglish(a) === normalizeEnglish(b);
  }

  /*
   * Multiple choice options for one card: the right answer plus wrong ones,
   * taken from cards in the same category. For a noun going English to
   * Spanish, one wrong option is the same word with the other article.
   */
  function choicesFor(card, allCards, direction, random, count) {
    random = random || Math.random;
    count = count || 4;
    var correct = promptFor(card, direction === "en-es" ? "es-en" : "en-es");
    var accepted = answersFor(card, direction);
    var picked = [correct];

    function okToAdd(option) {
      if (!option) return false;
      for (var i = 0; i < picked.length; i++) if (sameAnswer(option, picked[i], direction)) return false;
      for (var k = 0; k < accepted.length; k++) if (sameAnswer(option, accepted[k], direction)) return false;
      return true;
    }

    if (direction === "en-es" && hasCategory(card, "noun")) {
      var parts = splitArticle(correct);
      if (parts.article) {
        var swapped = correct.replace(/^(\S+)/, ARTICLE_SWAP[parts.article]);
        if (okToAdd(swapped)) picked.push(swapped);
      }
    }

    var others = allCards.filter(function (c) { return cardId(c) !== cardId(card); });
    var cats = asList(card.categories);
    var same = shuffle(others.filter(function (c) {
      return asList(c.categories).some(function (x) { return cats.indexOf(x) !== -1; });
    }), random);
    var rest = shuffle(others, random);
    var pools = [same, rest];
    for (var p = 0; p < pools.length && picked.length < count; p++) {
      for (var i = 0; i < pools[p].length && picked.length < count; i++) {
        var option = direction === "en-es" ? main(pools[p][i].es) : main(pools[p][i].en);
        if (okToAdd(option)) picked.push(option);
      }
    }
    return shuffle(picked, random);
  }

  // ---------- spaced review ----------

  function mergeSpacing(settings) {
    var s = Object.assign({}, DEFAULT_SPACING, settings || {});
    s.learnedReview = Object.assign({}, DEFAULT_SPACING.learnedReview, (settings || {}).learnedReview || {});
    return s;
  }

  /*
   * Records one answer in the progress record (an object keyed by card id).
   * A right answer moves the card up one box, so it waits longer before coming back.
   * A wrong one sends it back to the first box, so it is due again straight away.
   */
  function recordAnswer(progress, id, correct, now, spacing) {
    spacing = mergeSpacing(spacing);
    var last = spacing.intervalsDays.length - 1;
    var entry = progress[id] || { box: 0, right: 0, wrong: 0 };
    entry.box = correct ? Math.min((entry.box || 0) + 1, last) : 0;
    if (correct) entry.right = (entry.right || 0) + 1; else entry.wrong = (entry.wrong || 0) + 1;
    entry.lastSeen = now;
    entry.due = now + spacing.intervalsDays[entry.box] * DAY;
    progress[id] = entry;
    return entry;
  }

  /*
   * Puts a missed question back into the round a few cards later.
   * Each card comes back at most "missedRepeatsPerRound" times in one round.
   * Gives back true if it was put back.
   */
  function requeueMissed(queue, index, spacing) {
    spacing = mergeSpacing(spacing);
    var q = queue[index];
    var times = q.repeats || 0;
    if (times >= spacing.missedRepeatsPerRound) return false;
    var later = Math.min(queue.length, index + 1 + spacing.missedComesBackAfter);
    queue.splice(later, 0, { card: q.card, direction: q.direction, mode: q.mode, repeats: times + 1 });
    return true;
  }

  function setLearned(progress, id, learned, now) {
    var entry = progress[id] || { box: 0, right: 0, wrong: 0 };
    entry.learned = !!learned;
    if (learned) entry.learnedAt = now; else delete entry.learnedAt;
    progress[id] = entry;
    return entry;
  }

  function isLearned(progress, id) { return !!(progress[id] && progress[id].learned); }

  function filterCards(cards, options) {
    options = options || {};
    var cats = options.categories && options.categories.length ? options.categories : null;
    var lessons = options.lessons && options.lessons.length ? options.lessons : null;
    return cards.filter(function (c) {
      if (cats && !asList(c.categories).some(function (x) { return cats.indexOf(x) !== -1; })) return false;
      if (lessons && lessons.indexOf(c.lesson) === -1) return false;
      return true;
    });
  }

  /*
   * Picks the cards for one practice round.
   * Order of choice: cards that are due (most overdue first), then new cards,
   * then cards that aren't due yet (soonest first). Learned cards are left out,
   * unless learned review is on in the spacing settings, in which case a few
   * learned cards not seen for a while are mixed in.
   */
  function buildSession(cards, progress, options) {
    options = options || {};
    var spacing = mergeSpacing(options.spacing);
    var now = options.now || Date.now();
    var random = options.random || Math.random;
    var size = options.size || spacing.sessionSize;
    var pool = filterCards(cards, options);

    var due = [], fresh = [], later = [], learnedOld = [];
    pool.forEach(function (c) {
      var e = progress[cardId(c)];
      if (e && e.learned) {
        var seen = e.lastSeen || e.learnedAt || 0;
        if (now - seen >= spacing.learnedReview.afterDays * DAY) learnedOld.push(c);
      } else if (!e || e.due === undefined) {
        fresh.push(c);
      } else if (e.due <= now) {
        due.push(c);
      } else {
        later.push(c);
      }
    });
    function byDue(a, b) { return progress[cardId(a)].due - progress[cardId(b)].due; }
    due.sort(byDue);
    later.sort(byDue);
    var chosen = due.concat(shuffle(fresh, random), later).slice(0, size);

    if (spacing.learnedReview.enabled && learnedOld.length) {
      var room = Math.max(1, Math.round(size * spacing.learnedReview.maxShare));
      chosen = chosen.concat(shuffle(learnedOld, random).slice(0, room));
    }
    return shuffle(chosen, random);
  }

  function dueCount(cards, progress, now) {
    return cards.filter(function (c) {
      var e = progress[cardId(c)];
      return !e || (!e.learned && (e.due === undefined || e.due <= now));
    }).length;
  }

  // ---------- saving progress to a file and back ----------

  function exportProgress(progress, now) {
    return JSON.stringify({ app: "spanish-flashcards", version: 1, saved: new Date(now || Date.now()).toISOString(), progress: progress }, null, 2);
  }

  function importProgress(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) { throw new Error("That file isn't valid JSON: " + e.message); }
    if (!data || data.app !== "spanish-flashcards" || typeof data.progress !== "object") {
      throw new Error("That file isn't a saved progress file from this flashcard page.");
    }
    return data.progress;
  }

  // ---------- speech ----------

  /*
   * Picks a Spanish voice from the browser's list.
   * First a preferred voice by name, then one for Spain (es-ES), then any Spanish voice.
   */
  function pickVoice(voices, speech) {
    speech = Object.assign({}, DEFAULT_SPEECH, speech || {});
    var wanted = speech.lang.toLowerCase().replace("_", "-");
    var spanish = (voices || []).filter(function (v) { return /^es([-_]|$)/i.test(v.lang || ""); });
    var names = speech.preferredVoices || [];
    for (var i = 0; i < names.length; i++) {
      for (var j = 0; j < spanish.length; j++) {
        if (spanish[j].name && spanish[j].name.toLowerCase().indexOf(names[i].toLowerCase()) === 0) return spanish[j];
      }
    }
    for (var k = 0; k < spanish.length; k++) {
      if (spanish[k].lang.toLowerCase().replace("_", "-") === wanted) return spanish[k];
    }
    return spanish[0] || null;
  }

  // ---------- report of missed cards, to paste to Claude ----------

  function missedReport(missed, now) {
    if (!missed.length) return "No missed cards yet.";
    var date = new Date(now || Date.now()).toISOString().slice(0, 10);
    var lines = ["Spanish flashcards I missed (" + date + "):"];
    missed.forEach(function (m) {
      lines.push("- " + DIRECTIONS[m.direction] + ": \"" + m.prompt + "\". I answered \"" + (m.answer || "") +
        "\", the answer is \"" + m.expected + "\"" + (m.result === "article" ? " (article)" : "") + ".");
    });
    lines.push("Can you explain what I got wrong?");
    return lines.join("\n");
  }

  // ---------- checking the word files ----------

  var KNOWN_FIELDS = ["id", "es", "en", "categories", "lesson", "gender", "note", "_file"];

  function validateCards(cards, lessons) {
    var errors = [];
    var seen = {};
    cards.forEach(function (c, index) {
      var where = (c._file ? c._file + ", " : "") + "card " + (index + 1) + " (" + (main(c.es) || "?") + ")";
      ["es", "en"].forEach(function (f) {
        var list = asList(c[f]);
        if (!list.length) errors.push(where + ": missing \"" + f + "\"");
        list.forEach(function (v) {
          if (typeof v !== "string" || !v.trim()) errors.push(where + ": \"" + f + "\" has an empty or non-text value");
          else if (v !== v.trim()) errors.push(where + ": \"" + f + "\" value \"" + v + "\" has spaces at the start or end");
        });
      });
      var cats = asList(c.categories);
      if (!cats.length) errors.push(where + ": needs at least one category");
      cats.forEach(function (cat) {
        if (!CATEGORIES[cat]) errors.push(where + ": unknown category \"" + cat + "\" (use " + Object.keys(CATEGORIES).join(", ") + ")");
      });
      if (new Set(cats).size !== cats.length) errors.push(where + ": a category is listed twice");
      if (!c.lesson) errors.push(where + ": no lesson");
      else if (lessons && !lessons[c.lesson]) errors.push(where + ": lesson \"" + c.lesson + "\" has no name");
      if (cats.indexOf("noun") !== -1) {
        if (c.gender !== "m" && c.gender !== "f") {
          errors.push(where + ": nouns need \"gender\": \"m\" or \"f\"");
        } else {
          var first = splitArticle(main(c.es) || "");
          if (!first.article) errors.push(where + ": a noun's Spanish should start with its article (el, la, los, las)");
          else if (ARTICLE_GENDER[first.article] !== c.gender) {
            errors.push(where + ": gender \"" + c.gender + "\" doesn't match the article \"" + first.article + "\"");
          }
        }
      } else if (c.gender !== undefined) {
        errors.push(where + ": only nouns take \"gender\"");
      }
      Object.keys(c).forEach(function (k) {
        if (KNOWN_FIELDS.indexOf(k) === -1) errors.push(where + ": unknown field \"" + k + "\"");
      });
      var id = cardId(c);
      if (id) {
        if (seen[id]) errors.push(where + ": same id as " + seen[id] + " (\"" + id + "\"). Give one of them an \"id\".");
        else seen[id] = where;
      }
    });
    return errors;
  }

  return {
    CATEGORIES: CATEGORIES,
    DIRECTIONS: DIRECTIONS,
    DEFAULT_SPACING: DEFAULT_SPACING,
    DEFAULT_SPEECH: DEFAULT_SPEECH,
    DAY: DAY,
    makeRegistry: makeRegistry,
    asList: asList,
    cardId: cardId,
    hasCategory: hasCategory,
    stripAccents: stripAccents,
    normalizeSpanish: normalizeSpanish,
    normalizeEnglish: normalizeEnglish,
    promptFor: promptFor,
    answersFor: answersFor,
    checkAnswer: checkAnswer,
    makeRandom: makeRandom,
    shuffle: shuffle,
    choicesFor: choicesFor,
    mergeSpacing: mergeSpacing,
    recordAnswer: recordAnswer,
    requeueMissed: requeueMissed,
    setLearned: setLearned,
    isLearned: isLearned,
    filterCards: filterCards,
    buildSession: buildSession,
    dueCount: dueCount,
    exportProgress: exportProgress,
    importProgress: importProgress,
    pickVoice: pickVoice,
    missedReport: missedReport,
    validateCards: validateCards
  };
});
