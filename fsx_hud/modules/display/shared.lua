-- SPDX-License-Identifier: Apache-2.0
-- The display's arithmetic: speeds, compass, money and job lines, weapons,
-- postal codes. No natives here.

HudMath = {}

HudMath.ELEMENTS = {
    'info', 'logo', 'server', 'id', 'online', 'clock', 'date', 'job', 'group', 'cash', 'bank', 'other',
    'vehicle', 'weapon', 'location', 'street', 'compass', 'waypoint', 'postal',
}
local POINTS = { 'N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW' }

--- A speed in m/s as whole km/h, mph or knots.
function HudMath.speed(ms, unit)
    if type(ms) ~= 'number' or ms ~= ms or ms < 0 then
        return 0
    end
    local factor = unit == 'mph' and 2.236936 or unit == 'knots' and 1.943844 or 3.6
    return math.floor(ms * factor + 0.5)
end

--- GTA's heading (degrees, counter-clockwise from north) as a compass
--- bearing (clockwise, 0-359) and its point (N, NE, ...).
function HudMath.compass(heading)
    if type(heading) ~= 'number' or heading ~= heading then
        return 0, 'N'
    end
    local bearing = math.floor((360 - heading) % 360 + 0.5) % 360
    return bearing, POINTS[math.floor((bearing + 22.5) / 45) % 8 + 1]
end

local function balanceText(v)
    return type(v) == 'string' and #v <= 20 and v:match('^%-?%d+$') and v or nil
end

