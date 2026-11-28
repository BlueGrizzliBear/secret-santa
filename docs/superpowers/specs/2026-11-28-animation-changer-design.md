# Animation du changement — design

*2026-11-28 · option A chosen by the organiser*

## Intent

Clicking « Changer » looked broken. Nothing moved for the 1–3 s the server
takes to answer. Then, in one frame, the name vanished, the bauble snapped
back from its zoomed size, the page shifted and scrolled. The transition
should read as one continuous motion.

## Approaches

- **A. The bauble spins while the server answers — chosen.** The wait
  becomes part of the show, and it is the same gesture as the reveal.
- B. The bauble rises off screen and a new one comes down. Rejected: it is
  longer, and the screen is empty during the wait.
- C. A plain fade. Rejected: the wait stays dead.

## Design

- **On confirm, before the server answers:** the name fades out, the bauble
  shrinks back to its rest size, and it spins up to a gentle cruise with
  motion blur. No names are shown on the band.
- **Answer « chapeau » or « échange »:** the bauble brakes and stops on a
  slot, so the decoration (which repeats every 72°) shows exactly the
  resting image. The page then swaps in the reveal bauble, and
  « Cliquer pour révéler » fades in. The frame before the swap and the frame
  after it are identical, apart from the invite.
- **Answer « attente », or a server error:** the bauble brakes onto a slot,
  and the old name fades back in and grows to its revealed size. The result
  is identical to the frame before the click.
- **Minimum duration:** the bauble spins up fully even when the answer comes
  back at once, so it never stutters.
- **Nothing in the page moves.**
  - The line slot above the bauble is always reserved, empty when there is
    no line, so « Après l'échange… » doesn't push the bauble down.
  - The page doesn't scroll: the person is already looking at the bauble.
  - The page doesn't refresh itself in the middle of the spin.
- **Unchanged cases:** without WebGL2 (the gift fallback) and with reduced
  motion, the behaviour stays as today, with no spin.

## Checks

- On the preview, in a browser:
  - the bauble's box never moves, and nothing scrolls;
  - after a hat change, the stopped frame equals the swapped-in frame, with
    the invite hidden;
  - in the waiting case, the final frame equals the frame before the click.
- Each comparison is shown to fail with a deliberately broken stop.

## Revision — same evening, at the organiser's request

The spin lasted as long as the server took to answer, plus a long brake.
The organiser asked for a much shorter spin, and suggested a small loader
on the button for the server wait.

- **While the server answers:**
  - the confirmation window stays open;
  - its « Changer » button shows a spinning circle, keeping its size;
  - the other button is disabled;
  - the window can't be closed.
- **New person:** the window closes, and the bauble does a quick fixed spin
  that erases the name. It stops on a slot, ready to reveal: the same image
  as the « Cliquer pour révéler » bauble.
- **Waiting line or error:** the window closes and a message says what
  happened. The bauble doesn't spin, because nothing about it changes.
