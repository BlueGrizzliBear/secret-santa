# Secret Santa — Noël 2026 · Design

*2026-11-27, revised 2026-11-28 to match the approved mockup and what was built*

## 1. What it is, and why

A Secret Santa for twelve friends, the same circle that used the Halloween
villain app (`perso/halloween`). Each person opens a link, types their 4-digit
code, spins a Christmas bauble and finds out who they're giving a present to.
The draw is one-way: A gives to B, and B gives to whoever the draw says.

Everyone gets **one change**. The point is fun and suspense among friends,
not security. Same plumbing as Halloween (a Google Sheet in the organiser's
Drive, an Apps Script web app), Christmas look.

The first version of this document described sucre d'orge points, locking,
buying three letters of a Santa's name, a table of Santas and the gift rule.
The organiser dropped all of them while reviewing the mockup.

## 2. Words

| Term | Meaning |
|---|---|
| **your person** | the person you give to |
| **the hat** (le chapeau) | participants nobody gives to yet; always as many as people still to draw |
| **waiting line** (file d'attente) | people who asked to change when the hat couldn't serve them |
| **Super Admin** | the organiser, who is also a participant |

## 3. Goals, non-goals, anti-goals

Goals:
- Everyone ends with exactly one person to give to, never themselves, and
  everyone receives exactly one present.
- The reveal is a moment: a 3D bauble that spins and stops on the name.
- The draws stay secret from everyone using the app, the Super Admin included.
- It looks and feels like Christmas, and works on any phone.

Non-goals:
- Exclusions (couples), wish lists, gift tracking, emails or notifications.
- Several events in one sheet. Real security: 4-digit codes stop friends
  opening each other's page for a laugh, nothing more.

Anti-goals:
- Someone draws themselves, or the last person in has no valid name left.
- A response sent to a browser names anyone else's person.
- A change is spent and nothing happens, or something happens without it
  being spent.
- Real names in the repo, which is public for GitHub Pages.

## 4. Constraints

- Apps Script web app bound to the sheet, executing as the organiser, open
  to anyone with the link (`USER_DEPLOYING`, `ANYONE_ANONYMOUS`).
- Every call runs under the script lock on a fresh read. No network calls.
- French UI with "tu", French comments and README.
- Offline Node tests that load the real `.gs` files into a sandbox.
- The admin password lives in Script Properties, set from the sheet menu.

## 5. Approaches

1. **New repo shaped like Halloween, without its history — chosen.** It
   keeps what already works there: sheet access, codes, the password in
   Script Properties, the lock, the test sandbox, the local preview, the
   GitHub Pages wrapper.
2. Fork the Halloween repo. Rejected: villain and Gemini history in a
   Christmas app.
3. Another stack (Firebase, a small server). Rejected: breaks "results in a
   Google Sheet in my Drive" and adds something to host.

## 6. The sheet

**Participants** (the organiser fills it from the menu): `Nom | Code | Première visite | Famille`.
`Famille` is typed by hand; it steers the draw towards gifts between families
and is never shown (see `2026-11-28-familles-design.md`).
Codes are unique, 4 digits, never starting with 0 (Sheets would drop it), and
stored as text.

**Tirages** (written by the app, hidden), one row per person who has drawn:
`Offrant | Destinataire | A changé | En attente depuis | Pourquoi | À dévoiler | Modifié le`.
`Pourquoi` is the last reason the person changed (premier, changement,
échange, remélangé) and picks the line shown above the name (none for a
first draw or a redraw: the organiser's reshuffles aren't announced). `À dévoiler`
means the page replays the reveal; the page clears it once played.

## 7. The rules (`Tirage.gs`, pure)

- **Picking from the hat.** Uniformly among the names that aren't the drawer,
  aren't excluded for this pick, and leave everyone still to draw matchable
  to the rest of the hat with nobody getting themselves (bipartite matching).
  Without that guard the last person can be left facing only their own name.
- **First visit.** A participant with no person draws one when they log in.
- **Change**, once: the old person goes back into the hat and they draw
  another (never the old one). If the hat can't serve them, they swap with
  the oldest person in the waiting line for whom neither gets themselves. If
  there's none, they join the line and keep their person until a swap or a
  reshuffle. A wait can't be cancelled.
- **Reshuffle a selection** (Super Admin, 3 or more people): their persons
  are redistributed among them; nobody gets their old person or themselves;
  everyone else is untouched; each member gets their change back and sees
  the reveal on their next visit. Members who hadn't drawn yet draw now,
  which also unblocks someone added after everyone else drew.
- **Reset everything**: clears Tirages. Everyone draws again on their next
  visit and sees the reveal again, with no line about the reset.
- **Integrity**: a sheet edited by hand into an impossible state (someone
  giving to themselves, a name given twice, a name no longer in
  Participants) is refused rather than guessed at. Participants get a
  general message; the Super Admin sees the detail and can reset.

## 8. What a participant sees

- **Login**: the 4-digit code alone, kept in `sessionStorage`.
- **Header**: "Noël 2026 · J-XX" counting down to 25 December, "Secret
  Santa", "Chacun tire un nom en secret."
- **Reveal**: the 3D bauble with "Cliquer pour révéler" on its band; the
  invite disappears on click; the bauble spins about 30 turns with motion
  blur, stops exactly on the name, which grows slightly. No sway; the cap
  and ring turn with it; no window reflection. Without WebGL2: a gift to
  open, then the name in gold letters.
- **Below the name**: "Envie d'un autre nom ? Changer de secret santa (une
  seule fois)"; nothing once the change is used (no option left, nothing to
  say), or the waiting message. After a change, no line above the name: the
  person has just clicked « Changer ». The confirmation says what will happen (hat, swap or waiting
  line), from a dry run on the server.
