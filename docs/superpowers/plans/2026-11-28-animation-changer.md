# Animation du changement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** after « Changer » is confirmed, the bauble spins while the server answers, then settles without a single jump.

**Architecture:** `Boule.html` gains `Boule.patienter()`, which returns `{ arreter(fini), revenir(fini) }` and drives the singleton globe's state (`phi`, `flou`, `cibleA`, `zoom`, `cible`). `JavaScript.html` `changer()` starts it before the server call and swaps the DOM only once it has stopped. CSS reserves the line slot and fades the invite in.

**Tech Stack:** WebGL2 bauble (existing), Playwright with headless Chrome on `tools/apercu.html`, and ffmpeg PSNR for frame comparisons.

**Spec:** `docs/superpowers/specs/2026-11-28-animation-changer-design.md`

## Global Constraints

- Every stop lands on a slot (a multiple of `PAS`), then `phi` is brought back to the first turn, exactly as `tournerBoule`'s `fondu` does.
- Without WebGL2 (`!Boule.disponible()`) or with `reduit`, `changer()` behaves exactly as today.
- No browser automation other than headless Chrome (`channel: "chrome"`).

## Review Focus

- **A server answer before the spin-up ends:** the brake waits for the end of the spin-up (covered by the preview, whose answer comes back in 180 ms).
- **A server error during the spin:** the bauble returns to the name and the page stays usable (`revenir` path, by code reading; no test).
- **A tab refresh (visibilitychange) during the spin:** `occupe()` is true, so no re-render happens mid-spin.

---

### Task 1: The waiting spin

**Files:** `Boule.html`, `JavaScript.html`, `Stylesheet.html`, and a probe script `pw/anim-changer.js` in the scratchpad, outside the repo.

- [ ] **Step 1: Write the probe.**
  - Hat case: record the bauble's box at every DOM mutation, plus any scroll. Wrap `Boule.patienter` so that `arreter` waits 1.5 s before calling `fini`. Hide `.boule-invite`. Screenshot the bauble once it has stopped, and again after the swap. Compare the two with ffmpeg PSNR.
  - Waiting case: let all 12 people draw, screenshot Alice's name, have her change (result `attente`), wait for the end, screenshot again, and compare.
- [ ] **Step 2: Run it on the current code.** Expected: no `Boule.patienter`, and the box moves or the page scrolls.
- [ ] **Step 3: Implement** `patienter()`, `changer()`, `occupe()`, the line slot and the invite fade-in, as the spec says.
  - Cruise speed is 1.2 turns/s, reached in 600 ms (smoothstep).
  - The brake is a cubic ease-out to the next slot beyond `phi + v·D/3`, with D ≈ 1.1 s. Its duration is set so the initial speed matches.
  - `revenir` brings the name back over 600 ms: `cibleA` 0 → 1, and `zoom` 1 → `ZOOM_FINAL` with `rebond`.
- [ ] **Step 4: Run the probe.** Expected: the box stays still, nothing scrolls, and both PSNR comparisons give `inf` or above 50 dB.
- [ ] **Step 5: Mutation.** Skip the zoom reset in `arreter`. Expected: the hat comparison fails. Then restore.
- [ ] **Step 6:** Run `node tests/run-tests.js` and the walkthrough, then commit `feat(page): la boule tourne pendant le changement`.

### Task 2: Ship

- [ ] Push, run `clasp push -f`, and `clasp deploy -i AKfycbzTn0DXyqecElMyA5lrZ0S11m8OkmAf5Sb-l5P_-Iu-6jhLxdnz-1S8Q8zIiyOHjniw_Q`. Check the live version holds `patienter`, and the wrong-password probe.
