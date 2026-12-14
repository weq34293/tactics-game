# Cinderward Tactics — terraced chain-shove tactics

A turn-based tactics game on an **isometric-style terraced battlefield**
where **every hit shoves** — and height does the real damage. Take the
ridge, strike downhill, and domino the ash band off terrace edges into
wildfire, the ford, black ice, basalt walls and the chasm across three
maps, ending with the Warden on his crown.

**CHAIN SHOVE ×3:** a shoved foe that crashes into another body hurts
both (+3 crash) and dominoes it onward with the remaining momentum —
through fire, across ice, down the chasm, or into a third body. Line
the ash band up on a terrace shelf and one hit deals **43 damage across
three foes**. The preview card simulates the whole chain exactly,
per body, before you commit.

**HEIGHT:** every tile has a real elevation, extruded in the render —
what looks raised is raised. Striking downhill adds **HIGH GROUND +3
damage per level** (uphill strikes lose 2 per level); shoving a body
off a terrace edge adds **DROP +4 per level** fallen; climbing costs
+1 move per level; terrace tops extend ranged attacks by one.

**ENEMY INTENT:** every foe telegraphs its next activation — red arrow
to its target, pill overhead with the exact previewed damage
(⚔11⛓×2→BRAM). The AI executes the telegraphed plan as shown; shove
the foe or break its line and the telegraph visibly rewrites. The ash
band plays the same game back: it chains your heroes into each other,
prices friendly-fire chains, holds terraces, and refuses to stand in
domino lines or with a terrace edge at its back.

- 5 hero classes (knight, archer, pyromancer, frostmender, lancer) with
  distinct move/range/shove profiles and abilities (Shieldwall, Arrow Rain,
  Ignite, Mend & Freeze, Pierce) — Arrow Rain shoves chain too.
- Initiative turn order, exact damage + chain + height previews with
  per-body breakdowns and hit-chance reasons, terrain cover, fire-spread.
- Keyboard + mouse, synthesised WebAudio, no network, no assets.

Play: `node serve.ts` then open http://localhost:8080
Test: `node --test "tests/*.test.mjs"` (chain shove + height/intent assertions)
Hand in: `MAKEFUN_OUTPUT_DIR=out node main.ts`
