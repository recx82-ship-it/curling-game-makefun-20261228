# curling-game-makefun-20261228

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/recx82-ship-it/curling-game-makefun-20261228/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/recx82-ship-it/curling-game-makefun-20261228/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Pebblelight Curling Club** — a complete curling game in the browser: four ends against the Glacier skip, 8 stones a side per end, hammer throws last. Aim with the mouse, choose in-turn or out-turn curl with Q/E, hold Space or the mouse to charge power (the white DRAW mark is button weight), release to deliver, then hold again to sweep — the brush polishes the pebble so the stone runs farther and straighter, leaving a glossy trail. Stones curl as they slow, collide with near-elastic granite physics, and can be hogged or run through the house. The AI skip calls draws, centre guards, freezes and takeouts across 3 difficulties. End-by-end scoreboard, stones-left pips, shot-stone readout, skip commentary, synthesised WebAudio sound (rumble, clacks, brush, chimes), pause/help/mute/restart. All art is drawn in code on canvas; no network requests, no assets.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Hand-in (Node 22): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` writes `out/dossier.json` beside copies of `game/` and `screenshots/`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=17s3abg9&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