--- The money fields from the `accounts` field (or `balance`, shown as the
--- bank): `{ { kind, balance } }`, only what the player holds. `kinds` maps
--- cash, bank and other to an account kind.
function HudMath.money(accounts, balance, kinds)
    local source = type(accounts) == 'table' and accounts or nil
    if not source and balanceText(balance) then source = { [kinds.bank or 'bank'] = balance } end
    local out = {}
    for _, kind in ipairs({ 'cash', 'bank', 'other' }) do
        local v = source and kinds[kind] and balanceText(source[kinds[kind]])
        if v then out[#out + 1] = { kind = kind, balance = v } end
    end
    return out
end

local function label(v)
    return type(v) == 'string' and v ~= '' and #v <= 48 and not v:find('%c') and v or nil
end

--- The job line from the `job` field: `{ label, grade, duty }`, or nil
--- without a primary job.
function HudMath.job(job)
    if type(job) ~= 'table' or (not label(job.label) and not label(job.groupId)) then
        return nil
    end
    return {
        label = label(job.label) or job.groupId,
        grade = label(job.gradeLabel),
        duty = job.duty == true,
    }
end

--- The name of the first group that has one in `names` and is not the job.
function HudMath.group(groups, names, job)
    for _, g in ipairs(type(groups) == 'table' and groups or {}) do
        local id = type(g) == 'table' and g.groupId
        if id and id ~= job and label(names[id]) then return names[id] end
    end
    return nil
end

--- The vehicle's gear for the page: 'N' standing, 'R' backwards.
function HudMath.gear(gear, speed)
    if type(gear) ~= 'number' then return nil end
    if gear == 0 then return speed > 0.5 and 'R' or 'N' end
    return speed < 0.1 and gear == 1 and 'N' or tostring(math.floor(gear))
end

--- `v` between 0 and `max` as a whole percent, or nil.
function HudMath.percent(v, max)
    if type(v) ~= 'number' or v ~= v or max <= 0 then return nil end
    return math.floor(math.max(0, math.min(1, v / max)) * 100 + 0.5)
end

--- Kilometres driven as whole kilometres or miles, or nil.
function HudMath.distance(km, unit)
    if type(km) ~= 'number' or km ~= km or km < 0 then return nil end
    return math.floor(km * (unit == 'mph' and 0.621371 or 1)) % 1000000
end

--- The rounds to show for a weapon: `{ clip, rest }`, only `rest` for one
--- thrown or without a magazine, nil for one without ammunition.
function HudMath.rounds(total, clip, clipSize)
    if type(total) ~= 'number' or type(clipSize) ~= 'number' or clipSize < 1 then return nil end
    total = math.max(0, math.floor(total))
    if clipSize == 1 then return { rest = total } end
    clip = math.max(0, math.min(total, math.floor(tonumber(clip) or 0)))
    return { clip = clip, rest = total - clip }
end

--- The names and icons by unsigned weapon hash; `hash` turns a name into one.
function HudMath.weapons(hash, ...)
    local out = {}
    for _, list in ipairs({ ... }) do
        for name, w in pairs(list) do
            out[hash(name) & 0xFFFFFFFF] = { label = w[1], icon = w[2] }
        end
    end
    return out
end

-- Vehicle classes that are not cars.
local KINDS = { [8] = 'bike', [13] = 'bicycle', [14] = 'boat', [15] = 'heli', [16] = 'plane', [21] = 'train' }

--- What kind of vehicle a vehicle class is.
function HudMath.kind(class) return KINDS[class] or 'car' end

--- The unit of the speed for that kind: knots in boats and aircraft when
--- the player wants them.
function HudMath.unit(kind, unit, knots)
    if knots and (kind == 'boat' or kind == 'heli' or kind == 'plane') then return 'knots' end
    return unit
end

--- Metres as whole metres or feet.
function HudMath.altitude(metres, unit)
    if type(metres) ~= 'number' or metres ~= metres then return nil end
    return math.floor(metres * (unit == 'ft' and 3.28084 or 1) + 0.5)
end

--- A way in metres as text parts: `{ value, unit }`, "350 m" or "1.2 km",
--- in feet and miles with `mph`.
function HudMath.way(metres, unit)
    if type(metres) ~= 'number' or metres ~= metres or metres < 0 then return nil end
    if unit == 'mph' then
        local feet = metres * 3.28084
        if feet < 1000 then return { value = tostring(math.floor(feet / 10 + 0.5) * 10), unit = 'ft' } end
        return { value = ('%.1f'):format(metres / 1609.344), unit = 'mi' }
    end
    if metres < 995 then return { value = tostring(math.floor(metres / 10 + 0.5) * 10), unit = 'm' } end
    return { value = ('%.1f'):format(metres / 1000), unit = 'km' }
end

--- The postal codes of data/postals.json: `{ { code, x, y } }`. It takes
--- lists with `code` or `postal`, and x and y.
function HudMath.postals(raw)
    local out = {}
    for _, p in ipairs(type(raw) == 'table' and raw or {}) do
        local code = type(p) == 'table' and (p.code or p.postal)
        local x, y = type(p) == 'table' and tonumber(p.x), type(p) == 'table' and tonumber(p.y)
        if code and x and y and #tostring(code) <= 12 then out[#out + 1] = { code = tostring(code), x = x, y = y } end
    end
    return out
end

--- The code nearest to x, y, or nil.
function HudMath.nearest(postals, x, y)
    local best, code = nil, nil
    for i = 1, #postals do
        local p = postals[i]
        local dx, dy = p.x - x, p.y - y
        local d = dx * dx + dy * dy
        if not best or d < best then best, code = d, p.code end
    end
    return code
end

--- What shows, from Config, as the page takes it.
function HudMath.settings(config)
    local v, w, i = config.vehicle, config.weapon, config.info
    local out = {
        unit = v.unit, dial = v.style, panel = v.panel == true, lamps = v.lamps == true, distance = v.distance == true,
        lowFuel = v.lowFuel, badEngine = v.badEngine, altitude = v.altitude,
        weaponPanel = w.panel == true, weaponPicture = w.picture == true, weaponCondition = w.condition == true,
        cents = config.money.cents == true, tint = config.money.tint == true, moneyWhen = config.money.when, moneyChange = config.money.change == true,
        icons = config.look.icons == true, arrange = i.arrange, hours = i.hours, dateOrder = i.date, infoWhen = i.when,
        compassStyle = config.compass.style, crossing = config.location.crossing == true, placeDark = config.location.background,
    }
    for _, k in ipairs(HudMath.ELEMENTS) do out[k] = config.show[k] == true end
    return out
end
