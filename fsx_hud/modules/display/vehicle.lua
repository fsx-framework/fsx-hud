-- SPDX-License-Identifier: Apache-2.0

-- The readings of the vehicle the player sits in.
--
-- The game knows speed, revs, gear, engine, lights and doors. The seatbelt,
-- a harness, cruise control, nitro and the distance driven belong to other
-- scripts. They tell the HUD in one of these ways, the first that answers
-- counts:
--   1. the export of the setting vehicle.readings, called with the vehicle
--   2. exports.fsx_hud:setVehicle({ seatbelt = true, ... })
--   3. LocalPlayer.state.seatbelt and .harness, Entity(vehicle).state.nitro

Display.vehicle = { inside = false }
local V = Display.vehicle

local BELT_SOUND = { 'Beep_Red', 'DLC_HEIST_HACKING_SNAKE_SOUNDS' }
local BELT_MS, BELT_SPEED = 2500, 20 -- km/h
local NO_FUEL = { bicycle = true, train = true }
local TYPES = { seatbelt = 'boolean', harness = 'boolean', cruise = 'boolean', km = 'number', nitro = 'number' }

local told, tellers = {}, {} -- what scripts said, and which script said it
local model, electric = nil, false
local belt = { at = 0 }
local flying = false -- the sample is an aircraft
local lowSaid = nil -- the vehicle whose low tank was mentioned

local function known(key, v)
    return type(v) == TYPES[key] and v == v
end

--- A script says something about the vehicle; false takes a number back.
exports('setVehicle', function(values)
    if type(values) ~= 'table' then return false, 'INVALID_ARGUMENT' end
    local from = GetInvokingResource() or '?'
    for key, value in pairs(values) do
        if TYPES[key] and (known(key, value) or value == false) then
            if known(key, value) then told[key], tellers[key] = value, from else told[key], tellers[key] = nil, nil end
        end
    end
    return true
end)

AddEventHandler('fsx_hud:seatbelt', function(on)
    if type(on) == 'boolean' then told.seatbelt, tellers.seatbelt = on, '' end
end)

AddEventHandler('onClientResourceStop', function(name)
    for key, from in pairs(tellers) do
        if from == name then told[key], tellers[key] = nil, nil end
    end
end)

local function readings(veh)
    local out, answer = {}, Hud.ask(Config.vehicle.readings, veh)
    local me, state = LocalPlayer.state, Entity(veh).state
    local bags = { seatbelt = me.seatbelt, harness = me.harness, nitro = state.nitro }
    for key in pairs(TYPES) do
        local v = nil
        if type(answer) == 'table' then v = answer[key] end
        if not known(key, v) then v = told[key] end
        if not known(key, v) then v = bags[key] end
        if known(key, v) then out[key] = v end
    end
    return out
end

--- Whether a script says the player drives without a seatbelt or harness.
function V.unbelted(veh)
    local r = readings(veh)
    return r.seatbelt == false and r.harness ~= true
end

--- The fuel of `veh` in percent: the export of the setting vehicle.fuel,
--- else the game's own level.
local function fuelOf(veh)
    local level = Hud.ask(Config.vehicle.fuel, veh)
    if type(level) ~= 'number' then level = GetVehicleFuelLevel(veh) end
    return HudMath.percent(level, 100)
end

--- From config.lua, or for cars and motorcycles from the game: it calls
--- helicopters electric too.
local function isElectric(veh, kind)
    local now = GetEntityModel(veh)
    if now ~= model then
        model, electric = now, false
        for _, name in ipairs(Config.electric) do
            if GetHashKey(name) == now then electric = true end
        end
        if not electric and (kind == 'car' or kind == 'bike') and GetGameBuildNumber() >= 3258 then
            -- GET_IS_VEHICLE_ELECTRIC
            electric = Hud.yes(Citizen.InvokeNative(0x1FCB07FE230B6639, now, Citizen.ReturnResultAnyway()))
        end
    end
    return electric
end

