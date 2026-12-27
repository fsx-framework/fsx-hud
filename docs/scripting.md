# Scripting

- [First steps](#first-steps)
- [Vehicle](#vehicle)
- [Fuel](#fuel)
- [Weapon](#weapon)
- [Status icons](#status-icons)
- [Stress](#stress)
- [Hide the HUD](#hide-the-hud)
- [Parts of the game's own HUD](#parts-of-the-games-own-hud)
- [The settings menu](#the-settings-menu)
- [Your package in the menu](#your-package-in-the-menu)
- [Your own part of the HUD in Edit Mode](#your-own-part-of-the-hud-in-edit-mode)

## First steps

```lua
exports.fsx_hud:setVehicle({ seatbelt = true })
```

- Everything here is a client export, except those marked "server".
- A function that refuses a call returns `false` and the reason, such as `INVALID_ARGUMENT`.
- What a script sets goes away when that script stops.

## Vehicle

The game does not know a seatbelt or cruise control. Tell the HUD when one changes:

```lua
exports.fsx_hud:setVehicle({ seatbelt = true, cruise = false, km = 24389 })
```

| Field | | Shows as |
|---|---|---|
| `seatbelt` | `true` or `false` | A lamp, red while it is off, and the sound without a seatbelt |
| `harness` | `true` or `false` | A lamp in place of the seatbelt |
| `cruise` | `true` or `false` | A lamp |
| `km` | kilometres | Distance driven, in miles when the player uses mph |
| `nitro` | 0 to 100 | A bar. `false` takes it away |

Only the fields you name change. Instead of calling the export, a script can

- set the state bags `LocalPlayer.state.seatbelt`, `LocalPlayer.state.harness` or `Entity(vehicle).state.nitro`,
- or offer an export that answers such a table for a vehicle, named in the setting `vehicle.readings`:

```lua
exports('hudReadings', function(vehicle)
    return { seatbelt = beltOn, km = kilometresOf(vehicle) }
end)
```

```cfg
setr fsx:fsx_hud:vehicle.readings "my_driving.hudReadings"
```

## Fuel

Name the export of your fuel script in `vehicle.fuel`. It gets the vehicle and answers 0 to 100:

```cfg
setr fsx:fsx_hud:vehicle.fuel "my_fuel.GetFuel"
```

## Weapon

Name, picture and rounds come from the game. A script that keeps the condition of weapons adds it:

```lua
exports.fsx_hud:setWeapon({ condition = 80 })
```

| Field | |
|---|---|
| `condition` | 0 to 100 |
| `rest` | Rounds beside the weapon, for a script that keeps them in the bag. They are added to those the game has in reserve |
| `label` | A name in place of the usual one |
| `picture` | A file of `html/weapons` without `.png`, or an address |

Call it when the player draws a weapon, and `setWeapon(false)` when it goes away. Names for the weapons of a pack: [Weapons and electric vehicles](configuration.md#weapons-and-electric-vehicles).

## Status icons

Add an icon to the row of status icons:

```lua
exports.fsx_hud:setIcon('drunk', { icon = 'drop', label = 'Drunk', value = 40, colour = '#a855f7' })
exports.fsx_hud:setIcon('drunk', { value = 60 })
exports.fsx_hud:removeIcon('drunk')
```

| Field | | Default |
|---|---|---|
| `icon` | A name, or an address `nui://` or `https://`. Names: `heart`, `shield`, `drop`, `bolt`, `brain`, `mic`, `radio`, `mask`, `nitro`, and the [icons of fsx_lib](https://github.com/fsx-framework/fsx-lib/blob/main/docs/style.md) | `info` |
| `label` | The name, for screen readers | the ID |
| `value` | 0 to 100 | 100 |
| `colour` | `#rrggbb` | white |
| `text` | Up to 8 characters in a small badge | none |
| `high` | `true`: a high value is the bad one | `false` |
| `shown` | `false` hides it | `true` |

A second call changes only the fields it names. An icon belongs to the script that added it. There is room for twelve.

## Stress

| Export | | Returns |
|---|---|---|
| `addStress(source, points)` | server | `true`, or `false` and the reason |
| `removeStress(source, points)` | server | `true`, or `false` and the reason |
| `getStress()` | client | 0 to 100, or `nil` without the status `stress` |

```lua
RegisterNetEvent('yoga:done', function()
    local src = source
    if not finishedYoga(src) then return end -- your own check
    exports.fsx_hud:removeStress(src, 25)
end)
```

The core keeps the value. Items lower it with `status = { stress = -20 }`, see [Installation](installation.md#hunger-thirst-and-stress).

## Hide the HUD

| Export | |
|---|---|
| `setVisible(on)` | Hides the HUD with `false`, until the same script calls it with `true` or stops |
| `isVisible()` | Whether it shows |
| `setCinema(on, size)` | Cinematic bars. `size` from 4 to 25 |
| `isCinema()` | Whether the bars show |
| `showMoney()` | Shows the money for a moment |
| `getSettings()` | What this player's display shows, as a table |

The HUD waits while the player state `fsx:choosing` is `true`. fsx_characters sets it until the character is in the world.

A script with a page over the whole screen sets `fsx:page` while it is open, and the HUD hides behind it:

```lua
LocalPlayer.state:set('fsx:page', true, false)  -- open
LocalPlayer.state:set('fsx:page', nil, false)   -- closed, and when your script stops
```

The event `fsx_hud:visible` tells your own page when to hide too:

```lua
AddEventHandler('fsx_hud:visible', function(on)
    SendNUIMessage({ type = 'visible', on = on })
end)
```

The event `fsx:needHurts` comes each time an empty need takes health, with `'hunger'` or `'thirst'`:

```lua
AddEventHandler('fsx:needHurts', function(need) end)
```

The game itself knows no year after 2025. A server script that keeps the date writes it here, and the HUD shows it:

```lua
GlobalState['fsx:time'] = { date = { day = 26, month = 12, year = 2026 } }
```

## Parts of the game's own HUD

```lua
exports.fsx_hud:hideGamePart(19) -- the weapon wheel
exports.fsx_hud:showGamePart(19)
```

The number is that of the [HUD component](https://docs.fivem.net/docs/game-references/hud-components/). Street, vehicle names and money are hidden already, see [the settings](configuration.md#the-games-own-hud).

## The settings menu

| Export | |
|---|---|
| `openSettings(name)` | Opens the menu, at the settings of this package when you name one |
| `closeSettings()` | Closes it |
| `isSettingsOpen()` | Whether it is open |

## Your package in the menu

A package shows in the menu when it keeps its settings with the [options module of fsx_lib](https://github.com/fsx-framework/fsx-lib/blob/main/docs/modules.md). It needs nothing from this package.

`fxmanifest.lua`:

```lua
dependency 'fsx_lib'
fsx_settings 'settings.json'
shared_script 'config.lua'
shared_script '@fsx_lib/modules/options/shared.lua'
files { 'settings.json' }
```

`settings.json`:

```json
{
  "label": "Fishing",
  "groups": [
    {
      "label": "On the screen",
      "settings": [
        { "key": "bar.show", "type": "boolean", "player": true, "default": true, "label": "Show the bar" },
        { "key": "bar.colour", "type": "colour", "player": true, "default": "#22d3ee", "label": "Colour" },
        { "key": "bite.seconds", "type": "number", "default": 8, "min": 1, "max": 60, "step": 1, "label": "Seconds until a bite" }
      ]
    }
  ]
}
```

Settings with `"player": true` are in the menu. The others are only for `settings.cfg`. `Config.bar.show` has the player's value on the client.

## Your own part of the HUD in Edit Mode

A setting of the type `place` belongs to Edit Mode. The page reports where its part is with `watchLayout` of fsx_lib, and puts it where the setting says with `applyPlace`. See [style](https://github.com/fsx-framework/fsx-lib/blob/main/docs/style.md).

These client events say what is open:

| Event | |
|---|---|
| `fsx_lib:settingsShown (on)` | The menu or Edit Mode is open. Show a sample of your part, so that the player sees what they change |
| `fsx_lib:layoutEditing (on)` | Edit Mode is open. Show hidden parts too |
