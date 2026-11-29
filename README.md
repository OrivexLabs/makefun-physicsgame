# Girderworks — Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/OrivexLabs/makefun-physicsgame/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/OrivexLabs/makefun-physicsgame/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

A complete 2D physics sandbox game that runs offline in a desktop browser from
static files. Build towers from crates, planks, balls, wheels and stone; grab
parts and fling them; blast structures with bombs; bend the rules with wind and
moon gravity — then knock down the red target tower, stack a tower past the
gold star line, or land a ball in the hoop.

## How to play

Serve `game/` and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

| Tool | Key | What it does |
| --- | --- | --- |
| Crate / Plank / Ball / Wheel / Stone | 1–5 | Click the yard to drop that part |
| Grab | 6 | Drag parts around, release to fling them |
| Bomb | 7 | Click to blast everything nearby |
| Erase | 8 | Click a part to remove it |
| Wind | 9 | Toggle a gusty crosswind |
| Moon | 0 | Toggle low gravity |
| Pause / Restart | Space / R | Pause the yard, restart fresh |

Three challenges pay points: **Sky Tower** (stack any part above the gold star
line, +150), **Target Down** (knock every red target crate off its platform,
+120) and **Hoop Shot** (land a bouncy ball in the basket, +100). The score,
parts built and best height show in the panel at the top right.

## How it is built

No engine, no library, no network: a hand-written rigid-body engine
(`game/src/physics.js` — circles and rectangles, SAT collision, impulse
solving with friction, restitution and torque, sleep for stable towers), a
world with spawning and challenges (`game/src/world.js`), canvas rendering
with material textures and particles (`game/src/render.js`), mouse and
keyboard play (`game/src/input.js`), synthesised WebAudio sounds
(`game/src/audio.js`), and deterministic screenshot scenes plus a live
autopilot (`game/src/shots.js`). Everything the game loads lives under
`game/`; the only sounds are generated at run time.

## Handing it in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json` with the kit's vendored
`vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game's own code, taken in a headless
browser from the deterministic scenes in `shots.json` (`?shot=collapse`,
`?shot=flight`, `?shot=build`, `?shot=sandbox`).

## License

MIT — see [LICENSE](LICENSE).
