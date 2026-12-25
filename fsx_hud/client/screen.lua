-- SPDX-License-Identifier: Apache-2.0

-- What a player does with the whole screen: hide the HUD, cinematic bars,
-- and the keys for both. Then the exports other scripts use for it.

local cinema, owner = false, nil -- owner: the script that turned it on
local tried = 0
local TRY_MS = 1500

local function setCinema(on, size, by)
    cinema, owner = on, on and by or nil
    Hud.hide('cinema', on)
    Hud.send({ type = 'cinema', on = on, size = size or Config.cinema.size })
end

local function toggleHud()
    if not Hud.loaded then return end
    local hide = not Hud.isHidden('player')
    Hud.hide('player', hide)
    if hide then Hud.toast(FSX.locale('screen.hidden', { command = Config.hud.command })) end
end

local function toggleCinema(size)
    if Hud.loaded then setCinema(not cinema, size) end
end

--- Show the bars for a moment while the player sets their size.
local function tryCinema()
    tried = tried + 1
    local mine = tried
    Hud.send({ type = 'cinema', on = true, size = Config.cinema.size })
    SetTimeout(TRY_MS, function()
        if tried == mine and not cinema then Hud.send({ type = 'cinema', on = false, size = Config.cinema.size }) end
    end)
end

--- A command named by a setting; an empty name is no command.
function Hud.command(name, fn)
    name = tostring(name or ''):match('^[%w_%-]+$')
    if name then RegisterCommand(name, fn, false) end
end

Hud.command(Config.hud.command, toggleHud)
Hud.command(Config.cinema.command, function(_, args)
    local size = tonumber(args and args[1])
    if size then
        size = math.max(4, math.min(25, math.floor(size)))
        if cinema then return setCinema(true, size) end
    end
    toggleCinema(size)
end)

FSXKeys.add({ name = 'hud', label = FSX.locale('key.hud'), key = Config.key.hud, onPress = toggleHud })
FSXKeys.add({ name = 'cinema', label = FSX.locale('key.cinema'), key = Config.key.cinema, onPress = function() toggleCinema() end })

FSXOptions.onChange(function(changed)
    if not changed['cinema.size'] then return end
    if cinema then return setCinema(true, nil, owner) end
    if Hud.preview then tryCinema() end
end)

AddEventHandler('onClientResourceStop', function(name)
    if cinema and owner == name then setCinema(false) end
end)

--- Show or hide the HUD for the script that calls: it stays hidden until
--- that script shows it again or stops.
exports('setVisible', function(on)
    Hud.hide('resource ' .. (GetInvokingResource() or '?'), on == false)
    return true
end)

exports('isVisible', function() return Hud.visible() end)
exports('setCinema', function(on, size)
    size = tonumber(size)
    setCinema(on == true, size and math.max(4, math.min(25, math.floor(size))) or nil, GetInvokingResource())
    return true
end)
exports('isCinema', function() return cinema end)
