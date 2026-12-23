// How spaced review works. Change the numbers here; no code changes needed.
FLASHCARDS.spacing({
  // Days before a card comes back, by box. A right answer moves a card up one
  // box; a wrong answer sends it back to the first box (due again right away).
  intervalsDays: [0, 1, 3, 7, 14, 30],

  // How many cards in one practice round.
  sessionSize: 20,

  // A missed card comes back this many cards later in the same round.
  missedComesBackAfter: 3,

  // How many extra times a missed card can come back in one round.
  missedRepeatsPerRound: 2,

  // Learned cards never come back unless this is turned on. When it is,
  // a few learned cards not seen for "afterDays" days are mixed into a round,
  // at most "maxShare" of the round (0.1 = one in ten).
  learnedReview: { enabled: false, afterDays: 30, maxShare: 0.1 }
});