local function read(veh)
    local kind = HudMath.kind(GetVehicleClass(veh))
    local unit = HudMath.unit(kind, Config.vehicle.unit, Config.vehicle.knots)
    local ms = GetEntitySpeed(veh)
    local _, low, high = GetVehicleLightsState(veh)
    local more = readings(veh)
    local flies = kind == 'heli' or kind == 'plane'
    return {
        type = 'vehicle', inside = true, kind = kind, unit = unit,
        speed = HudMath.speed(ms, unit), dial = HudMath.percent(ms * 3.6, Config.vehicle.maxSpeed),
        rpm = HudMath.percent(GetVehicleCurrentRpm(veh), 1),
        gear = not flies and kind ~= 'boat' and kind ~= 'bicycle' and HudMath.gear(GetVehicleCurrentGear(veh), ms) or nil,
        fuel = not NO_FUEL[kind] and fuelOf(veh) or nil, electric = not NO_FUEL[kind] and isElectric(veh, kind),
        engine = HudMath.percent(GetVehicleEngineHealth(veh), 1000),
        running = kind == 'bicycle' or Hud.yes(GetIsVehicleEngineRunning(veh)),
        locked = (GetVehicleDoorLockStatus(veh) or 0) >= 2, low = Hud.yes(low), high = Hud.yes(high),
        signals = math.tointeger(GetVehicleIndicatorLights(veh)) or 0,
        altitude = flies and HudMath.altitude(GetEntityCoords(veh).z, Config.vehicle.altitude) or nil,
        bearing = flies and HudMath.compass(GetEntityHeading(veh)) or nil,
        -- 0 is out; helicopters without wheels to pull in say 0 as well
        wheels = kind == 'plane' and GetLandingGearState(veh) == 0 or nil,
        seatbelt = more.seatbelt, harness = more.harness, cruise = more.cruise,
        nitro = more.nitro and HudMath.percent(more.nitro, 100) or nil, distance = HudMath.distance(more.km, Config.vehicle.unit),
    }
end

--- Settings only aircraft have turn the sample into one, the others back.
function V.changed(keys)
    for key in pairs(keys) do
        if key:find('^vehicle%.') then flying = key == 'vehicle.knots' or key == 'vehicle.altitude' end
    end
end

--- What the speedometer shows on foot while the player sets it up.
local function sample()
    local unit = Config.vehicle.unit
    if flying then
        unit = HudMath.unit('plane', unit, Config.vehicle.knots)
        return {
            type = 'vehicle', inside = true, kind = 'plane', unit = unit, speed = HudMath.speed(62.0, unit), dial = 78, rpm = 62, fuel = 64,
            electric = false, engine = 92, running = true, locked = false, low = true, high = false, signals = 0,
            altitude = HudMath.altitude(412.0, Config.vehicle.altitude), bearing = 275, wheels = true,
        }
    end
    return {
        type = 'vehicle', inside = true, kind = 'car', unit = unit, speed = HudMath.speed(24.2, unit), dial = 34, rpm = 62, gear = '3',
        fuel = 64, electric = false, engine = 92, running = true, locked = false, low = true, high = false, signals = 1,
        seatbelt = true, cruise = true, distance = 24389, nitro = 70,
    }
end

--- The tank runs low: said once, and again after it was filled.
local function warnFuel(veh, v)
    if not v.fuel or not v.running or not Config.vehicle.lowFuelNotice then return end
    if v.fuel > Config.vehicle.lowFuel + 2 then
        if lowSaid == veh then lowSaid = nil end
    elseif v.fuel <= Config.vehicle.lowFuel and lowSaid ~= veh then
        lowSaid = veh
        Hud.toast(FSX.locale(v.electric and 'hud.lowCharge' or 'hud.lowFuel'), 'warning')
    end
end

local function warnBelt(v, ms, now)
    if not Config.vehicle.beltSound or v.seatbelt ~= false or v.harness == true or ms * 3.6 < BELT_SPEED or now - belt.at < BELT_MS then return end
    belt.at = now
    PlaySoundFrontend(-1, BELT_SOUND[1], BELT_SOUND[2], true)
end

--- Read `veh` (0: on foot) and tell the page. True while the dial shows.
function V.tick(ped, veh, now)
    local shows = veh ~= 0 and Config.show.vehicle and (Config.vehicle.passenger or GetPedInVehicleSeat(veh, -1) == ped)
    if not shows then
        if veh == 0 and Hud.preview then
            Hud.sendChanged(sample())
        else
            flying = false
            Hud.sendChanged({ type = 'vehicle', inside = false })
        end
        return false
    end
    local v = read(veh)
    Hud.sendChanged(v)
    if GetPedInVehicleSeat(veh, -1) == ped then
        warnFuel(veh, v)
        warnBelt(v, GetEntitySpeed(veh), now)
    end
    return true
end
