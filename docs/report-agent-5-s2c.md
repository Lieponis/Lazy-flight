# Agent 5 report: S2 Part C, CHOOSE YOUR FIRST SHIP

On main, live. Andy chose:
- Layout **A**: one ship at a time.
- The fun one-liners.

He checked it on his phone in Safari: "Ok".

## What was built
- **The screen** (`src/ui/shippick.ts`):
  - It shows after PLAY only for a new game (`start.plan.state === null`: no save, after NEW GAME, or a bad save). Loading an existing save never shows it.
  - It has a big turning 3D ship (render's `buildShipModel`, read-only, its own small low-res renderer that is freed after the choice), ‹ › arrows, swipe, dots and arrow keys.
  - Below the ship: name, role, one fun line, `CARGO · CABIN · TANK`, and FLY THIS ONE, which calls `game.startNewGame(shipId)`.
  - Sideways phones get a two-column layout so the button always shows.
- **Words:** `src/ui/shippicklogic.ts`.
  - Roles: CARGO HAULER, PASSENGER LINER, EXPLORER.
  - Lines: "Never in a hurry, never empty." / "Smooth ride, warm snacks, zero cracks." / "Goes far. Asks questions later."
  - Unknown ships fall back to their shipyard description.
- **Start note:** `startNotice` takes `MESSAGE_NEW_SHIPS`. Alone, it is shown as written for 15 s. It is added after the "universe rebuilt" note when both happen. `WARN_OLD_SHIPS` already shows in the import confirm, unchanged.
- **Shipyard:** already a scrolling list of `getShipCatalog()`. I checked it with 9 ships at 320 px, and there is no "max 3" text anywhere.

## Checks
- `npm run check` green (1,478 tests, including 7 new in `tests/ui-shippick.test.ts`). "Build and publish" green.
- Headless at 320×568, 390×844 and 844×390: no text overflow and no page scroll. The chosen ship is used, and the screen does not show again after reloading.

## Notes
- The "Kept: … paint jobs …" line of the rebuilt note sits before the new-ships sentence, which says paint jobs went back to standard. This only happens when both moves happen at once (an old pre-G4 save).
