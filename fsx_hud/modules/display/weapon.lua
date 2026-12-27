-- SPDX-License-Identifier: Apache-2.0

-- The weapon in hand: name, picture and rounds, as the game has them, so it
-- works for a weapon any script gave. Its condition comes from the script
-- that keeps it: exports.fsx_hud:setWeapon({ condition = 80 }).

Display.weapon = { held = false }
local W = Display.weapon

local UNARMED = 0xA2719263
-- Stun guns, extinguishers and cans: the game counts something in them, but
-- it is no number of rounds.
local NO_ROUNDS = { [690389602] = true, [-37788308] = true, [1595662460] = true }
local known, extra = nil, nil -- extra: { by, condition, rest, label, picture }

local function names()
    known = known or HudMath.weapons(GetHashKey, HudWeapons, Config.weapons)
    return known
end

local seen = {} -- the last magazine that the game knew: hash, total, clip

--- The rounds in the magazine. In a vehicle the game knows them only while
--- the weapon is out of the window.
local function magazine(ped, hash, total)
    local ok, clip = GetAmmoInClip(ped, hash)
    if ok and ok ~= 0 then
        seen = { hash = hash, total = total, clip = clip }
        return clip
    end
    if seen.hash == hash and seen.total == total then return seen.clip end
    return GetMaxAmmoInClip(ped, hash, true)
end

local function read(ped)
    local hash = GetSelectedPedWeapon(ped)
    local id = type(hash) == 'number' and hash & 0xFFFFFFFF or UNARMED
    if id == UNARMED or id == 0 then return { type = 'weapon', held = false } end
    local w, more = names()[id] or {}, extra or {}
    local total = GetAmmoInPedWeapon(ped, hash)
    local rounds = HudMath.rounds(total, magazine(ped, hash, total), GetWeaponClipSize(hash)) or {}
    if NO_ROUNDS[GetWeapontypeGroup(hash)] then
        rounds = {}
    elseif more.rest then -- beside those the game has in reserve
        rounds = { clip = rounds.clip, rest = (rounds.rest or 0) + more.rest }
    end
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
--- percent, `rest` for rounds the game does not know, such as those in a
--- bag, and a `label` and `picture` over the ones of the HUD. Without
--- a table it is forgotten.
exports('setWeapon', function(o)
    if o == nil or o == false then
        extra = nil
        return true
    end
    if type(o) ~= 'table' then return false, 'INVALID_ARGUMENT' end
    extra = {
        by = GetInvokingResource(), condition = HudMath.percent(o.condition, 100),
        rest = type(o.rest) == 'number' and o.rest >= 0 and math.floor(math.min(o.rest, 99999)) or nil,
        label = type(o.label) == 'string' and o.label or nil, picture = type(o.picture) == 'string' and o.picture or nil,
    }
    return true
end)

AddEventHandler('onClientResourceStop', function(name)
    if extra and extra.by == name then extra = nil end
end)
