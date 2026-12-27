# Installation

- [Before you start](#before-you-start)
- [Install](#install)
- [Hunger, thirst and stress](#hunger-thirst-and-stress)
- [Voice and radio](#voice-and-radio)
- [Fuel and seatbelt](#fuel-and-seatbelt)
- [Check that it works](#check-that-it-works)
- [Leave parts out](#leave-parts-out)
- [Update](#update)
- [Remove](#remove)

## Before you start

| You need | |
|---|---|
| [FSX Core](https://github.com/fsx-framework/fsx-core) | 1.0 or newer, with the modules `identity`, `groups` and `status` |
| [fsx_lib](https://github.com/fsx-framework/fsx-lib) | 0.1.0 or newer |
| FXServer | The build FSX Core needs, with OneSync enabled |

**Run only one HUD.** Remove others from `server.cfg`, or [turn parts of this one off](#leave-parts-out). If your scripts were written for another HUD, read [Migrating](migrating.md).

## Install

1. Copy the `fsx_hud` folder into your server's `resources`. Keep the folder name.

2. The core sends money, job and groups to the player's own game only when you allow it. Check this line in `fsx.toml`, under `[adapter]`:

   ```toml
   client_fields = ["job", "groups", "balance", "accounts"]
   ```

   Keep the other fields the line already has.

3. Approve the package. It reads the needs and the job of a player, and it may change the needs:

   ```sh
   fsx-server resources sync --config fsx.toml --resources server-data/resources --apply --only fsx_hud
   ```

4. Add it to `server.cfg`, after the core and the library:

   ```cfg
   exec settings.cfg

   ensure fsx_core
   ensure fsx_lib
   ensure fsx_hud
   ```

5. Check the file, then restart the core and the server:

   ```sh
   fsx-server check --config fsx.toml
   ```

## Hunger, thirst and stress

The core keeps these values. Copy [`setup/needs.toml`](../setup/needs.toml) to the end of `fsx.toml`, without what is there already. `status` must be in the list `modules` at the top of the file.

[Hunger, thirst and stress](needs.md) says how to set how fast they run out, what food gives, and how fast stress builds up.

## Voice and radio

The voice icon shows the range a player speaks in, and lights up while they talk. The voice script says the range in the player's state bags:

| State of the player | Meaning |
|---|---|
| `proximity` | A table with `index`: 1 for the shortest range |
| `radioChannel` | The channel, 0 for none |
| `radioActive` | `true` while the player talks on the radio |

Without them the voice icon is full, and the radio icon does not show. `voiceRanges` in `config.lua` is the number of ranges.

## Fuel and seatbelt

Fuel is the fuel level of the game. If your fuel script keeps its own, name its export:

```cfg
setr fsx:fsx_hud:vehicle.fuel "my_fuel.GetFuel"
```

The lamp for the seatbelt shows once a script says whether it is on. See [Vehicle](scripting.md#vehicle).

## Check that it works

1. Join with a character. Info and money are at the top right, the status icons at the bottom.
2. Get into a vehicle. The speedometer and the minimap show.
3. Type `/settings`. The menu opens. Choose another style under Vehicle: the speedometer changes behind the menu.

## Leave parts out

| Without | How |
|---|---|
| Info, money, speedometer, weapon, street and compass | `setr fsx:fsx_hud:modules.display "false"` |
| The minimap of this package | `setr fsx:fsx_hud:modules.minimap "false"` |
| Status icons, hunger, thirst and stress | `setr fsx:fsx_hud:modules.needs "false"` |
| The settings menu | `setr fsx:fsx_hud:modules.settings "false"` |
| Only stress | `setr fsx:fsx_hud:stress.enabled "false"` |
| Only the effects of hunger and thirst | `setr fsx:fsx_hud:effects.enabled "false"` |
| Edit Mode | `setr fsx:fsx_hud:editor.enabled "false"` |

With another HUD, turn off the first three. The settings menu still works for every other package.

## Update

1. Read the [changelog](../CHANGELOG.md).
2. Note what you changed in `config.lua`, and copy your `data/postals.json`.
3. Replace the folder and make those changes again. `settings.cfg` stays as it is.
4. Run `resources sync` again, as under [Install](#install), and restart the server.

## Remove

Remove the `ensure` line and the folder, and the block `[resources.fsx_hud]` from your approved resources. Hunger, thirst and stress stay in the core.
