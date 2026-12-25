-- SPDX-License-Identifier: Apache-2.0

-- What is no setting in settings.json. Everything a server usually changes
-- goes in settings.cfg instead, and players choose their own look with
-- /settings.
Config = {
    -- Account kinds of the core ([economy.accounts.<kind>] in fsx.toml) for
    -- the money fields. `other` is the setting money.other.
    money = {
        cash = 'cash',
        bank = 'bank',
    },

    -- Names for the second group next to the job, by group ID. A group
    -- without a name here is not shown.
    --   ballas = 'Ballas',
    groups = {},

    -- Addon weapons for the weapon display: a name, and a picture from
    -- html/weapons (without .png) or an address such as
    -- 'nui://my_weapons/images/rifle.png'.
    --   WEAPON_MYRIFLE = { 'My Rifle', 'carbine_rifle' },
    weapons = {},

    -- Electric vehicles, by model. The game's own are known without this.
    --   'my_ecar',
    electric = {},

    -- How often things are read, in milliseconds. `vehicle` is a setting.
    every = { onFoot = 500, street = 1000, weapon = 100, noWeapon = 400, vitals = 250, needs = 1000 },

    -- The needs that warn, hurt and blur the screen, by the core's status ID,
    -- with the texts of their two warnings. When and how much are settings.
    needs = {
        hunger = { low = 'needs.hungry', veryLow = 'needs.starving' },
        thirst = { low = 'needs.thirsty', veryLow = 'needs.parched' },
    },
    -- The screen effect while a need is below this share.
    lowNeed = { below = 0.05, modifier = 'hud_def_blur', strength = 0.25 },

    -- The status icons, in order. `status`: a status of the core. `high`: a
    -- high value is the bad one.
    icons = {
        { id = 'health', icon = 'heart' },
        { id = 'armour', icon = 'shield' },
        { id = 'hunger', icon = 'hunger', status = true },
        { id = 'thirst', icon = 'drop', status = true },
        { id = 'stamina', icon = 'bolt' },
        { id = 'air', icon = 'air' },
        { id = 'stress', icon = 'brain', status = true, high = true },
        { id = 'voice', icon = 'mic' },
        { id = 'radio', icon = 'radio' },
        { id = 'parachute', icon = 'parachute' },
    },

    -- A ped is dead at this health.
    deadHealth = 100,
    -- How many voice ranges the voice script has.
    voiceRanges = 3,

    stress = {
        reportMs = 4000,
        everyMs = { mild = 60000, worst = 15000 }, -- between two effects
        blurMs = { mild = 800, worst = 2500 },
        shake = { name = 'VIBRATE_SHAKE', mild = 0.15, worst = 0.6 },
        crashDamage = 30.0, -- body damage at once that counts as a crash
        crashSpeed = 5.0,   -- and only from this speed on, in m/s
    },
}
