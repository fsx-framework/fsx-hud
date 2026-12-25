-- SPDX-License-Identifier: Apache-2.0
-- The arithmetic of needs and stress, for the server, which checks what the
-- core sent, and the client, which works out the value now. No natives here.
--
-- The core's `status` field is
-- `{ <id> = { value, max, decayPerHour, asOf, active } }`, integers in
-- thousandths of a point. `value` is as stored at `asOf`; decay runs only
-- while `active` (the character is selected) and is computed on read, so a
-- reader derives the current value:
--   current = clamp(value - decayPerHour * (now - asOf) / 1 h, 0, max)

StatusMath = {}

local HOUR = 3600000
local MAX_STATUSES = 16
local KEY = '^[a-z][a-z0-9._%-]*$'
-- A time below this is in seconds, not in milliseconds.
local SECONDS_BELOW = 1e11
local MAX_MS = 253402300800000 -- 9999-12-31

--- An integer, accepting an integral float, or nil.
local function int(v)
    if type(v) ~= 'number' or v ~= v or v == math.huge or v == -math.huge then
        return nil
    end
    return math.tointeger(v)
end
StatusMath.int = int

--- Days since 1970-01-01 of a proleptic Gregorian date: the civil calendar
--- counted in 400-year eras of 146097 days, years starting in March so the
--- leap day comes last.
local function daysFromCivil(y, m, d)
    y = m <= 2 and y - 1 or y
    local era = y // 400
    local yoe = y - era * 400
    local doy = (153 * (m > 2 and m - 3 or m + 9) + 2) // 5 + d - 1
    local doe = yoe * 365 + yoe // 4 - yoe // 100 + doy
    return era * 146097 + doe - 719468
end
StatusMath.daysFromCivil = daysFromCivil

--- Unix milliseconds of an RFC 3339 time with a Z or ±hh:mm offset, or nil.
local function parseRfc3339(text)
    local y, mo, d, h, mi, s, frac, zone = text:match('^(%d%d%d%d)%-(%d%d)%-(%d%d)[Tt](%d%d):(%d%d):(%d%d)(%.?%d*)(.*)$')
    if not y then
        return nil
    end
    y, mo, d, h, mi, s = tonumber(y), tonumber(mo), tonumber(d), tonumber(h), tonumber(mi), tonumber(s)
    if mo < 1 or mo > 12 or d < 1 or d > 31 or h > 23 or mi > 59 or s > 60 or frac == '.' then
        return nil
    end
    local offset
    if zone == 'Z' or zone == 'z' then
        offset = 0
    else
        local sign, oh, om = zone:match('^([%+%-])(%d%d):(%d%d)$')
        if not sign or tonumber(oh) > 23 or tonumber(om) > 59 then
            return nil
        end
        offset = (tonumber(oh) * 60 + tonumber(om)) * 60000 * (sign == '+' and 1 or -1)
    end
    local ms = frac ~= '' and tonumber((frac:sub(2, 4) .. '00'):sub(1, 3)) or 0
    return ((daysFromCivil(y, mo, d) * 86400 + h * 3600 + mi * 60 + s) * 1000 + ms) - offset
end

--- Unix milliseconds from a time the core sent: a number or a decimal
--- string of milliseconds (or seconds, below 1e11), or an RFC 3339 string.
--- Nil for anything else, a negative time or one past the year 9999.
function StatusMath.parseTime(v)
    local ms
    if type(v) == 'number' then
        if v ~= v or v == math.huge or v == -math.huge or v < 0 then
            return nil
        end
        ms = math.floor(v < SECONDS_BELOW and v * 1000 or v)
    elseif type(v) == 'string' and #v <= 40 then
        if v:match('^%d+$') or v:match('^%d+%.%d+$') then
            return StatusMath.parseTime(tonumber(v))
        end
        ms = parseRfc3339(v)
    end
    if not ms or ms < 0 or ms > MAX_MS then
        return nil
    end
    return math.tointeger(ms)
end

