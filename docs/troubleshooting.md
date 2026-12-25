# Troubleshooting

Look at the F8 console and the server console first. Lines of the package start with `[fsx_hud]`.

- [Nothing shows](#nothing-shows)
- [Info and money](#info-and-money)
- [Vehicle and weapon](#vehicle-and-weapon)
- [Minimap](#minimap)
- [Status icons](#status-icons)
- [Settings](#settings)

## Nothing shows

| Problem | What to do |
|---|---|
| No HUD at all | It shows once a character is played. Type `/hud`: the player may have hidden it. A script may hide it with `setVisible(false)` |
| No HUD while a character is played | `ensure fsx_core` and `ensure fsx_lib` must come before `ensure fsx_hud` |
| It disappears in the pause menu | That is right |
| Two HUDs | Remove the other one, or [turn off parts](installation.md#leave-parts-out) of this one |

## Info and money

| Problem | What to do |
|---|---|
| No money, or "Unemployed" with a job | `client_fields` in `fsx.toml` needs `job`, `accounts` and `balance`. See [Install](installation.md#install) |
| Cash does not show, bank does | The names of your accounts in the core are not `cash` and `bank`. Set them in `config.lua` under `money` |
| Amounts are a hundred times too high or too low | Set `money.currency.digits` to the `minor_digits` of `[economy]` in `fsx.toml` |
| The gang does not show | It needs a [name](configuration.md#a-second-group) in `config.lua` |
| Wrong server name | It is `sv_projectName`. Set `info.serverName` for another |

## Vehicle and weapon

| Problem | What to do |
|---|---|
| Fuel does not change | Your fuel script keeps its own level. Name its export in `vehicle.fuel` |
| No lamp for the seatbelt | No script has told the HUD yet. See [Vehicle](scripting.md#vehicle) |
| A weapon is called "Weapon" | It comes from a pack. Give it a [name](configuration.md#weapons-and-electric-vehicles) |
| An electric vehicle shows a fuel pump | Add its model to `electric` in `config.lua` |
| The speedometer lags | "Speedometer updates" to "Fast" in `/settings` |

## Minimap

| Problem | What to do |
|---|---|
| It shows only in vehicles | `setr fsx:fsx_hud:minimap.show "always"` |
| It is cut off or in the wrong place | Another resource changes the minimap too, or replaces its texture. Remove it, or turn `modules.minimap` off |
| It flickers | Another script calls `DisplayRadar` all the time |

## Status icons

| Problem | What to do |
|---|---|
| No food and water | The server console says why. The package needs its [approval](installation.md#install), and the core the [statuses](needs.md#add-them-to-the-core) |
| No stress | `fsx.toml` needs a block `[status.stress]` |
| Stress never falls | Set `decay_per_hour` in that block |
| No radio icon | The voice script does not set `radioChannel`. See [Voice and radio](installation.md#voice-and-radio) |
| Warnings while a player is unconscious | Name the export that says so in `effects.down` |

## Settings

| Problem | What to do |
|---|---|
| A setting does not change | Run `exec settings.cfg` in the server console. The line needs `setr`, and no `#` in front |
| One player sees something else | They chose it themselves. [Lock the setting](configuration.md#one-hud-for-everyone) to use yours for everyone |
| A setting is not in the menu | It is locked, or it is only for the server |
| `/settings` opens another menu | Another script has the same command. Set `menu.command` |
| A setting is dimmed in the menu | It has no effect right now. The line below it names the setting to change first |
| Logo, other money, second group or postal code is missing in the menu | This server has none. See [Configuration](configuration.md) |
| `/hudcfg` does nothing | It needs a permission. See [Your look for everyone](configuration.md#your-look-for-everyone) |

Still stuck? Ask on the [Discord](https://discord.gg/6qzN7UUNaG).
