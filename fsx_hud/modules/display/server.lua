-- SPDX-License-Identifier: Apache-2.0

-- The server's name and how many players are on, for every HUD, in the
-- replicated GlobalState `fsx_hud:server`. Set when it changes, never on a
-- timer.

local KEY = 'fsx_hud:server'
local last = nil

local function publish()
    local online, name = GetNumPlayerIndices(), GetConvar('sv_projectName', '')
    if name == '' then name = GetConvar('sv_hostname', '') end
    local key = online .. '|' .. name
    if key == last then return end
    last = key
    GlobalState[KEY] = { online = online, name = name }
end

AddEventHandler('playerJoining', publish)
-- the leaving player is still counted while this runs
AddEventHandler('playerDropped', function() SetTimeout(500, publish) end)
AddEventHandler('onResourceStart', function(name)
    if name == GetCurrentResourceName() then publish() end
end)
