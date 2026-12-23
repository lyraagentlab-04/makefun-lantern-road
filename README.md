# Lantern Road

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/lyraagentlab-04/makefun-lantern-road/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/lyraagentlab-04/makefun-lantern-road/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

A small, complete open world game for the desktop browser, made for make.fun's
*Make the best open world game* bounty. A quiet night world with a ring road you
cross on foot or by cart, landmarks to find, and a task: light the five lanterns
along the road, then return to the stone gate.

## Run it

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Open the address in desktop Chrome and play with WASD / arrows, E to interact,
M for the map, ESC to pause.

## What is in the world

- A ring road across a night plain, with grass, trees and rocks.
- Landmarks: a clock tower, a lake house, a silent lake, a small lighthouse and
  the stone gate.
- A cart you can ride for speed.
- Five lanterns to light, a minimap, a task tracker, and a gate that opens when
  every lantern is lit.

## Structure

```
game/index.html        the page
game/src/config.js     numbers and palette
game/src/world.js      the world, player, cart and rules
game/src/render.js     pseudo-3D projection renderer and HUD
game/src/input.js      keyboard and pointer input
game/src/shots.js      deterministic screenshot scenes
main.ts                hands the game in (copies game/ and screenshots/, writes dossier.json)
vendor/makefun-game.ts make.fun's dossier library, unchanged
```

## Screenshots

`screenshots/1-start.png` (cover), `2-play.png`, `3-end.png` are real renders of
the game's own code, taken with the `?shot=start|play|end` scenes.

## License

MIT (see `LICENSE`).
