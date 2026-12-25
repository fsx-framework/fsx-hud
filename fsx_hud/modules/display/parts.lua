-- SPDX-License-Identifier: Apache-2.0

-- The game's own parts of the screen that this HUD hides. The game shows
-- each again in the next frame, so this is the one thing that runs every
-- frame, and only while there is something to hide.
--
-- Scripts add and take back parts of their own:
--   exports.fsx_hud:hideGamePart(19)
--   exports.fsx_hud:showGamePart(19)

Display.parts = {}

local PARTS = {
    names = { 6, 7, 8, 9 },    -- vehicle, area, vehicle class and street
    money = { 3, 4, 13 },      -- cash, bank and a change
    wanted = { 1 },            -- wanted stars
    reticle = { 14 },          -- the dot while aiming
}
local WEAPON_ICON = 2
local MOST = 22

local asked = {} -- component -> { [resource] = true }
local generation = 0

local function list()
    local out = {}
    for name, ids in pairs(PARTS) do
        if Config.game[name] then
            for _, id in ipairs(ids) do out[#out + 1] = id end
        end
    end
    for id, by in pairs(asked) do
        if next(by) then out[#out + 1] = id end
    end
    return out
end

local current = {}
function Display.parts.refresh() current = list() end

function Display.parts.start()
    generation = generation + 1
    local mine = generation
    Display.parts.refresh()
    CreateThread(function()
        while generation == mine do
            local weapon = Display.weapon.held and Hud.visible()
            for i = 1, #current do HideHudComponentThisFrame(current[i]) end
            if weapon then
                HideHudComponentThisFrame(WEAPON_ICON)
                DisplayAmmoThisFrame(false)
            end
            Wait((weapon or #current > 0) and 0 or 250)
        end
    end)
end

function Display.parts.stop() generation = generation + 1 end

local function ask(id, on)
    id = math.tointeger(tonumber(id))
    if not id or id < 1 or id > MOST then return false, 'INVALID_ARGUMENT' end
    asked[id] = asked[id] or {}
    asked[id][GetInvokingResource() or '?'] = on or nil
    Display.parts.refresh()
    return true
end

exports('hideGamePart', function(id) return ask(id, true) end)
exports('showGamePart', function(id) return ask(id, nil) end)

AddEventHandler('onClientResourceStop', function(name)
    for _, by in pairs(asked) do by[name] = nil end
    Display.parts.refresh()
end)
