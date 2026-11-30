# Grillion

A daily monke trivia game in the browser. You get 7 prompts with 25 seconds each, and you type one answer per prompt. **Rare answers score big** and common answers barely count.

## Modes
- **Daily Puzzle**: everyone gets the same 7 prompts each day, and you get one try. Share your emoji grid when you're done.
- **Unlimited Practice**: random prompts, as many times as you want.

## Scoring
- Each valid answer is worth 1–100 rarity points. The points are set by hand in `data.js`.
- Speed bonus: up to +10 for answering fast.
- Tiers: Common 🟫 · Uncommon 🟩 · Rare 🟦 · Epic 🟪 · Legendary 🟨 · Miss ⬛
- Small typos, plurals and "the …" are forgiven.

## Run it
It's a plain static site with no build step. Open `index.html` in a browser, or host the folder anywhere, for example with GitHub Pages (Settings → Pages → deploy from branch).

## Editing answers
Everything lives in `data.js`. Add answers, change their `r` (rarity) values, add `alt` spellings, or add whole new categories.

---
Fan-made. Not affiliated with Another Axiom or Krillion.
