# Hunger, thirst and stress

- [Where each value is set](#where-each-value-is-set)
- [Add them to the core](#add-them-to-the-core)
- [How fast food and water run out](#how-fast-food-and-water-run-out)
- [What food and drinks give](#what-food-and-drinks-give)
- [When they run low](#when-they-run-low)
- [How fast stress builds up](#how-fast-stress-builds-up)
- [How fast stress fades](#how-fast-stress-fades)
- [With another HUD](#with-another-hud)

The core keeps the values, saves them and lowers them while a character is played. This package shows them, warns, takes health and builds up stress.

## Where each value is set

| What | File | Setting |
|---|---|---|
| How fast food and water run out | `fsx.toml` | [`decay_per_hour`](#how-fast-food-and-water-run-out) |
| What an item gives or takes | `fsx.toml` | [`use.status` of the item](#what-food-and-drinks-give) |
| Points of a new character | `fsx.toml` | `start` of the status |
| How fast stress fades | `fsx.toml` | [`decay_per_hour`](#how-fast-stress-fades) |
| Warnings, loss of health, blur | `settings.cfg` | [`effects.*`](#when-they-run-low) |
| How fast stress builds up, and for whom | `settings.cfg` | [`stress.*`](#how-fast-stress-builds-up) |
| When an icon shows, its colour and place | `settings.cfg` | [`items.*`](configuration.md#when-an-icon-shows) |

After a change in `fsx.toml`, check the file and restart the core:

```sh
fsx-server check --config fsx.toml
```

After a change in `settings.cfg`, run `exec settings.cfg` in the server console.

Health and armour are those of the game. This package shows them.

## Add them to the core

Copy [`setup/needs.toml`](../setup/needs.toml) to the end of your `fsx.toml`. Leave out what is there already. `status` must be in the list `modules` at the top of `fsx.toml`.

An icon without its status does not show, so you can also leave one out for good.

## How fast food and water run out

`decay_per_hour` is what goes away in an hour of play:

```toml
[status.hunger]
label = "Hunger"
max = 100
decay_per_hour = 10
```

| `decay_per_hour` | Full to empty |
|---|---|
| `5` | 20 hours |
| `10` | 10 hours |
| `15` | 6 hours 40 minutes |
| `25` | 4 hours |
| `50` | 2 hours |

Nothing runs out while a character is not in the game.

## What food and drinks give

Each item says what it gives, in points:

```toml
[items.bread]
label = "Bread"
mass_g = 250
stack_limit = 10
use = { consume = 1, status = { hunger = 25 } }
```

A minus takes points away, such as stress: `status = { stress = -20 }`.

## When they run low

In `settings.cfg`, for example:

```cfg
setr fsx:fsx_hud:effects.thirst "4"
```

| Setting | Default | Meaning |
|---|---|---|
| `effects.low` | 20 % | The first warning |
| `effects.veryLow` | 10 % | The second warning |
| `effects.hunger` | 2 | Health lost without food, each time |
| `effects.thirst` | 2 | Health lost without water, each time |
| `effects.seconds` | 10 s | Time between two losses |

`0` for `effects.hunger` or `effects.thirst` takes no health. `effects.enabled "false"` turns off all effects. [Configuration](configuration.md#hunger-and-thirst) has the rest.

## How fast stress builds up

One setting makes everything stronger or weaker:

```cfg
setr fsx:fsx_hud:stress.multiplier "0.5"
```

`0.5` is half as fast, `2` twice as fast.

Or set each cause:

| Cause | Setting | Default |
|---|---|---|
| A shot | `stress.shooting` | 0.4 points |
| 10 seconds of speeding | `stress.speeding` | 1 point |
| A crash | `stress.crash` | 4 points |
| 10 % of health lost | `stress.hurt` | 1 point |

`0` turns a cause off. From which speed, for which jobs, weapons and vehicles, and what stress does to the player: see [Configuration](configuration.md#stress). Your scripts can [add and take stress](scripting.md#stress) too.

`stress.enabled "false"` turns stress off.

## How fast stress fades

By itself, with `decay_per_hour` of `[status.stress]` in `fsx.toml`: with `20`, full stress is gone after 5 hours of play. Items can calm a player at once, as [above](#what-food-and-drinks-give).

## With another HUD

What is in `fsx.toml` stays as it is: the core keeps lowering the values, and items keep changing them. Turn off this part of the package:

```cfg
setr fsx:fsx_hud:modules.needs "false"
```

The other HUD then has to show the values, warn, take health and build up stress.
