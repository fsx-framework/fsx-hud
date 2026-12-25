# fsx_hud

<p>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/Version-0.1.0-CB0219?style=flat-square&labelColor=000000" alt="Version: 0.1.0"></a>
  <a href="https://github.com/fsx-framework/fsx-core"><img src="https://img.shields.io/badge/FSX_Core-1.0+-CB0219?style=flat-square&labelColor=000000" alt="FSX Core: 1.0+"></a>
  <a href="https://github.com/fsx-framework/fsx-lib"><img src="https://img.shields.io/badge/fsx__lib-0.1+-CB0219?style=flat-square&labelColor=000000" alt="fsx_lib: 0.1+"></a>
  <a href="https://docs.fivem.net/docs/"><img src="https://img.shields.io/badge/FiveM-cerulean-F40552?style=flat-square&labelColor=000000&logo=fivem&logoColor=white" alt="FiveM: cerulean"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-555555?style=flat-square&labelColor=000000" alt="License: Apache 2.0"></a>
  <a href="https://discord.gg/6qzN7UUNaG"><img src="https://img.shields.io/badge/Discord-join-5865F2?style=flat-square&labelColor=000000&logo=discord&logoColor=white" alt="Discord: join"></a>
</p>

The HUD of FSX, and one settings menu for every package.

![The HUD in a car, with its default look](docs/images/hud.jpg)

| | |
|---|---|
| ![The six speedometers](docs/images/dials.jpg) | ![The settings menu](docs/images/settings.jpg) |
| ![The six styles of the status icons](docs/images/icons.jpg) | ![Edit Mode](docs/images/edit.jpg) |

## Features

| | |
|---|---|
| **Info** | Logo, server name, player ID, players online, clock, date, job and duty, a second group |
| **Money** | Cash, bank and one more account, with what came or went |
| **Vehicle** | Six speedometers. Fuel or charge, engine, gear, lamps, seatbelt, cruise control, nitro, distance. Knots, altitude and heading in aircraft |
| **Street and compass** | Street, crossing, area, way to the waypoint, postal codes, compass as a letter, in degrees or as a tape |
| **Minimap** | Rectangle or circle, any place and size, north up |
| **Status icons** | Health, armour, food, water, stamina, air, stress, voice, radio, parachute, and icons of your scripts, in six styles |
| **Hunger, thirst, stress** | Warnings, loss of health and effects on the screen |
| **Weapon** | Picture, name, rounds and condition |
| **Screen** | Cinematic bars, hide the HUD, hide parts of the game's own |
| **Settings menu** | `/settings` shows the settings of every package. Edit Mode moves, resizes and stretches the HUD, looks can be shared as a code |
| **For owners** | Every part can be turned off, every setting can be locked |
| **Languages** | English, German, Spanish, French, and any you add |

## Requirements

| | |
|---|---|
| [FSX Core](https://github.com/fsx-framework/fsx-core) | 1.0 or newer |
| [fsx_lib](https://github.com/fsx-framework/fsx-lib) | 0.1.0 or newer |
| FXServer | The build FSX Core needs, with OneSync enabled |

## Quick start

1. Copy the `fsx_hud` folder into `resources`. Keep its name.
2. Let the core send money, job and groups to the player's game, in `fsx.toml`:

   ```toml
   client_fields = ["job", "groups", "balance", "accounts"]
   ```

3. Approve the package:

   ```sh
   fsx-server resources sync --config fsx.toml --resources server-data/resources --apply --only fsx_hud
   ```

4. Add it to `server.cfg`, after the core and the library:

   ```cfg
   ensure fsx_core
   ensure fsx_lib
   ensure fsx_hud
   ```

5. Restart the core and the server, join, and type `/settings`.

[Installation](docs/installation.md) has every step.

## Documentation

| Guide | What is in it |
|---|---|
| [Installation](docs/installation.md) | Install, hunger, thirst and stress, voice, leave parts out, update, remove |
| [Controls](docs/controls.md) | Everything a player can do |
| [Hunger, thirst and stress](docs/needs.md) | How fast they run out and build up, food and drinks, effects |
| [Configuration](docs/configuration.md) | Every setting, locks, your look for everyone, speedometers, postal codes, languages |
| [Scripting](docs/scripting.md) | Seatbelt, fuel, icons, stress, and your package in the settings menu |
| [Migrating](docs/migrating.md) | Scripts that were written for another HUD |
| [Troubleshooting](docs/troubleshooting.md) | Problems and what to do |

## Repository layout

| Path | Contents |
|---|---|
| `fsx_hud/` | The resource to install |
| `fsx_hud/settings.example.cfg` | Every setting, ready to copy |
| `setup/` | Hunger, thirst and stress for `fsx.toml`, ready to copy |
| `docs/` | The guides |

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md). Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md). For questions, join the [Discord](https://discord.gg/6qzN7UUNaG).

## License

[Apache License 2.0](LICENSE).

FSX is an independent project. It is not affiliated with Rockstar Games, Take-Two Interactive or Cfx.re.
