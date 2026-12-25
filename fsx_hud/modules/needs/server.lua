-- SPDX-License-Identifier: Apache-2.0
-- Needs, the server's part: each player's own `status` field goes to that
-- player's game when it changes, with this server's time, so the client can
-- work out the value now. Who a player is comes from the core, never from
-- the client.

local RES = GetCurrentResourceName()
local EVENT = RES .. ':'
local HELLO_GAP_MS = 1000

-- player source -> their current actor handle
local players = {}
-- actor sessionId -> player source
local bySession = {}
-- player source -> game time of their last hello
local helloAt = {}
local disposers = {}
local stopped = false
local refusedLogged = false

local function same(a, b)
    return type(a) == 'table' and type(b) == 'table' and a.sessionId == b.sessionId and a.generation == b.generation
end

local function track(src, actor)
    local old = players[src]
    if old and bySession[old.sessionId] == src then
        bySession[old.sessionId] = nil
    end
    players[src] = actor
    bySession[actor.sessionId] = src
end

local function untrack(src)
    local old = players[src]
    if old and bySession[old.sessionId] == src then
        bySession[old.sessionId] = nil
    end
    players[src] = nil
end

--- The source of a current actor handle we track, or nil.
local function sourceOf(actor)
    local src = type(actor) == 'table' and bySession[actor.sessionId]
    if src and same(players[src], actor) then
        return src
    end
    return nil
end

--- Read the actor's status field and send it to player `src`.
local function push(src, actor)
    if stopped or not Config.modules.needs then
        return
    end
    local raw, err = FSX.player(actor, 'status')
    if not raw then
        local code = err and err.code
        if (code == 'FORBIDDEN' or code == 'UNSUPPORTED') and not refusedLogged then
            refusedLogged = true
            print(('[fsx_hud] the core gives no needs (%s): approve this package and enable the status module, or turn modules.needs off'):format(code))
        end
        return -- NOT_READY and STALE_SESSION: a later event brings a fresh read
    end
    local statuses = StatusMath.normalize(raw)
    if not statuses then
        return
    end
    TriggerClientEvent(EVENT .. 'needs', src, { statuses = statuses, serverNow = os.time() * 1000 })
end

--- Every connected player with a ready character: track and push.
local function seed()
    for _, id in ipairs(GetPlayers()) do
        local src = math.tointeger(tonumber(id))
        local actor = src and src > 0 and FSX.actor(src)
        if actor then
            track(src, actor)
            push(src, actor)
        end
    end
end

local function watch(event, handler, filter)
    local dispose, err = FSX.on(event, handler, filter)
    if dispose then
        disposers[#disposers + 1] = dispose
    else
        print(('[fsx_hud] cannot watch %s: %s'):format(event, err and err.code or '?'))
    end
end

watch('player.loaded', function(e)
    local src = type(e) == 'table' and math.tointeger(e.source)
    if src and src > 0 and type(e.actor) == 'table' then
        track(src, e.actor)
        push(src, e.actor)
    end
end)

watch('player.changed', function(e)
    local src = sourceOf(e.actor)
    if src then
        push(src, e.actor)
    end
end, { fields = { 'status' } })

watch('player.resynced', function(e)
    local src = sourceOf(e.actor)
    if src then
        push(src, e.actor)
    end
end)

watch('player.closed', function(e)
    local src = sourceOf(e.actor)
    if src then
        untrack(src)
        TriggerClientEvent(EVENT .. 'needsClear', src)
    end
end)

watch('observer.reset', function()
    for src, actor in pairs(players) do
        push(src, actor)
    end
end)

watch('core.availability', function(e)
    if type(e) == 'table' and e.ready == true then
        seed()
    end
end)

-- The client's resource (re)started: send what it should show. The player
-- is `source`; the payload is ignored.
RegisterNetEvent(EVENT .. 'hello', function()
    local src = math.tointeger(tonumber(source))
    if stopped or not src or src < 1 then
        return
    end
    local now = GetGameTimer()
    if helloAt[src] and now - helloAt[src] < HELLO_GAP_MS then
        return
    end
    helloAt[src] = now
    local actor = FSX.actor(src)
    if actor then
        track(src, actor)
        push(src, actor)
    end
end)

AddEventHandler('playerDropped', function()
    local src = math.tointeger(tonumber(source))
    if src then
        untrack(src)
        helloAt[src] = nil
    end
end)

AddEventHandler('onResourceStart', function(name)
    if name == RES then
        seed()
    end
end)

AddEventHandler('onResourceStop', function(name)
    if name ~= RES then
        return
    end
    stopped = true
    for _, dispose in ipairs(disposers) do
        dispose()
    end
    disposers, players, bySession, helloAt = {}, {}, {}, {}
end)
