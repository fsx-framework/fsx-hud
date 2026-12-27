-- SPDX-License-Identifier: Apache-2.0

-- The status icons and what hunger and thirst do.
--
-- Health, armour, stamina, air, voice, radio and parachute come from the
-- game. Needs and stress come from the core: the server sends
-- `{ statuses, serverNow }` when one changes. The core's times are on the
-- server's clock, so the time now is serverNow plus what passed here since.
--
-- One loop while a character is loaded: the icons four times a second while
-- the HUD shows, the needs once a second.

local EVENT = GetCurrentResourceName() .. ':'
local HYSTERESIS = 2 -- percent above a warning before it can come again
local AIR_SECONDS = 10

local payload = nil  -- { statuses, serverNow, receivedAt }
local armed = {}     -- need -> StatusMath.crossings state
local nextHit = {}   -- need -> game time of the next damage at zero
local effectOn = false
local generation = 0
local needs = {}
for id in pairs(Config.needs) do needs[#needs + 1] = id end
table.sort(needs)

local function coreNow()
    return payload.serverNow + math.max(0, GetGameTimer() - payload.receivedAt)
end

--- The icons in order and how the row looks.
local function sendRow()
    local items = {}
    for _, icon in ipairs(Config.icons) do
        local own = Config.items[icon.id] or {}
        items[#items + 1] = {
            id = icon.id, label = FSX.locale('needs.' .. icon.id), icon = icon.icon, status = icon.status == true, high = icon.high == true,
            colour = own.colour, show = own.show, place = own.place, stretch = own.stretch, at = own.at,
        }
    end
    local n = Config.status
    Hud.send({
        type = 'row', items = items, enabled = n.show, style = n.style, place = n.place, stretch = n.stretch, direction = n.direction, gap = n.gap,
        backdrop = n.backdrop, colour = n.colour, opacity = n.opacity, values = n.values,
    })
end

--- A new colour: show that icon for a moment, also one that is not needed
--- right now.
local function changed(keys)
    for key in pairs(Hud.preview and keys or {}) do
        local id = key:match('^items%.(%w+)%.colour$')
        if id then Hud.send({ type = 'try-icon', id = id }) end
    end
    sendRow()
end

local function sendStatuses()
    if payload then
        Hud.send({ type = 'status-values', statuses = payload.statuses, serverNow = math.floor(coreNow()) })
    end
end

-- ------------------------------------------------------------ the icons of the game

--- The voice range in use and the radio, from the player's state bags.
local function voice(out)
    local state = LocalPlayer.state
    local range, channel = state.proximity, tonumber(state.radioChannel)
    local index = type(range) == 'table' and tonumber(range.index) or nil
    out.voice = index and StatusMath.voicePercent(index, Config.voiceRanges) or 100
    out.talking = Hud.yes(NetworkIsPlayerTalking(PlayerId()))
    out.radio = channel and channel > 0 and 100 or nil
    out.channel = channel and channel > 0 and tostring(channel) or nil
    out.onRadio = state.radioActive == true
end

local function vitals()
    local ped, me = PlayerPedId(), PlayerId()
    local out = {
        type = 'vitals', health = StatusMath.healthPercent(GetEntityHealth(ped), GetEntityMaxHealth(ped), Config.deadHealth),
        armour = StatusMath.armourPercent(GetPedArmour(ped), GetPlayerMaxArmour(me)),
        stamina = StatusMath.staminaPercent(GetPlayerSprintStaminaRemaining(me)),
        diving = Hud.yes(IsPedSwimmingUnderWater(ped)),
        parachute = Hud.yes(HasPedGotWeapon(ped, GetHashKey('GADGET_PARACHUTE'), false)) and 100 or nil,
    }
    out.air = out.diving and StatusMath.airPercent(GetPlayerUnderwaterTimeRemaining(me), AIR_SECONDS) or 100
    voice(out)
    Hud.sendChanged(out)
end

-- ------------------------------------------------------------ what needs do

local function setEffect(on)
    local low = Config.lowNeed
    if on and not effectOn then
        SetTimecycleModifier(low.modifier)
        SetTimecycleModifierStrength(low.strength)
        effectOn = true
    elseif not on and effectOn then
        ClearTimecycleModifier() -- only one that was set here
        effectOn = false
    end
end

--- Take health while a need is empty, counted from when it became so.
local function starve(id, now, dead)
    local every, damage = Config.effects.seconds * 1000, Config.effects[id] or 0
    if not Config.effects.enabled or damage <= 0 then return end
    if dead or not nextHit[id] then
        nextHit[id] = now + every
    elseif now >= nextHit[id] then
        nextHit[id] = now + every
        local ped = PlayerPedId()
        TriggerEvent('fsx:needHurts', id)
        SetEntityHealth(ped, math.max(0, GetEntityHealth(ped) - damage))
    end
end

local function tick(now)
    if not payload then return end
    local t = coreNow()
    local dead = Hud.yes(IsEntityDead(PlayerPedId())) or Stress.downed()
    local low = false
    local first, second = Config.effects.low, Config.effects.veryLow
    for _, id in ipairs(needs) do
        local need, entry = Config.needs[id], payload.statuses[id]
        if entry then
            local ratio = StatusMath.ratio(entry, t)
            if not dead then -- a warning waits until the player is up again
                local fire
                fire, armed[id] = StatusMath.crossings(armed[id], ratio * 100, StatusMath.thresholds(first, second), HYSTERESIS)
                if fire and Config.effects.warnings then Hud.toast(FSX.locale(fire == second and need.veryLow or need.low), 'warning') end
            end
            if ratio <= 0 then starve(id, now, dead) else nextHit[id] = nil end
            low = low or ratio < Config.lowNeed.below
        end
    end
    setEffect(Config.effects.enabled and Config.effects.screen and low and not dead)
    local stress = payload.statuses.stress
    Stress.update(stress and StatusMath.ratio(stress, t) * 100 or nil, now, dead)
end

-- ------------------------------------------------------------ start and stop

local function again()
    sendRow()
    sendStatuses()
    NeedsIcons.tell()
end

local function start()
    generation = generation + 1
    local mine = generation
    again()
    -- after a restart of this resource; else the server has sent them already
    if not payload then TriggerServerEvent(EVENT .. 'hello') end
    CreateThread(function()
        local nextTick = 0
        while generation == mine do
            local now = GetGameTimer()
            if Hud.visible() then vitals() end
            if now >= nextTick then
                nextTick = now + Config.every.needs
                if not Hud.choosing() then tick(now) end
            end
            Wait(Config.every.vitals)
        end
    end)
end

local function stop()
    generation = generation + 1
    payload, armed, nextHit = nil, {}, {}
    Stress.update(nil, 0, false)
    setEffect(false)
    Hud.send({ type = 'status-values' })
end

RegisterNetEvent(EVENT .. 'needs', function(raw)
    if type(raw) ~= 'table' then return end
    -- checked again: any script of the server can send this event
    local statuses, serverNow = StatusMath.normalize(raw.statuses), StatusMath.parseTime(raw.serverNow)
    if not statuses or not serverNow then return end
    payload = { statuses = statuses, serverNow = serverNow, receivedAt = GetGameTimer() }
    if Hud.runs('needs') then sendStatuses() end
end)

RegisterNetEvent(EVENT .. 'needsClear', function()
    payload, armed, nextHit = nil, {}, {}
    Stress.update(nil, 0, false)
    setEffect(false)
    Hud.send({ type = 'status-values' })
end)

Hud.part('needs', { start = start, stop = stop, changed = changed, again = again })
