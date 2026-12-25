-- SPDX-License-Identifier: Apache-2.0
-- Stress on the client: what causes it, and what it does to the screen. The
-- client only counts what happened and reports it now and then; the server
-- turns that into points (stress_server.lua) and the core keeps the value.
--
-- A check four times a second while a character is loaded, and one every
-- frame only while a gun is in hand: a shot lasts a frame.

Stress = {}

local EVENT = GetCurrentResourceName() .. ':'
local CHECK_MS, ARMED_CHECK_MS = 250, 500
local SHOT_MS = 60 -- the shortest time between two shots: faster than any gun but the minigun
local FULL = 99 -- stress falls all the time, so it is at 100 only for a moment
local GUN = 4 -- IsPedArmed: anything that fires

local value = nil       -- stress now, 0-100; nil: no character or no stress status
local generation = 0    -- a new value ends the old threads
local running = false
local causes = {}
local nextEffect = nil
local shaking, blurred = false, false

local function add(cause, amount)
    causes[cause] = math.min((causes[cause] or 0) + amount, StatusMath.STRESS_CAUSES[cause])
end

--- Whether the script that treats players has this one down: the ped is
--- alive on the ground then, and nothing must hurt or warn it.
function Stress.downed()
    local state = LocalPlayer.state
    return state.isDead == true or state.dead == true or Hud.ask(Config.effects.down) == true
end

--- Weapons and vehicle classes that cause none, from the settings.
local calm = { text = nil, weapons = {}, classes = {} }

local function calmOf()
    local s = Config.stress
    local text = s.exemptWeapons .. '|' .. s.exemptClasses
    if calm.text ~= text then
        calm = { text = text, weapons = {}, classes = {} }
        for name in pairs(StatusMath.words(s.exemptWeapons)) do calm.weapons[GetHashKey(name) & 0xFFFFFFFF] = true end
        for class in pairs(StatusMath.words(s.exemptClasses)) do calm.classes[tonumber(class) or -1] = true end
    end
    return calm
end

-- ------------------------------------------------------------ causes

local function watchShots(mine)
    local lastShot = nil
    while generation == mine do
        local ped = PlayerPedId()
        if Hud.yes(IsPedArmed(ped, GUN)) then
            local now = GetGameTimer()
            if Hud.yes(IsPedShooting(ped)) and (not lastShot or now - lastShot >= SHOT_MS)
                and not calmOf().weapons[GetSelectedPedWeapon(ped) & 0xFFFFFFFF] then
                lastShot = now
                add('shooting', 1)
            end
            Wait(0)
        else
            Wait(ARMED_CHECK_MS)
        end
    end
end

local function watchBody(mine)
    local s = Config.stress
    local health, body, vehicle, speed = nil, nil, 0, 0.0
    local reportAt = GetGameTimer() + s.reportMs
    while generation == mine do
        local ped = PlayerPedId()
        local now = GetGameTimer()
        local percent = StatusMath.healthPercent(GetEntityHealth(ped), GetEntityMaxHealth(ped), Config.deadHealth)
        if health and percent < health then add('hurt', health - percent) end
        health = percent

        local veh = Hud.yes(IsPedInAnyVehicle(ped, false)) and GetVehiclePedIsIn(ped, false) or 0
        if veh ~= 0 then
            local hull = GetVehicleBodyHealth(veh)
            -- the speed before the hit: a crash has stopped the car by now
            if veh == vehicle and body and body - hull >= s.crashDamage and speed >= s.crashSpeed then
                add('crash', 1)
            end
            body, speed = hull, GetEntitySpeed(veh)
            local kmh, limit = speed * 3.6, s.speedKmh
            if kmh > s.speedUnbelted and Display.vehicle.unbelted(veh) then limit = math.min(limit, s.speedUnbelted) end
            if kmh > limit and not calmOf().classes[GetVehicleClass(veh)] then add('speeding', 1) end
        else
            body, speed = nil, 0.0
        end
        vehicle = veh

        if now >= reportAt then
            reportAt = now + s.reportMs
            if next(causes) ~= nil then
                TriggerServerEvent(EVENT .. 'stress', causes)
                causes = {}
            end
        end
        Wait(CHECK_MS)
    end
end

-- ------------------------------------------------------------ effects

--- Only what this file started is stopped.
local function clear()
    if shaking then
        shaking = false
        StopGameplayCamShaking(true)
    end
    if blurred then
        blurred = false
        TriggerScreenblurFadeOut(400.0)
    end
end

local function effect(level)
    local s = Config.stress
    local ms = math.floor(StatusMath.between(s.blurMs, level))
    local mine = generation
    CreateThread(function()
        if s.shakeCamera then
            shaking = true
            ShakeGameplayCam(s.shake.name, StatusMath.between(s.shake, level))
        end
        if s.blurScreen then
            blurred = true
            TriggerScreenblurFadeIn(400.0)
        end
        if s.stumble and value and value >= FULL and not Hud.yes(IsPedInAnyVehicle(PlayerPedId(), false)) then
            SetPedToRagdollWithFall(PlayerPedId(), 1500, 2000, 0, GetEntityForwardX(PlayerPedId()), GetEntityForwardY(PlayerPedId()), 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0)
        end
        Wait(ms)
        if generation == mine then clear() end
    end)
end

local function stop()
    generation = generation + 1
    running = false
    causes, nextEffect = {}, nil
    clear()
end

--- Called once a second with stress in percent (nil: none), and whether
--- the player is dead or down.
function Stress.update(percent, now, dead)
    value = Config.stress.enabled and percent or nil
    if value == nil then
        if running then stop() end
        return
    end
    if not running then
        running = true
        generation = generation + 1
        local mine = generation
        CreateThread(function() watchShots(mine) end)
        CreateThread(function() watchBody(mine) end)
    end
    local level = not dead and StatusMath.stressLevel(value, Config.stress.effectsFrom) or nil
    if not level then
        nextEffect = nil
    elseif not nextEffect then
        nextEffect = now + Config.stress.everyMs.worst
    elseif now >= nextEffect then
        nextEffect = now + math.floor(StatusMath.between(Config.stress.everyMs, level))
        effect(level)
    end
end

--- Stress now, 0 to 100, or nil without the status.
exports('getStress', function() return value end)