--- The status field as `{ <id> = { value, max, decayPerHour, asOf,
--- active } }`: integers (asOf in Unix ms), value clamped to max, active a
--- boolean. Malformed entries are left out, and at most 16 statuses are
--- kept, by ID. Nil when `raw` is not a table.
function StatusMath.normalize(raw)
    if type(raw) ~= 'table' then
        return nil
    end
    local ids = {}
    for id in pairs(raw) do
        if type(id) == 'string' and #id <= 48 and id:match(KEY) then
            ids[#ids + 1] = id
        end
    end
    table.sort(ids)
    local out, n = {}, 0
    for _, id in ipairs(ids) do
        local e = raw[id]
        if type(e) == 'table' and n < MAX_STATUSES then
            local value, max, decay = int(e.value), int(e.max), int(e.decayPerHour)
            local asOf = StatusMath.parseTime(e.asOf)
            if value and value >= 0 and max and max > 0 and decay and decay >= 0 and asOf then
                n = n + 1
                out[id] = { value = math.min(value, max), max = max, decayPerHour = decay, asOf = asOf, active = e.active == true }
            end
        end
    end
    return out
end

--- The value of a normalized entry at `coreNow` (Unix ms on the core's
--- clock): decayed since asOf while active, never before asOf, clamped.
function StatusMath.current(e, coreNow)
    local v = e.value
    if e.active and e.decayPerHour > 0 and type(coreNow) == 'number' then
        v = v - e.decayPerHour * math.max(0, coreNow - e.asOf) / HOUR
    end
    return math.max(0, math.min(e.max, v))
end

--- The share of its maximum (0..1) an entry holds at `coreNow`.
function StatusMath.ratio(e, coreNow)
    return StatusMath.current(e, coreNow) / e.max
end

--- Warnings for a need at `percent` (0..100). `thresholds` are percents,
--- `armed` maps each to false once it fired (nil: never fired). A
--- threshold fires when the need is at or below it while armed, and is
--- armed again once the need rises more than `hysteresis` above it. When
--- several fire together, only the lowest is returned. Returns the
--- threshold to warn about (or nil) and the new armed table.
function StatusMath.crossings(armed, percent, thresholds, hysteresis)
    hysteresis = hysteresis or 2
    local nextArmed, fire = {}, nil
    for _, t in ipairs(thresholds) do
        local ready = armed == nil or armed[t] ~= false
        if percent <= t then
            if ready and (fire == nil or t < fire) then
                fire = t
            end
            nextArmed[t] = false
        elseif percent > t + hysteresis then
            nextArmed[t] = true
        else
            nextArmed[t] = ready
        end
    end
    return fire, nextArmed
end

--- The percents of the two warnings, highest first, the same one once.
function StatusMath.thresholds(first, second)
    if first == second then return { first } end
    return { math.max(first, second), math.min(first, second) }
end

--- Health as a whole percent: (health - dead) / (max - dead), clamped. A
--- player ped is dead at or below `dead` (GTA: 100 of 200).
function StatusMath.healthPercent(health, maxHealth, dead)
    dead = dead or 100
    local span = (type(maxHealth) == 'number' and maxHealth or 0) - dead
    if type(health) ~= 'number' or span <= 0 then
        return 0
    end
    return math.floor(math.max(0, math.min(1, (health - dead) / span)) * 100 + 0.5)
end

--- Armour as a whole percent of `maxArmour` (100 when unknown), clamped.
function StatusMath.armourPercent(armour, maxArmour)
    local most = type(maxArmour) == 'number' and maxArmour > 0 and maxArmour or 100
    if type(armour) ~= 'number' then
        return 0
    end
    return math.floor(math.max(0, math.min(1, armour / most)) * 100 + 0.5)
end

--- Stamina left as a whole percent. The game's native counts up, from 0
--- rested to 100 spent.
function StatusMath.staminaPercent(spent)
    if type(spent) ~= 'number' or spent ~= spent then
        return 100
    end
    return math.floor(math.max(0, math.min(100, 100 - spent)) + 0.5)
end

--- Air left under water as a whole percent of `most` seconds.
function StatusMath.airPercent(seconds, most)
    if type(seconds) ~= 'number' or seconds ~= seconds then
        return 100
    end
    return math.floor(math.max(0, math.min(1, seconds / most)) * 100 + 0.5)
end

--- How much of the voice icon is lit: the range in use among `modes`.
function StatusMath.voicePercent(mode, modes)
    if type(mode) ~= 'number' or type(modes) ~= 'number' or modes < 1 then
        return 0
    end
    return math.floor(math.max(0, math.min(1, mode / modes)) * 100 + 0.5)
end

-- ------------------------------------------------------------ stress

--- The most of each cause one report may hold. A client can only raise
--- its own stress, and never faster than these and maxPerMinute allow.
StatusMath.STRESS_CAUSES = { shooting = 60, speeding = 1, crash = 5, hurt = 100 }

--- Stress points for one report of causes, times `cfg.multiplier`:
--- `shooting` shots, `speeding` (0 or 1, for the whole period), `crash`
--- count and `hurt` percent of health lost.
function StatusMath.stressPoints(causes, cfg, periodMs)
    if type(causes) ~= 'table' then
        return 0
    end
    local function amount(key)
        local v = causes[key]
        if type(v) ~= 'number' or v ~= v or v <= 0 then return 0 end
        return math.min(v, StatusMath.STRESS_CAUSES[key])
    end
    local points = amount('shooting') * cfg.shooting + amount('speeding') * cfg.speeding * periodMs / 10000
        + amount('crash') * cfg.crash + amount('hurt') / 10 * cfg.hurt
    return points * cfg.multiplier
end

--- What of `points` a player may take now, and their new allowance:
--- `maxPerMinute` fills it evenly and it holds half a minute's worth, so
--- a burst counts at once and a long fight still ends at the maximum.
function StatusMath.allowStress(allowance, points, maxPerMinute, now)
    local most = maxPerMinute / 2
    local left = allowance and math.min(most, allowance.left + (now - allowance.at) * maxPerMinute / 60000) or most
    local taken = math.min(points, left)
    return taken, { left = left - taken, at = now }
end

--- The words of "police, ambulance" as a set.
function StatusMath.words(text)
    local out = {}
    for id in tostring(text or ''):gmatch('[%w_.%-]+') do out[id] = true end
    return out
end

--- How bad stress `percent` is: 0 at `from`, 1 at 100; nil below `from`.
function StatusMath.stressLevel(percent, from)
    if type(percent) ~= 'number' or percent < from then
        return nil
    end
    return from >= 100 and 1 or math.min(1, (percent - from) / (100 - from))
end

--- The value between `range.mild` and `range.worst` at `level` (0..1).
function StatusMath.between(range, level)
    return range.mild + (range.worst - range.mild) * level
end
