-- SPDX-License-Identifier: Apache-2.0

-- The command that gives the owner their own look as lines for
-- settings.cfg. It needs the permission `command.<name>`; the lines are
-- made in the game of who asked, from that player's own choices.

local name = Config.menu.exportCommand:match('^[%w_%-]+$')

if name then
    RegisterCommand(name, function(source)
        if source > 0 then
            TriggerClientEvent('fsx_hud:exportSettings', source)
        else
            print(('[fsx_hud] use /%s in the game: it copies the look of the player who types it'):format(name))
        end
    end, true)
end
