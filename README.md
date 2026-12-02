# best-arcade-game-20261201-2000

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Daniikhwan/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Daniikhwan/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**VOID RUSH** — an original neon arena arcade game, built for make.fun's "Make the best arcade game" bounty.

## Play

Fly your ship through the void swarm: WASD / arrows to move, mouse to aim, click or Space to fire, SHIFT or right-click to dash through enemies. Chain kills for a COMBO multiplier up to ×8, grab power-ups (Spread, Rapid, Shield, +1 Ship), and survive the waves — every 5th wave the VOID MAW boss arrives.

- Score at the top, ships (lives) top-left, wave number top-right
- Game over shows your final score, wave reached and kills — press R to play again
- Synthesised sound effects and a bass-and-arp music loop (WebAudio, no audio files), M to mute, P to pause

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network requests: plain static files under `game/`.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.

## License

MIT — see [LICENSE](LICENSE).
