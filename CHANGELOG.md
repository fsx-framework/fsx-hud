# Changelog

## 0.2.0

- **New default look:** the minimap, the street, armour, stamina and air always show, with the date, the compass in degrees and no backdrop behind the icons. Lines in `settings.cfg` and choices of players stay.
- **Street:** easier to read, with a background if you want one: `location.background`.
- **Weapon:** in a vehicle it shows the rounds in the magazine, not `0`. Stun guns, fire extinguishers and jerry cans no longer show rounds.
- **Weapon panel:** no longer covers the money on low screens.
- **Food icon:** filled with its colour, like the other status icons.
- **Stopping:** `fsx_hud` cleans up on the player's side when it stops.

For scripts, all in [Scripting](docs/scripting.md):

- The HUD hides while a script sets `fsx:page` for a page over the whole screen.
- The event `fsx:needHurts` comes when an empty need takes health.
- `setWeapon` takes `rest`, for rounds in the bag.
- The date can come from a time script, in `GlobalState['fsx:time']`.

## 0.1.1

- The buttons of Edit Mode no longer cover each other: `Done` can be clicked everywhere.

## 0.1.0

First version. Needs FSX Core 1.0 and fsx_lib 0.1.0 or newer.

- **Display:** server, player, clock, date, job, group, money, weapon, street, compass, waypoint and postal code.
- **Vehicle:** six speedometers for cars, bikes, boats, aircraft and electric vehicles.
- **Minimap:** rectangle or circle, with its own place and size.
- **Status icons:** ten icons in six styles, and icons of other scripts.
- **Hunger, thirst and stress:** warnings, loss of health and effects on the screen.
- **Settings menu:** `/settings` for every package, ready-made looks, codes to share a look.
- **Edit Mode:** move, resize, stretch, combine and hide parts of the HUD.
- **Screen:** cinematic bars and `/hud`.
- **For owners:** settings in `settings.cfg`, each part on its own switch, locks, and `/hudcfg` to copy a look.
- **Scripting:** exports for vehicles, weapons, icons, stress and the settings menu.
- **Languages:** English, German, Spanish, French.
