# Cinderward Tactics

A turn-based tactics game where **every hit shoves** — and the ground does
the real damage. Push the ash band into wildfire, the ford, black ice,
basalt walls and the chasm across three maps, ending with the Warden.

**CHAIN SHOVE:** a shoved foe that crashes into another body hurts both
(+3 crash) and dominoes it onward with the remaining momentum — through
fire, across ice, down the chasm, or into a third body. Line the ash
band up and one hit can deal 25+ damage across two foes. The preview
card simulates the whole chain exactly before you commit. The enemy AI
plays the same game: it chains your heroes into each other, prices
friendly-fire chains, and refuses to stand in domino lines.

- 5 hero classes (knight, archer, pyromancer, frostmender, lancer) with
  distinct move/range/shove profiles and abilities (Shieldwall, Arrow Rain,
  Ignite, Mend & Freeze, Pierce) — Arrow Rain shoves chain too.
- Initiative turn order, exact damage + chain previews with per-body
  breakdowns and hit-chance reasons, terrain cover/highland/fire-spread.
- Keyboard + mouse, synthesised WebAudio, no network, no assets.

Play: `node serve.ts` then open http://localhost:8080
Test: `node --test "tests/*.test.mjs"` (chain shove assertions)
Hand in: `MAKEFUN_OUTPUT_DIR=out node main.ts`
