-- SPDX-License-Identifier: Apache-2.0

-- Money, job, group, the server and the clock. Money and job come from the
-- player's own client fields and are sent when they change.

Display = { info = {} }
local Info = Display.info

local WATCHED = { accounts = true, balance = true, job = true, groups = true }

local function texts()
    local out = {}
    for _, key in ipairs({ 'cash', 'bank', 'other', 'unemployed', 'onDuty', 'offDuty', 'kmh', 'mph', 'knots', 'm', 'ft', 'km', 'mi', 'rpm', 'altitude', 'heading', 'postal' }) do
        out[key] = FSX.locale('hud.' .. key)
    end
    return out
end

--- Which account each money field shows.
local function kinds()
    return { cash = Config.money.cash, bank = Config.money.bank, other = Config.money.other ~= '' and Config.money.other or nil }
end

function Info.status()
    if not Hud.runs('display') then return end
    local job = FSX.client.get('job')
    Hud.sendChanged({
        type = 'status',
        money = HudMath.money(FSX.client.get('accounts'), FSX.client.get('balance'), kinds()),
        job = HudMath.job(job),
        group = HudMath.group(FSX.client.get('groups'), Config.groups, type(job) == 'table' and job.groupId or nil),
        currency = Config.money.currency,
    })
end

FSX.client.on('changed', function(names)
    for _, name in ipairs(type(names) == 'table' and names or {}) do
        if WATCHED[name] then return Info.status() end
    end
end)

--- The server's name and players, and this player's ID.
function Info.server()
    if not Hud.runs('display') then return end
    local server = GlobalState['fsx_hud:server']
    server = type(server) == 'table' and server or {}
    Hud.sendChanged({
        type = 'info', name = Config.info.serverName ~= '' and Config.info.serverName or server.name, logo = Config.info.logo,
        online = server.online, id = GetPlayerServerId(PlayerId()), clock = Config.info.clock,
    })
end

AddStateBagChangeHandler('fsx_hud:server', 'global', function()
    -- the bag holds the new value once its handlers have run
    SetTimeout(0, Info.server)
end)

--- The date a time script gives, or the game's own.
local function today()
    local shared = GlobalState['fsx:time']
    local d = type(shared) == 'table' and shared.date
    if type(d) == 'table' and math.tointeger(d.day) and math.tointeger(d.month) and math.tointeger(d.year) then return d.day, d.month, d.year end
    return GetClockDayOfMonth(), GetClockMonth() + 1, GetClockYear()
end

--- The game's time and date, sent when the minute changes.
function Info.clock()
    if Config.info.clock ~= 'game' then return end
    local day, month, year = today()
    Hud.sendChanged({ type = 'clock', hours = GetClockHours(), minutes = GetClockMinutes(), day = day, month = month, year = year })
end

--- The place of each field that left the block.
local function pills()
    local out = {}
    for id, pill in pairs(Config.pills) do
        if pill.place ~= '' then out[id] = pill.place end
    end
    return out
end

--- How far each part and field is stretched.
local function stretches()
    local out = {
        info = Config.info.stretch, vehicle = Config.vehicle.stretch, weapon = Config.weapon.stretch,
        street = Config.location.stretch, compass = Config.compass.stretch,
    }
    for id, pill in pairs(Config.pills) do out[id] = pill.stretch end
    return out
end

--- What shows, where and how.
function Info.settings()
    Hud.send({
        type = 'settings', settings = HudMath.settings(Config), dial = { colour = Config.vehicle.colour }, look = Config.look,
        places = {
            info = Config.info.place, vehicle = Config.vehicle.place, weapon = Config.weapon.place,
            street = Config.location.place, compass = Config.compass.place,
        },
        pills = pills(), stretch = stretches(),
    })
end

function Info.start()
    Hud.send({ type = 'text', text = texts() })
    Info.settings()
    Info.server()
    Info.status()
end

--- Show money for a moment, also when it only shows on a change.
local function showMoney()
    if Hud.runs('display') then Hud.send({ type = 'peek', what = 'money' }) end
end
Hud.command(Config.money.command, showMoney)
exports('showMoney', function()
    showMoney()
    return true
end)

FSXKeys.add({
    name = 'info', label = FSX.locale('key.info'), key = Config.key.info,
    onPress = function() Hud.send({ type = 'peek', what = 'info', on = true }) end,
    onRelease = function() Hud.send({ type = 'peek', what = 'info', on = false }) end,
})

exports('getSettings', function() return HudMath.settings(Config) end)
