# Plan: Rivermead Microsoft Challenger Day Quiz

A self-contained, offline static web app (HTML/CSS/JS) for a classroom projector. Loads questions and teams from the existing YAML files, runs a host-driven multiple-choice quiz with a manual team scoreboard, optional timer, AI question master (browser TTS), and mid-game text resizing.

## Steps

1. **Scaffold files** — Create `index.html`, `styles.css`, `app.js`, and `lib/js-yaml.min.js` (bundled locally for offline use). HTML structure: header (title, score chips, controls), main stage (question + 4 answers A–D), footer (timer, host buttons), plus an options modal and a final leaderboard view.

2. **Data loading** — On load, `fetch` `teams.yaml` and `questions.yaml`, parse with bundled `js-yaml`. Validate each question has exactly 4 options + a correct key. Show a friendly error if files can't load. *(Requires serving via Live Server — `file://` blocks fetch.)*

3. **Quiz state & flow** *(depends on 1–2)* — States: welcome → question shown (host reads, answers hidden) → "Reveal Answers" (timer starts if on) → timer ends/host clicks → correct answer auto-highlighted → host marks which teams scored → next → final leaderboard. Large clear text, A/B/C/D colour-coded cards.

4. **Manual scoreboard** *(parallel with 3)* — 4 team chips (Ruby/Sapphire/Topaz/Emerald) always visible; after reveal, host taps teams that got it right (+1). Final screen ranks teams.

5. **Options menu** *(parallel with 3)* — Timer 30s(default)/45/60/off; AI question master off by default. Persist in-session.

6. **AI question master** *(depends on 5)* — When on, `speechSynthesis` reads the question, then the four answers on reveal.

7. **Text size control** *(parallel)* — Subtle A−/A+ buttons scaling a root font variable mid-game.

8. **Polish** — Projector-friendly large fonts, high contrast, timer ring, keyboard shortcuts (space=advance), gentle animations.

## Relevant files
- `index.html` / `styles.css` / `app.js` — new app
- `lib/js-yaml.min.js` — bundled parser
- `questions.yaml`, `teams.yaml` — data (unchanged)

## Verification
1. Run Live Server, confirm all questions + 4 teams load.
2. Reveal → timer → auto-highlight → mark teams → leaderboard works.
3. Toggle timer options & AI TTS; test A−/A+ resize.

## Decisions
- Manual scoreboard + leaderboard
- Fully offline (bundle js-yaml locally)
- Auto-highlight correct after timer
- YAML loading needs Live Server (not double-click)
