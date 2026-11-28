# Familles — design

*2026-11-28 · approved by the organiser*

## Intent

As far as possible, people give to someone from another family. When that
can't be done for everyone, a gift inside a family is accepted rather than
leaving someone without a name.

## What the organiser asked for

- Each participant's family is written in the Google Sheet, in a new
  **Famille** column of the Participants tab.
- The family is **never shown in the app**: not on the participant page,
  not in the Super Admin. It only steers the draw.

## Goals, non-goals, anti-goals

- Goal: the finished draw has the fewest possible gifts inside a family,
  as good as if everyone had drawn at once, although people draw one by
  one on their first visit.
- Non-goals: forbidding gifts inside a family; entering the family through
  the menu prompt; showing families or counts anywhere.
- Anti-goals: someone left with no valid name because of families; a
  family name in any response sent to a browser.

## Approaches

1. **Each pick keeps the best finish reachable — chosen.** Before a pick,
   compute the fewest same-family gifts the rest of the draw can still end
   with (a minimum-cost assignment: cost 1 for a same-family pair, forbidden
   for oneself or an excluded name). Only names that keep that minimum are
   offered; one is chosen at random among them. The finished draw reaches
   the global minimum.
2. Prefer another family at each pick, greedily. Rejected: an early choice
   can force the last people into family gifts a better choice would have
   avoided.
3. Draw everyone at once on the first visit. Rejected: it replaces the hat,
   and with it the change and waiting-line rules everyone already uses.

## Details

- Family names compare without case or accents. An empty family counts as
  a family of one.
- The same rule applies to the first draw, the change (through the hat),
  and the Super Admin reshuffle. For a swap with the waiting line, among
  the valid partners the one leaving the fewest same-family gifts wins (the
  pairs the swap creates, minus the partner's pair it undoes), then the one
  waiting longest.
- The existing guard (the last person never left facing their own name)
  becomes the "forbidden" cost of the assignment.
- "Installer les onglets" adds the Famille header to an existing
  Participants tab; codes and names are untouched.
- Draws made before the families were filled in stay as they are. The
  organiser resets everything once the column is complete.

## Tests

- On many seeds and small groups, the draw made one visit at a time ends
  with the same number of family gifts as the best complete draw found by
  brute force.
- With the preference switched off, the same scenarios end with more
  family gifts: the preference is shown to matter.
- The random-sequence invariants still hold with families.
- The leak audit also rejects any family name in a participant response
  or the Super Admin panel.
