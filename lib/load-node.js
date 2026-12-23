// Loads the word and settings files outside a browser (command line and tests).
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const Flashcards = require("./flashcards");

const ROOT = path.join(__dirname, "..");

function runFile(registry, file) {
  const code = fs.readFileSync(file, "utf8");
  vm.runInNewContext(code, { FLASHCARDS: registry }, { filename: file });
}

function loadAll(root) {
  root = root || ROOT;
  const registry = Flashcards.makeRegistry();
  runFile(registry, path.join(root, "words", "list.js"));
  for (const name of registry.files) {
    registry.currentFile = name;
    runFile(registry, path.join(root, "words", name));
  }
  registry.currentFile = null;
  runFile(registry, path.join(root, "settings", "spacing.js"));
  runFile(registry, path.join(root, "settings", "speech.js"));
  return registry;
}

module.exports = { loadAll, ROOT };