- **What the browser receives**: your name, your person, why it changed, the
  flags above, and the other participants' names for the bauble's reel.
- **Freshness**: the page re-reads its state when it regains focus, unless a
  reveal or a window is open.

## 9. Super Admin

Opens from a link in the footer, with the password. Shows names, codes, and
for each "a ouvert", "pas encore" or "en attente"; counts of people who have
drawn and who are waiting. Never who gives to whom. Checkbox selection to
reshuffle 3 or more, and "Tout réinitialiser" with a second click to confirm.
A candy cane on the row of someone who has drawn resets them, with a second
click to confirm: their draw, their change and their first visit are erased,
their person goes back into the hat, and they draw again on their next visit
as the first time. Everyone else is untouched. If everyone else has already
drawn, the hat holds only their old person, so they draw it again; a
reshuffle is what gives them someone else.

Sheet menu "🎄 Noël": install the tabs, add participants (a comma-separated
prompt), set the password, generate missing codes, show the list to send
out, reset everything.

## 10. Around the app

- `docs/index.html`: the GitHub Pages wrapper with Open Graph tags and the app
  in an iframe; the web app URL is written in one place. `docs/og.png` comes
  from `tools/og-card.html`. `docs/_config.yml` keeps this folder off the site.
- `tools/build-preview.js`: a local preview running the real server code on
  an in-memory sheet (`tools/faux-classeur.js`), kept in `localStorage`.
- `tools/copier.sh`: copies each file for the Apps Script editor.

## 11. Tests

- Rules on many seeds: full draws in random orders, changes, swaps, waiting
  line, reshuffles, random sequences of all operations, with an independent
  consistency check after every step. The matchability guard is shown to
  matter by switching it off.
- Server on a fake sheet: menu, login, persistence, refusals that write
  nothing, the leak audit (each response names only its viewer, their
  person and the participant list), the admin panel unchanged when two draws
  are swapped in the sheet, a sheet broken by hand.
- Repo audit: every project file is in `copier.sh`, the clasp token is
  ignored by git and by clasp.
- Browser (outside the repo): the full path on the preview with several
  people, the bauble's last spin frame identical to its resting frame, and
  the gift fallback without WebGL.

## 12. Calls made without the organiser

- One change each; the waiting line and swap mechanics carried over from
  the first design.
- The change confirmation states the actual outcome, including a third
  wording for the swap case: "quelqu'un attend un échange : tu lui donnes X
  et tu prends sa personne".
- The admin list shows "en attente" per person, so the organiser can unblock
  a waiting person with a reshuffle.
- A reshuffle may include people who haven't drawn yet.
- The Super Admin password is checked before the lock, and a wrong one waits
  1.5 s.

## 13. Accepted leaks

- The sheet's owner can open the hidden tab.
- Someone told their change "will be a swap" learns that someone else is
  waiting, not who.
- 4-digit codes can be guessed by someone determined.
