# Cinderward Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/weq34293/tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/weq34293/tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game where **every hit shoves** — and the ground does
the real damage. Push the ash band into wildfire, the ford, black ice,
basalt walls and the chasm across three maps, ending with the Warden.

**CHAIN SHOVE:** a shoved foe that crashes into another body hurts both
(+3 crash) and dominoes it onward with the remaining momentum — through
fire, across ice, down the chasm, or into a third body.

**POWDER KEG (v3):** barrels sit on every map as physical bodies. Slam a
foe into one — or click the barrel to shoot it — and it detonates: every
unit within one tile (friend or foe) takes 7 blast damage and is shoved
one tile directly away, into hazards, into other bodies, or into the
next keg, which chain-detonates. One arrow can domino two foes into a
keg, blow both back through each other, and set off the second barrel
into the back line: 40 damage from one hit. The preview card simulates
the whole chain exactly before you commit, keg contribution and
friendly fire included. The enemy AI plays the same game: it chains
your heroes into each other, refuses to loiter beside powder, and will
shoot a keg beside clustered heroes.

- 5 hero classes (knight, archer, pyromancer, frostmender, lancer) with
  distinct move/range/shove profiles and abilities (Shieldwall, Arrow
  Rain, Ignite, Mend & Freeze, Pierce) — abilities detonate kegs too.
- Initiative turn order, exact damage + chain + keg previews, terrain
  cover/highland/fire-spread.
- Keyboard + mouse, synthesised WebAudio, no network, no assets.

Play: `node serve.ts` then open http://localhost:8080
Test: `node --test "tests/*.test.mjs"` (chain shove + powder keg assertions)
Hand in: `MAKEFUN_OUTPUT_DIR=out node main.ts`
