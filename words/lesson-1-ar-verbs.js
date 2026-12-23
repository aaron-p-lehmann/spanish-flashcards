/*
 * Word file. Each card has:
 *   es          Spanish. A list means the first is shown and the others are also accepted.
 *   en          English, the same way.
 *   categories  any of: noun, verb, adjective, adverb, phrase (a card can have several)
 *   gender      nouns only: "m" or "f". A noun's Spanish starts with its article.
 *   note        optional, shown after you answer
 *   id          optional, only needed if two cards have the same first Spanish
 *   lesson      optional, to override the file's lesson
 */
FLASHCARDS.add({
  lesson: "lesson-1",
  name: "Lesson 1: regular -ar verbs (Dec 20)",
  cards: [
    { es: "hablar", en: ["to speak", "to talk"], categories: ["verb"] },
    { es: "trabajar", en: "to work", categories: ["verb"] },
    { es: "hablo", en: ["I speak", "I talk"], categories: ["verb"], note: "yo form: drop -ar, add -o." },
    { es: "hablas", en: ["you speak", "you talk"], categories: ["verb"], note: "tú form: -as." },
    { es: "habla", en: ["he/she speaks", "she speaks", "he speaks", "you speak (usted)"], categories: ["verb"], note: "él, ella and usted form: -a." },
    { es: "hablamos", en: ["we speak", "we talk"], categories: ["verb"], note: "nosotros form: -amos." },
    { es: "habláis", en: ["you all speak (vosotros)", "you all speak", "you speak"], categories: ["verb"], note: "vosotros form: -áis, with the accent. Used in Spain for \"you all\"." },
    { es: "hablan", en: ["they speak", "they talk"], categories: ["verb"], note: "ellos and ustedes form: -an." },
    { es: "trabajo", en: "I work", categories: ["verb"], note: "Also a noun: el trabajo, the job." },
    { es: "trabajas", en: "you work", categories: ["verb"] },
    { es: "trabaja", en: ["he/she works", "she works", "he works"], categories: ["verb"] },
    { es: "trabajamos", en: "we work", categories: ["verb"] },
    { es: "trabajáis", en: ["you all work (vosotros)", "you all work"], categories: ["verb"], note: "Don't forget the accent on the á." },
    { es: "trabajan", en: "they work", categories: ["verb"] },
    { es: "¿Trabajáis en Valencia?", en: ["Do you all work in Valencia?", "Do you work in Valencia?"], categories: ["phrase"], note: "The j is a j: tra-ba-JÁIS." }
  ]
});
