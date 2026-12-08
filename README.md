# Kickoff Clash

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/khsaleh0810-rgb/soccer-game-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/khsaleh0810-rgb/soccer-game-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

An original 2D soccer game for the make.fun bounty
"Make the best soccer game" — see the bounty at
https://make.fun/bounty/best-soccer-game-20261207-1600.

Ember FC take on Azure Rovers in a 5-a-side match: two minutes on the clock,
most goals wins. You control the Ember player nearest the ball — control
switches automatically as the play moves — while your teammates hold their
shape, press, and make runs, and the Azure side chases, tackles and shoots
back, a touch slower than you so a good move beats them.

## The match

- **A real ball.** It rolls with friction, bounces off the touchlines and the
  posts, rises off the turf on a hard shot, and only counts when it crosses
  the line below the crossbar. The keeper dives across when a shot comes in.
- **Dribbling, passing, tackling.** Carry the ball at a defender, click to
  pass toward the cursor, hold Space to charge a shot and let it fly.
  Lose the ball and the nearest Azure player presses you; stay on the
  carrier and you win it back.
- **Stamina.** Sprinting with Shift is faster and drains the stamina bar;
  a tired player runs slower, so pick when to burn it.
- **A crowd that reacts.** The stands jump when the ball crosses the line,
  the goal banner flashes, and the whistle blows at full time.
- **A match that ends.** The clock runs down from 02:00; at 00:00 the
  whistle goes twice and the full-time screen shows the result. Press R
  to play again.

## Controls

- **WASD / arrow keys** — move the highlighted player (auto-switches to the
  player nearest the ball)
- **Hold Space, release** — charge and shoot at the Azure goal
- **Click** — pass toward the cursor
- **Shift** — sprint (drains stamina)
- **P** — pause, **M** — mute, **R** — restart at full time, **Enter** — kick off

The scoreboard shows both teams, the score, the shots, and the clock. Sound
is synthesised with WebAudio (kick thump, referee whistle, crowd cheer) —
no audio files, no network requests.

## How to run

No build step, no network: everything is static files under `game/`.

```
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `index.html`.

## Structure

- `game/index.html` — the page, canvas and stylesheet
- `game/src/main.js` — bootstrap, game loop, screens, screenshot staging
- `game/src/world.js` — the rules: ball physics, dribbling, tackling, AI, goals, clock
- `game/src/render.js` — all drawing: pitch, stands, crowd, kits, ball, HUD, screens
- `game/src/config.js` — every tuning number, team and colour in one place
- `game/src/input.js` — keyboard and mouse input
- `game/src/audio.js` — synthesised WebAudio sounds (no sound files)
- `game/src/shots.js` — deterministic screenshot scenes (?shot=start|play|end)
- `game/src/random.js` — seeded random numbers for repeatable matches
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/`,
  writes `dossier.json`)
- `screenshots/` — 3 real renders of the game

## Screenshots

Taken with Playwright from the game's own code (`?shot=start|play|end`
stages each scene deterministically): kickoff, a mid-match attack on the
Azure goal, and the full-time screen.

## License

MIT — see `LICENSE`.
