[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/y7540590-blip/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/y7540590-blip/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# DEEPFIELD — A Space Exploration Game

Pilot a survey ship across the Sol Prime sector. Chart all eight worlds, manage
your fuel, dodge the asteroids, and don't fly too close to the star.

## How to play

- **← → / A D** — steer the ship
- **↑ / W** — thrust (burns fuel)
- **S / ↓** — brake
- **SPACE or click** — fire the survey laser (clears asteroids for salvage)
- **E (hold)** — scan a planet when you are close to it
- **P / Esc** — pause

Scan all 8 planets to chart the sector and win. You lose if your hull reaches 0%
(asteroid impacts or the star's heat) or if you run out of fuel and drift.

## The sector

- **Sol Prime** — the central star. Its heat damages any ship that flies inside
  the dashed warning ring.
- **8 worlds to chart** — ocean, terran, desert, ice, gas giant, volcanic,
  barren and jungle, each with its own survey note and data value.
- **Asteroids** — drifting rocks. Shoot them for salvage, or take the hit.
- **Fuel cells** — green pickups that restore 32% fuel.

The HUD shows fuel, hull, worlds charted (DATA), score and elapsed time; the
minimap tracks the star, the planets and your ship; the log records every
discovery, impact and pickup.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only — `game/index.html` and its ES modules, no libraries, no
network requests. Screenshots are staged by `?shot=start|play|end&seed=1`.

## Entry

This is an entry for the make.fun bounty
[best-space-exploration-game-20261204-1200](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
($175). `main.ts` hands the game in: it copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json`.
