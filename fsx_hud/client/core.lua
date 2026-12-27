-- SPDX-License-Identifier: Apache-2.0

-- The start of the client side: messages to the page, the reasons why the
-- HUD is hidden, and the parts of this package that run (`modules.*`).
--
-- A part is `Hud.part(name, { start, stop, changed })`. `start` runs when a
-- character is loaded, `stop` when it is gone, and both when the owner
-- turns the part on or off. `changed(keys)` hears settings, `again()` sends
-- the page everything once more.

Hud = { loaded = false, preview = false, sent = {} }

local RES = GetCurrentResourceName()
local parts, running = {}, {}
local hidden, reasons = {}, 0 -- reason -> true

function Hud.send(message)
    message.fsx = 1
    SendNUIMessage(message)
end

--- Send `message` only when it differs from the last one of its type.
function Hud.sendChanged(message)
    local key = json.encode(message)
    if Hud.sent[message.type] == key then return false end
    Hud.sent[message.type] = key
    Hud.send(message)
    return true
end

--- A native's answer as a boolean: some give 1 and 0.
function Hud.yes(v)
    return v == true or (type(v) == 'number' and v ~= 0)
end

--- What the export "resource.name" of a setting answers for `...`, or nil.
function Hud.ask(name, ...)
    local resource, export = tostring(name or ''):match('^([%w_%-]+)%.([%w_]+)$')
    if not resource or GetResourceState(resource) ~= 'started' then return nil end
    local args = table.pack(...)
    local ok, answer = pcall(function()
        return exports[resource][export](exports[resource], table.unpack(args, 1, args.n))
    end)
    if ok then return answer end
    return nil
end

function Hud.toast(text, kind)
    pcall(function() exports.fsx_lib:toast({ text = text, kind = kind or 'info' }) end)
end

-- ------------------------------------------------------------ visible

--- Whether the HUD is on the screen.
function Hud.visible()
    return Hud.loaded and reasons == 0
end

local function tell()
    if Hud.sendChanged({ type = 'visible', on = Hud.visible() }) then
        TriggerEvent('fsx_hud:visible', Hud.visible())
    end
end

--- Hide the HUD for `reason`, or take that reason back.
function Hud.hide(reason, on)
    if (hidden[reason] == true) == (on == true) then return end
    hidden[reason] = on == true or nil
    reasons = reasons + (on and 1 or -1)
    tell()
end

function Hud.isHidden(reason) return hidden[reason] == true end

-- ------------------------------------------------------------ parts

function Hud.part(name, part)
    parts[#parts + 1] = name
    parts[name] = part
end

function Hud.runs(name) return running[name] == true end

local function sync()
    for _, name in ipairs(parts) do
        local on = Hud.loaded and Config.modules[name] == true
        if on ~= (running[name] == true) then
            running[name] = on or nil
            if on then parts[name].start() else parts[name].stop() end
        end
    end
end

local function sendParts()
    Hud.send({ type = 'parts', display = Config.modules.display, needs = Config.modules.needs, scale = Config.look.size / 100 })
end

FSXOptions.onChange(function(changed)
    if not Hud.loaded then return end
    sendParts()
    sync()
    for _, name in ipairs(parts) do
        if running[name] and parts[name].changed then parts[name].changed(changed) end
    end
end)

-- ------------------------------------------------------------ the game's screen

--- The player still chooses a character or a place to spawn. The core has
--- loaded the character by then.
function Hud.choosing() return LocalPlayer.state['fsx:choosing'] == true end

--- A script shows a page over the whole screen.
local function page() return LocalPlayer.state['fsx:page'] == true end

--- That, the pause menu, a black screen or the flight to another character.
local function busy()
    return Hud.choosing() or page() or Hud.yes(IsPauseMenuActive()) or Hud.yes(IsScreenFadedOut()) or Hud.yes(IsPlayerSwitchInProgress())
end

local generation = 0

local function watch()
    generation = generation + 1
    local mine = generation
    CreateThread(function()
        while generation == mine do
            Hud.hide('game', busy())
            Wait(200)
        end
    end)
end

-- ------------------------------------------------------------ start and stop

function Hud.load()
    if Hud.loaded then return end
    Hud.loaded, Hud.sent = true, {}
    sendParts()
    Hud.hide('game', busy()) -- before the first look: nothing may flash up
    watch()
    sync()
    tell()
end

function Hud.unload()
    if not Hud.loaded then return end
    Hud.loaded = false
    generation = generation + 1
    sync()
    tell()
    Hud.send({ type = 'unloaded' })
end

--- The page listens from now on. What was sent before may not have reached it.
RegisterNUICallback('ready', function(_, cb)
    cb({ ok = true })
    if not Hud.loaded then return end
    Hud.sent = {}
    sendParts()
    for _, name in ipairs(parts) do
        if running[name] then parts[name].again() end
    end
    Hud.sendChanged({ type = 'visible', on = Hud.visible() })
end)

FSX.client.on('loaded', Hud.load)
FSX.client.on('unloaded', Hud.unload)

AddEventHandler('onClientResourceStart', function(name)
    if name == RES and FSX.client.isLoaded() then Hud.load() end
end)

AddEventHandler('onResourceStop', function(name)
    if name == RES then return Hud.unload() end
    Hud.hide('resource ' .. name, false) -- its wish goes with it
end)

-- A settings menu is open: the parts show samples of what the player is
-- not using right now.
AddEventHandler('fsx_lib:settingsShown', function(on)
    Hud.preview = on == true
end)
