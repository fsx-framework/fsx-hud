-- SPDX-License-Identifier: Apache-2.0

-- The weapon in hand: name, picture and rounds, as the game has them, so it
-- works for a weapon any script gave. Its condition comes from the script
-- that keeps it: exports.fsx_hud:setWeapon({ condition = 80 }).

Display.weapon = { held = false }
local W = Display.weapon

local UNARMED = 0xA2719263
local known, extra = nil, nil -- extra: { by, condition, label, picture }

local function names()
    known = known or HudMath.weapons(GetHashKey, HudWeapons, Config.weapons)
    return known
end

local function read(ped)
    local hash = GetSelectedPedWeapon(ped)
    local id = type(hash) == 'number' and hash & 0xFFFFFFFF or UNARMED
    if id == UNARMED or id == 0 then return { type = 'weapon', held = false } end
    local w, more = names()[id] or {}, extra or {}
    local _, clip = GetAmmoInClip(ped, hash)
    local rounds = HudMath.rounds(GetAmmoInPedWeapon(ped, hash), clip, GetWeaponClipSize(hash)) or {}
    return {
        type = 'weapon', held = true, name = more.label or w.label or FSX.locale('hud.weapon'), icon = more.picture or w.icon,
        clip = rounds.clip, rest = rounds.rest, condition = more.condition,
    }
end

local function sample()
    return { type = 'weapon', held = true, name = FSX.locale('hud.sampleWeapon'), icon = 'carbine_rifle', clip = 30, rest = 180, condition = 72 }
end

--- Read what `ped` holds and tell the page. True while something is out.
function W.tick(ped)
    local message = Config.show.weapon and read(ped) or { type = 'weapon', held = false }
    W.held = message.held
    if not message.held and Hud.preview then message = sample() end
    Hud.sendChanged(message)
    return W.held
end

--- What only the script that keeps the weapon knows: `condition` in
--- percent, and a `label` and `picture` over the ones of the HUD. Without
--- a table it is forgotten.
exports('setWeapon', function(o)
    if o == nil or o == false then
        extra = nil
        return true
    end
    if type(o) ~= 'table' then return false, 'INVALID_ARGUMENT' end
    extra = {
        by = GetInvokingResource(), condition = HudMath.percent(o.condition, 100),
        label = type(o.label) == 'string' and o.label or nil, picture = type(o.picture) == 'string' and o.picture or nil,
    }
    return true
end)

AddEventHandler('onClientResourceStop', function(name)
    if extra and extra.by == name then extra = nil end
end)
