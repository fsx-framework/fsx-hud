# Configuration

- [Change a setting](#change-a-setting)
- [What players can change](#what-players-can-change): [one HUD for everyone](#one-hud-for-everyone), [your look for everyone](#your-look-for-everyone)
- [Settings](#settings): [Screen](#screen), [Info](#info), [Money](#money), [Panels](#panels), [Vehicle](#vehicle), [Street and compass](#street-and-compass), [Minimap](#minimap), [Weapon](#weapon), [Status icons](#status-icons), [When an icon shows](#when-an-icon-shows), [Icon colours](#icon-colours), [Places](#places), [Places of single parts](#places-of-single-parts), [Stretch](#stretch), [Parts of the package](#parts-of-the-package), [the game's own HUD](#the-games-own-hud), [Hunger and thirst](#hunger-and-thirst), [Stress](#stress), [Settings menu](#settings-menu), [Edit Mode](#edit-mode), [Commands and keys](#commands-and-keys)
- [Speedometers](#speedometers)
- [Status icon styles](#status-icon-styles)
- [How a place is written](#how-a-place-is-written)
- [A second group](#a-second-group)
- [Postal codes](#postal-codes)
- [Weapons and electric vehicles](#weapons-and-electric-vehicles)
- [Texts and languages](#texts-and-languages)

## Change a setting

Copy the line you want from [`settings.example.cfg`](../fsx_hud/settings.example.cfg) into your `settings.cfg` and change the value:

```cfg
setr fsx:fsx_hud:vehicle.style "ring"
setr fsx:fsx_hud:minimap.shape "circle"
```

Then run `exec settings.cfg` in the server console. It counts at once. Only commands and keys need a restart of the package.

A wrong value is ignored: the default stays, and the server console names the setting.

## What players can change

Players change the settings marked "yes" below with `/settings`. Everything else is yours alone.

| | |
|---|---|
| Your value | What every player starts with |
| A player's value | Counts over yours, for that player. Kept on their computer |
| A locked setting | Your value for everyone. Players no longer see it |

### One HUD for everyone

Nothing is locked by default. This line keeps players from changing anything of the HUD:

```cfg
setr fsx:fsx_hud:locked "*"
```

To lock only some settings, name them:

```cfg
setr fsx:fsx_hud:locked "vehicle.style, minimap.shape, minimap.show"
```

Other packages in the menu have a line of their own, such as `setr fsx:fsx_lib:locked "*"`. A package with everything locked is not in the menu. Set the line to `""`, and players have their own choices back.

### Your look for everyone

Make the HUD in the game instead of writing lines:

1. Allow yourself the command in `server.cfg`: `add_ace group.admin command.hudcfg allow`
2. Set up the HUD with `/settings` and Edit Mode.
3. Type `/hudcfg`. Your choices for every package are on your clipboard as lines for `settings.cfg`.
4. Paste them into `settings.cfg` and run `exec settings.cfg`.

Players who chose something themselves keep it.

## Settings


### Screen

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `look.size` | `100` | 60–150 % | yes | Size of everything. On top of the size of each part |
| `hud.refresh` | `normal` | `fast`, `normal`, `slow` | yes | How often the speedometer is read: every 50, 100 or 250 ms |
| `cinema.size` | `12` | 4–25 % | yes | Cinematic bars. How high the black bars are |

### Info

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `show.info` | `true` | `true`, `false` | yes | Show the info |
| `info.when` | `always` | `always`, `key` | yes | When. Set the key in the key bindings of the game, under FiveM |
| `show.logo` | `true` | `true`, `false` | yes | Logo. Shows when the server has one |
| `show.server` | `true` | `true`, `false` | yes | Server name |
| `show.id` | `true` | `true`, `false` | yes | Player ID |
| `show.online` | `true` | `true`, `false` | yes | Players online |
| `show.clock` | `true` | `true`, `false` | yes | Clock |
| `show.date` | `true` | `true`, `false` | yes | Date |
| `show.job` | `true` | `true`, `false` | yes | Job and duty |
| `show.group` | `true` | `true`, `false` | yes | A second group next to the job. It needs a [name in `config.lua`](#a-second-group) |
| `info.arrange` | `lines` | `lines`, `row`, `column` | yes | Arrange it in |
| `info.clock` | `game` | `game`, `real` | yes | The time of the game or of the computer. The date follows it |
| `info.hours` | `24` | `24`, `12` | yes | Hours |
| `info.date` | `dmy` | `dmy`, `mdy`, `ymd` | yes | Day, month and year, in this order |
| `info.serverName` | empty | text |  | Name to show. Empty: sv_projectName, or sv_hostname without one |
| `info.logo` | empty | text |  | Address of the logo. A picture, https:// or nui://. Empty for none |

### Money

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `show.cash` | `true` | `true`, `false` | yes | Cash |
| `show.bank` | `true` | `true`, `false` | yes | Bank |
| `show.other` | `true` | `true`, `false` | yes | The account of `money.other` |
| `money.when` | `always` | `always`, `change` | yes | When |
| `money.change` | `true` | `true`, `false` | yes | Show what came or went |
| `money.cents` | `false` | `true`, `false` | yes | Cents |
| `money.tint` | `true` | `true`, `false` | yes | Colour the money fields |
| `money.other` | empty | text |  | Third account. An account kind of the core, such as dirty. Empty for none |
| `money.currency.symbol` | `$` | text |  | Money symbol |
| `money.currency.digits` | `2` | 0–4 |  | Decimals of the money. The same as `minor_digits` under `[economy]` in `fsx.toml` |
| `money.command` | `money` | a word |  | Command that shows the money for a moment. Empty for none |

### Panels

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `look.colour` | `#0c0d0f` | `#rrggbb` | yes | Panel colour |
| `look.opacity` | `88` | 0–100 % | yes | Panel opacity |
| `look.text` | `#f5f5f6` | `#rrggbb` | yes | Text colour |
| `look.corners` | `12` | 0–24 px | yes | Rounded corners |
| `look.icons` | `true` | `true`, `false` | yes | Icons in the info |

### Vehicle

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `show.vehicle` | `true` | `true`, `false` | yes | Speedometer |
| `vehicle.style` | `gauge` | `gauge`, `sport`, `blocks`, `digital`, `capsule`, `ring` | yes | The [speedometer](#speedometers) |
| `vehicle.unit` | `kmh` | `kmh`, `mph` | yes | Speed in km/h or mph. Distances follow it |
| `vehicle.knots` | `true` | `true`, `false` | yes | Knots in boats and aircraft |
| `vehicle.altitude` | `m` | `m`, `ft` | yes | Altitude in |
| `vehicle.colour` | empty | `#rrggbb` or empty | yes | Colour of the dial. Empty uses the colour of the server. The `gauge` style is white |
| `vehicle.panel` | `false` | `true`, `false` | yes | Dark panel behind it |
| `vehicle.lamps` | `true` | `true`, `false` | yes | Indicators, lights, cruise control, seatbelt, doors and engine |
| `vehicle.distance` | `true` | `true`, `false` | yes | The distance driven, in the `gauge` style, when [a script counts it](scripting.md#vehicle) |
| `vehicle.passenger` | `true` | `true`, `false` | yes | Also as a passenger |
| `vehicle.lowFuelNotice` | `true` | `true`, `false` | yes | Say when the fuel is low |
| `vehicle.beltSound` | `false` | `true`, `false` | yes | A sound above 20 km/h without a seatbelt, when a script tells about it |
| `vehicle.maxSpeed` | `260` | 100–600 km/h |  | Full dial at |
| `vehicle.lowFuel` | `15` | 0–100 % |  | Fuel warning from |
| `vehicle.badEngine` | `40` | 0–100 % |  | Engine warning from |
| `vehicle.fuel` | empty | `resource.export` |  | Fuel from. resource.export of a fuel script that answers 0 to 100 for a vehicle. Empty: the fuel level of the game |
| `vehicle.readings` | empty | `resource.export` |  | `resource.export` of a script that [tells about the seatbelt and more](scripting.md#vehicle). Empty for none |

### Street and compass

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `show.location` | `true` | `true`, `false` | yes | Street and compass |
| `location.when` | `always` | `vehicle`, `always` | yes | When |
| `show.street` | `true` | `true`, `false` | yes | Street and area |
| `location.crossing` | `true` | `true`, `false` | yes | Crossing street |
| `location.background` | `0` | 0–100 % | yes | Darkness behind it |
| `show.waypoint` | `true` | `true`, `false` | yes | Way to the waypoint |
| `show.postal` | `true` | `true`, `false` | yes | The nearest [postal code](#postal-codes) |
| `show.compass` | `true` | `true`, `false` | yes | Compass |
| `compass.style` | `degrees` | `letter`, `degrees`, `tape` | yes | `letter` and `degrees` stand beside the street, `tape` is a part of its own |
| `compass.follow` | `body` | `body`, `camera` | yes | Compass follows |

### Minimap

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `minimap.show` | `always` | `always`, `vehicle`, `never` | yes | Show it |
| `minimap.shape` | `rect` | `rect`, `circle` | yes | Shape |
| `minimap.north` | `false` | `true`, `false` | yes | North is always up |
| `minimap.northMark` | `true` | `true`, `false` | yes | Mark for the north |
| `minimap.hideBars` | `true` | `true`, `false` |  | Hide the game's own health bars |

### Weapon

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `show.weapon` | `true` | `true`, `false` | yes | Weapon in hand |
| `weapon.picture` | `true` | `true`, `false` | yes | Picture |
| `weapon.condition` | `true` | `true`, `false` | yes | A bar for the condition, when [a script tells it](scripting.md#weapon) |
| `weapon.panel` | `true` | `true`, `false` | yes | Dark panel behind it |

### Status icons

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `status.show` | `true` | `true`, `false` | yes | Show the status icons |
| `status.style` | `ring` | `ring`, `dots`, `fill`, `square`, `hexagon`, `bar` | yes | The [shape of the icons](#status-icon-styles) |
| `status.direction` | `row` | `row`, `column` | yes | Direction |
| `status.gap` | `0.5` | 0–2 rem | yes | Space between icons. 1 rem is 16 px on a 1080p screen |
| `status.values` | `false` | `true`, `false` | yes | Numbers |
| `status.backdrop` | `false` | `true`, `false` | yes | Dark backdrop. Keeps the icons readable over bright scenes |
| `status.colour` | `#0a0b0e` | `#rrggbb` | yes | Backdrop colour |
| `status.opacity` | `52` | 0–100 % | yes | Backdrop opacity |

### When an icon shows

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `items.health.show` | `always` | `always`, `auto`, `never` | yes | Health. `auto`: when hurt |
| `items.armour.show` | `always` | `always`, `auto`, `never` | yes | Armour. `auto`: when worn |
| `items.hunger.show` | `always` | `always`, `auto`, `never` | yes | Food. `auto`: when low |
| `items.thirst.show` | `always` | `always`, `auto`, `never` | yes | Water. `auto`: when low |
| `items.stamina.show` | `always` | `always`, `auto`, `never` | yes | Stamina. `auto`: when used |
| `items.air.show` | `always` | `always`, `auto`, `never` | yes | Air. `auto`: under water |
| `items.stress.show` | `always` | `always`, `auto`, `never` | yes | Stress. `auto`: when stressed |
| `items.voice.show` | `always` | `always`, `auto`, `never` | yes | Voice. `auto`: while talking |
| `items.radio.show` | `always` | `always`, `auto`, `never` | yes | Radio. `always`: while in a channel. `auto`: while talking on it |
| `items.parachute.show` | `always` | `always`, `never` | yes | Parachute, while the player has one |
| `items.health.at` | `100` | 1–100 % | yes | `auto` shows health below this |
| `items.hunger.at` | `50` | 1–100 % | yes | `auto` shows food below this |
| `items.thirst.at` | `50` | 1–100 % | yes | `auto` shows water below this |
| `items.stress.at` | `1` | 1–100 % | yes | `auto` shows stress from this on |

### Icon colours

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `items.health.colour` | `#f43f5e` | `#rrggbb` | yes | Health |
| `items.armour.colour` | `#3b82f6` | `#rrggbb` | yes | Armour |
| `items.hunger.colour` | `#f59e0b` | `#rrggbb` | yes | Food |
| `items.thirst.colour` | `#22d3ee` | `#rrggbb` | yes | Water |
| `items.stamina.colour` | `#84cc16` | `#rrggbb` | yes | Stamina |
| `items.air.colour` | `#7dd3fc` | `#rrggbb` | yes | Air |
| `items.stress.colour` | `#c084fc` | `#rrggbb` | yes | Stress |
| `items.voice.colour` | `#f5f5f6` | `#rrggbb` | yes | Voice |
| `items.radio.colour` | `#4ade80` | `#rrggbb` | yes | Radio |
| `items.parachute.colour` | `#f5f5f6` | `#rrggbb` | yes | Parachute |

### Places

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `info.place` | `tr 98.49 2.5 1` | a [place](#how-a-place-is-written) | yes | Info |
| `vehicle.place` | `br 98.54 97.5 1.04` | a [place](#how-a-place-is-written) | yes | Speedometer |
| `weapon.place` | `tr 98.54 21.94 1` | a [place](#how-a-place-is-written) or empty | yes | Empty: above the speedometer |
| `minimap.place` | `bl 1.51 97.49 1.19` | a [place](#how-a-place-is-written) | yes | Minimap |
| `location.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Street and compass. Empty: above the minimap |
| `compass.place` | `tc 50 2.5 1` | a [place](#how-a-place-is-written) | yes | Compass tape |
| `status.place` | `bc 49.68 97.59 1.02` | a [place](#how-a-place-is-written) | yes | Status icons |

### Places of single parts

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `pills.logo.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Logo. Empty: in the info |
| `pills.server.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Server name. Empty: in the info |
| `pills.id.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Player ID. Empty: in the info |
| `pills.online.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Players online. Empty: in the info |
| `pills.clock.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Clock. Empty: in the info |
| `pills.date.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Date. Empty: in the info |
| `pills.job.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Job and duty. Empty: in the info |
| `pills.group.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Second group. Empty: in the info |
| `pills.cash.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Cash. Empty: in the info |
| `pills.bank.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Bank. Empty: in the info |
| `pills.other.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Other money. Empty: in the info |
| `items.health.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Health. Empty: with the other icons |
| `items.armour.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Armour. Empty: with the other icons |
| `items.hunger.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Food. Empty: with the other icons |
| `items.thirst.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Water. Empty: with the other icons |
| `items.stamina.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Stamina. Empty: with the other icons |
| `items.air.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Air. Empty: with the other icons |
| `items.stress.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Stress. Empty: with the other icons |
| `items.voice.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Voice. Empty: with the other icons |
| `items.radio.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Radio. Empty: with the other icons |
| `items.parachute.place` | empty | a [place](#how-a-place-is-written) or empty | yes | Parachute. Empty: with the other icons |

### Stretch

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `info.stretch` | `1` | 0.4–2.5 | yes | Info, stretched |
| `vehicle.stretch` | `1` | 0.4–2.5 | yes | Speedometer, stretched |
| `weapon.stretch` | `1` | 0.4–2.5 | yes | Weapon, stretched |
| `minimap.stretch` | `1` | 0.4–2.5 | yes | Minimap, stretched |
| `location.stretch` | `1` | 0.4–2.5 | yes | Street, stretched |
| `compass.stretch` | `1` | 0.4–2.5 | yes | Compass tape, stretched |
| `status.stretch` | `1` | 0.4–2.5 | yes | Status icons, stretched |
| `pills.logo.stretch` | `1` | 0.4–2.5 | yes | Logo, stretched |
| `pills.server.stretch` | `1` | 0.4–2.5 | yes | Server name, stretched |
| `pills.id.stretch` | `1` | 0.4–2.5 | yes | Player ID, stretched |
| `pills.online.stretch` | `1` | 0.4–2.5 | yes | Players online, stretched |
| `pills.clock.stretch` | `1` | 0.4–2.5 | yes | Clock, stretched |
| `pills.date.stretch` | `1` | 0.4–2.5 | yes | Date, stretched |
| `pills.job.stretch` | `1` | 0.4–2.5 | yes | Job and duty, stretched |
| `pills.group.stretch` | `1` | 0.4–2.5 | yes | Second group, stretched |
| `pills.cash.stretch` | `1` | 0.4–2.5 | yes | Cash, stretched |
| `pills.bank.stretch` | `1` | 0.4–2.5 | yes | Bank, stretched |
| `pills.other.stretch` | `1` | 0.4–2.5 | yes | Other money, stretched |
| `items.health.stretch` | `1` | 0.4–2.5 | yes | Health, stretched |
| `items.armour.stretch` | `1` | 0.4–2.5 | yes | Armour, stretched |
| `items.hunger.stretch` | `1` | 0.4–2.5 | yes | Food, stretched |
| `items.thirst.stretch` | `1` | 0.4–2.5 | yes | Water, stretched |
| `items.stamina.stretch` | `1` | 0.4–2.5 | yes | Stamina, stretched |
| `items.air.stretch` | `1` | 0.4–2.5 | yes | Air, stretched |
| `items.stress.stretch` | `1` | 0.4–2.5 | yes | Stress, stretched |
| `items.voice.stretch` | `1` | 0.4–2.5 | yes | Voice, stretched |
| `items.radio.stretch` | `1` | 0.4–2.5 | yes | Radio, stretched |
| `items.parachute.stretch` | `1` | 0.4–2.5 | yes | Parachute, stretched |

### Parts of the package

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `modules.display` | `true` | `true`, `false` |  | Info, money, speedometer, weapon, street and compass |
| `modules.minimap` | `true` | `true`, `false` |  | Minimap. Off: the map stays as the game has it, for servers with another minimap |
| `modules.needs` | `true` | `true`, `false` |  | Status icons, effects of hunger and thirst, stress |
| `modules.settings` | `true` | `true`, `false` |  | Settings menu |

### The game's own HUD

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `game.names` | `true` | `true`, `false` |  | Hide street, area and vehicle names |
| `game.money` | `true` | `true`, `false` |  | Hide the game's money |
| `game.wanted` | `false` | `true`, `false` |  | Hide the wanted stars |
| `game.reticle` | `false` | `true`, `false` |  | Hide the dot while aiming |

### Hunger and thirst

How fast they run out is set in `fsx.toml`. [Hunger, thirst and stress](needs.md) has both sides.

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `effects.enabled` | `true` | `true`, `false` |  | Empty needs have effects |
| `effects.warnings` | `true` | `true`, `false` |  | Say when a need runs low |
| `effects.low` | `20` | 1–99 % |  | First warning below |
| `effects.veryLow` | `10` | 1–99 % |  | Second warning below |
| `effects.screen` | `true` | `true`, `false` |  | Blur the screen a little when a need is nearly empty |
| `effects.hunger` | `2` | 0–50 |  | Health lost without food. Each time. A full ped has 100 |
| `effects.thirst` | `2` | 0–50 |  | Health lost without water. Each time |
| `effects.seconds` | `10` | 1–600 s |  | Time between two losses of health |
| `effects.down` | empty | `resource.export` |  | Player is down from. resource.export that answers true while a player is down: no warnings and no damage then. Empty for none |

### Stress

How fast it fades is set in `fsx.toml`. [Hunger, thirst and stress](needs.md) has both sides.

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `stress.enabled` | `true` | `true`, `false` |  | Stress builds up. It needs a status "stress" in fsx.toml |
| `stress.multiplier` | `1` | 0–10 |  | Stress multiplier. 2 is twice as fast, 0.5 half as fast |
| `stress.shooting` | `0.4` | 0–10 |  | Points per shot. Stress goes from 0 to 100 |
| `stress.speeding` | `1` | 0–10 |  | Points per 10 seconds of speeding |
| `stress.speedKmh` | `140` | 60–400 km/h |  | Speeding from |
| `stress.speedUnbelted` | `80` | 20–400 km/h |  | Speeding without a seatbelt from |
| `stress.crash` | `4` | 0–25 |  | Points per crash |
| `stress.hurt` | `1` | 0–10 |  | Points per 10 % of health lost |
| `stress.maxPerMinute` | `60` | 1–600 |  | Most points per minute |
| `stress.exemptJobs` | `police, ambulance` | text |  | Jobs without stress. Group IDs, while on duty |
| `stress.exemptWeapons` | `weapon_stungun, weapon_fireextinguisher, weapon_petrolcan` | text |  | Weapons without stress |
| `stress.exemptClasses` | `13, 14, 15, 16, 18, 21` | text |  | Vehicle classes without speeding, as numbers of the game: bicycles, boats, helicopters, planes, emergency vehicles, trains |
| `stress.effectsFrom` | `50` | 10–100 % |  | Effects start at |
| `stress.shakeCamera` | `true` | `true`, `false` |  | Camera shake |
| `stress.blurScreen` | `true` | `true`, `false` |  | Blur |
| `stress.stumble` | `false` | `true`, `false` |  | Players stumble at 100 % |

### Settings menu

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `menu.command` | `settings` | a word |  | Command that opens it. Empty for none |
| `menu.title` | empty | text |  | Title. Empty: "Settings", in the language of the server |
| `menu.looks` | `true` | `true`, `false` |  | Ready-made looks |
| `menu.share` | `true` | `true`, `false` |  | Codes to share a look |
| `menu.leaveOut` | empty | text |  | Packages left out. Resource names. Choices made before still count |
| `menu.exportCommand` | `hudcfg` | a word |  | Command that [copies your own look](#your-look-for-everyone) as lines for `settings.cfg`. Empty for none |

### Edit Mode

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `editor.enabled` | `true` | `true`, `false` |  | Players can move and resize the HUD |
| `editor.snap` | `true` | `true`, `false` |  | Snap to the grid at first |
| `editor.safe` | `true` | `true`, `false` |  | Show the safe zone at first |
| `editor.zones` | `false` | `true`, `false` |  | Show the anchor zones at first |
| `editor.rows` | `54` | 18–108 |  | Grid squares down the screen |
| `editor.overlap` | `25` | 5–90 % |  | Parts combine from. How much of the smaller part lies over the other when it is dropped |
| `editor.pop` | `true` | `true`, `false` |  | Parts pop when they combine or come loose |

### Commands and keys

| Setting | Default | Values | Players | Meaning |
|---|---|---|---|---|
| `hud.command` | `hud` | a word |  | Command that hides the HUD. Empty for none |
| `cinema.command` | `cinematic` | a word |  | Command for the cinematic bars. Empty for none |
| `key.hud` | empty | a key |  | Key that hides the HUD, for new players. Everyone can change it in the settings of the game. Empty for none |
| `key.cinema` | empty | a key |  | Key that shows the cinematic bars, for new players. Everyone can change it in the settings of the game. Empty for none |
| `key.info` | empty | a key |  | Key that shows the info while it is held, for new players. Everyone can change it in the settings of the game. Empty for none |
| `key.menu` | empty | a key |  | Key that opens the settings, for new players. Everyone can change it in the settings of the game. Empty for none |

## Speedometers

![The six speedometers](images/dials.jpg)

`vehicle.style` in the order of the picture: `gauge`, `sport`, `blocks`, `digital`, `capsule`, `ring`.

Each shows the fuel and the state of the engine. Both turn red when they are low (`vehicle.lowFuel`, `vehicle.badEngine`).

`vehicle.colour` is the colour of the dial. Empty, it has the colour of the server (`setr fsx:fsx_lib:theme.accent`). Boats and aircraft show knots, aircraft also altitude, heading and landing gear, electric vehicles their charge. Bicycles have no gear and no fuel.

## Status icon styles

![The six styles of the status icons](images/icons.jpg)

`status.style` in the order of the picture: `ring`, `dots`, `fill`, `square`, `hexagon`, `bar`.

`items.<icon>.show` decides when an icon shows: `always`, `auto` for only when it matters, or `never`. `items.<icon>.at` is the value below which `auto` shows it.

## How a place is written

It is easiest to move a part in Edit Mode and copy the line with [`/hudcfg`](#your-look-for-everyone). By hand, a place is a corner, two positions and a size:

```cfg
setr fsx:fsx_hud:info.place "tr 98.5 2.5 1"
```

| Part | Meaning |
|---|---|
| `tr` | The point of the part that is placed: `t`, `m` or `b` for top, middle, bottom, then `l`, `c` or `r` for left, centre, right |
| `98.5` | Percent of the screen from the left |
| `2.5` | Percent of the screen from the top |
| `1` | Size, from 0.5 to 2.5 |

`stretch` is the width of the part compared with its height, from 0.4 to 2.5. It counts for a part with a place of its own:

```cfg
setr fsx:fsx_hud:minimap.stretch "1.4"
```

An empty place means that the part stands where it belongs: the street above the minimap, the weapon above the speedometer, a single field or icon in its row.

## A second group

Beside the job the HUD can show one more group of the player, such as a gang. Give the groups that may show a name in `config.lua`:

```lua
Config.groups = {
    ballas = 'Ballas',
    vagos = 'Los Santos Vagos',
}
```

The names on the left are the group IDs of `fsx.toml`. The core must send `groups`, see [Installation](installation.md#install).

## Postal codes

Put your codes into `data/postals.json` and restart the package:

```json
[
  { "code": "8021", "x": 215.8, "y": -810.1 },
  { "code": "8022", "x": 298.2, "y": -584.5 }
]
```

The nearest code shows beside the street. `show.postal` turns it off. Use the codes of your postal map, so both agree.

## Weapons and electric vehicles

Weapons and vehicles of your packs go into `config.lua`:

```lua
Config.weapons = {
    WEAPON_MYRIFLE = { 'My Rifle', 'carbine_rifle' },
    WEAPON_MYBAT = { 'My Bat', 'nui://my_weapons/images/bat.png' },
}
Config.electric = { 'my_ecar' }
```

The picture is a file of `html/weapons` without `.png`, or an address.

## Texts and languages

The texts are in `locales`. The language is that of the server, `setr fsx_locale "de"`. For another language, copy `en.json`, translate the right side and name the file after the language, such as `it.json`.

The names of the settings in the menu are in `settings.json`.
