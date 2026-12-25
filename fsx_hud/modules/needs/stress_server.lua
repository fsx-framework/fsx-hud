-- SPDX-License-Identifier: Apache-2.0
-- Stress on the server. A client reports what happened to its own player
-- (shots, speeding, crashes, damage). This turns it into points, each cause
-- and the total bounded, and adds them to the core's `stress` status. A
-- client can only raise its own stress. It falls by the core's decay, by
-- items of fsx.toml and by scripts:
--   exports.fsx_hud:addStress(source, points)
--   exports.fsx_hud:removeStress(source, points)

local EVENT = GetCurrentResourceName() .. ':'
local lastReport = {} -- player source -> game time of their last report
local allowances = {} -- player source -> what they may still take (StatusMath.allowStress)
local refusedLogged = false

--- Change player `src`'s stress by `points` (-100 to 100). True, or false
--- and a code. Losing one answer loses a few points at most, so the call is
--- not settled.
local function adjust(src, points, reason)
    local actor = FSX.actor(src)
    if not actor then
        return false, 'NOT_READY'
    end
    local delta = math.floor(math.max(-100, math.min(100, points)) * 1000 + 0.5)
    if delta == 0 then
        return true
    end
    local id, err = FSX.operation.new(actor)
    local receipt
    if id then
        receipt, err = FSX.status.adjust(actor, { statusId = 'stress', delta = delta, reason = reason }, id)
    end
    if receipt then
        return receipt.status == 'committed', receipt.reason
    end
    local code = err and err.code or 'UNAVAILABLE'
    if (code == 'FORBIDDEN' or code == 'UNSUPPORTED' or code == 'INVALID_ARGUMENT') and not refusedLogged then
        refusedLogged = true
        print(('[fsx_hud] the core refuses stress changes (%s): grant status.adjust and add [status.stress]'):format(code))
    end
    return false, code
end

--- Whether the player is on duty in a job that takes no stress.
local function exempt(src)
    local actor = FSX.actor(src)
    local job = actor and FSX.player(actor, 'job')
    return type(job) == 'table' and job.duty == true and StatusMath.words(Config.stress.exemptJobs)[job.groupId] == true
end

RegisterNetEvent(EVENT .. 'stress', function(causes)
    local src = math.tointeger(tonumber(source))
    if not src or src < 1 or not Config.stress.enabled or not Config.modules.needs then
        return
    end
    local now, period = GetGameTimer(), Config.stress.reportMs
    -- a little slack for the network; a faster client is ignored
    if lastReport[src] and now - lastReport[src] < period * 0.8 then
        return
    end
    lastReport[src] = now
    local points = StatusMath.stressPoints(causes, Config.stress, period)
    points, allowances[src] = StatusMath.allowStress(allowances[src], points, Config.stress.maxPerMinute, now)
    if points > 0 then
        CreateThread(function()
            if not exempt(src) then adjust(src, points, 'stress.gained') end
        end)
    end
end)

AddEventHandler('playerDropped', function()
    local src = math.tointeger(tonumber(source)) or 0
    lastReport[src], allowances[src] = nil, nil
end)

local function change(sign, reason)
    return function(src, points)
        src = math.tointeger(tonumber(src))
        if not src or type(points) ~= 'number' or points ~= points or points <= 0 then
            return false, 'INVALID_ARGUMENT'
        end
        return adjust(src, sign * points, reason)
    end
end

exports('addStress', change(1, 'stress.added'))
exports('removeStress', change(-1, 'stress.eased'))
