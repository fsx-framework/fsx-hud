# Migrating

For servers and scripts that used another HUD.

- [Change the HUD](#change-the-hud)
- [Change a script](#change-a-script)
- [What is different](#what-is-different)

## Change the HUD

1. Remove the other HUD from `server.cfg`, and separate resources for status, minimap or seatbelt lamps. A script that puts a seatbelt on can stay.
2. Install this package as in [Installation](installation.md).
3. Name your fuel script in [`vehicle.fuel`](installation.md#fuel-and-seatbelt).
4. Change the calls below in your scripts.

Players' settings of the other HUD do not come over.

## Change a script

Common calls of other HUDs, and what to write instead:

| Before | Now |
|---|---|
| `TriggerServerEvent('hud:server:GainStress', 5)` | On the server: `exports.fsx_hud:addStress(source, 5)` |
| `TriggerServerEvent('hud:server:RelieveStress', 5)` | On the server: `exports.fsx_hud:removeStress(source, 5)` |
| `TriggerEvent('seatbelt:client:ToggleSeatbelt')`, `TriggerEvent('hud:client:ToggleShowSeatbelt')` | `exports.fsx_hud:setVehicle({ seatbelt = on })` |
| `TriggerEvent('hud:client:UpdateNitrous', level, on)` | `exports.fsx_hud:setVehicle({ nitro = level })` |
| `TriggerEvent('hud:client:UpdateHarness', level)` | `exports.fsx_hud:setVehicle({ harness = level > 0 })` |
| `TriggerEvent('hud:client:UpdateNeeds', hunger, thirst)` | Nothing. The HUD follows the core |
| `TriggerEvent('hud:client:ShowAccounts', ...)` | `exports.fsx_hud:showMoney()` |
| `DisplayRadar(false)` during a scene | `exports.fsx_hud:setVisible(false)` |

Shooting, fast driving, crashes and wounds raise stress in this package. Remove such code from your scripts, or stress counts twice.

## What is different

| | Here |
|---|---|
| Hunger, thirst and stress | In the core, not in the metadata of a player. Items change them in `fsx.toml` |
| Stress from a client | Not possible. A client only reports what happened, and the server decides |
| `DisplayRadar` | The package turns the map on and off. Use the setting `minimap.show`, or `setVisible` |
| Settings | In `settings.cfg`, and for players in `/settings` |
