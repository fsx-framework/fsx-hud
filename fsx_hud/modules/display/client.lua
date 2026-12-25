-- SPDX-License-Identifier: Apache-2.0

-- The display runs one loop for the vehicle and the place, and one for the
-- weapon. On foot the first wakes twice a second; in a vehicle as often as
-- the setting hud.refresh says. The page only hears what changed.

local REFRESH = { fast = 50, normal = 100, slow = 250 }
local generation = 0

local function tick()
    if not Hud.visible() then return Config.every.onFoot end
    local ped, now = PlayerPedId(), GetGameTimer()
    local veh = Hud.yes(IsPedInAnyVehicle(ped, false)) and GetVehiclePedIsIn(ped, false) or 0
    Display.info.clock()
    local driving = Display.vehicle.tick(ped, veh, now)
    local turning = Display.place.tick(veh ~= 0 and veh or ped, veh ~= 0, now)
    return (driving or turning) and REFRESH[Config.hud.refresh] or Config.every.onFoot
end

local function start()
    generation = generation + 1
    local mine = generation
    Display.info.start()
    CreateThread(function()
        while generation == mine do Wait(tick()) end
    end)
    CreateThread(function()
        while generation == mine do
            Wait(Hud.visible() and Display.weapon.tick(PlayerPedId()) and Config.every.weapon or Config.every.noWeapon)
        end
    end)
    Display.parts.start()
end

local function stop()
    generation = generation + 1
    Display.parts.stop()
end

local function changed(keys)
    Display.vehicle.changed(keys)
    Display.info.settings()
    Display.info.server()
    Display.info.status()
    Display.parts.refresh()
    Display.place.refresh()
    -- a setting may change what is read, so the next reading is sent again
    Hud.sent.vehicle, Hud.sent.place, Hud.sent.clock, Hud.sent.weapon = nil, nil, nil, nil
    if Hud.visible() then
        tick() -- the loops may sleep for half a second
        Display.weapon.tick(PlayerPedId())
    end
end

local function again()
    Display.info.start()
    changed({})
end

Hud.part('display', { start = start, stop = stop, changed = changed, again = again })
