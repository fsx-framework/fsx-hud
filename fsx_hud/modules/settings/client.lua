-- SPDX-License-Identifier: Apache-2.0

-- One menu for the settings of every package, and Edit Mode for the HUD.
--
-- Any package belongs to it that has a settings.json with settings for
-- players (`fsx_settings 'settings.json'` and the options module of
-- fsx_lib). The menu asks each through its export `playerSettings`, which
-- checks and keeps the player's choice. Nothing is stored here.
--
-- Events for packages with parts on the screen (fsx_lib's style/layout.lua):
--   fsx_lib:settingsShown (on)      the menu or Edit Mode is open: show samples
--   fsx_lib:layoutEditing (on)      Edit Mode: draw every part, hidden ones too
--   fsx_lib:layoutPop (parts, out)  parts by package that join or come loose
--   fsx_lib:layoutRects (resource, elements)   where its parts are

local RES = GetCurrentResourceName()
local open, editing = false, false
local LEFT = 'fsx:menu' -- where the player left the menu, kept on their PC
local MOST_TEXT = 200 -- bytes

local WORDS = {
    'title', 'hint', 'search', 'none', 'empty', 'reset', 'resetAll', 'resetAsk', 'saved', 'notSaved', 'idle', 'off', 'badColour', 'accent', 'close', 'looks', 'looksHelp', 'share',
    'shareHelp', 'copy', 'copied', 'paste', 'use', 'badCode', 'used', 'partly', 'edit', 'editTitle', 'editHelp', 'editSnap', 'editSafe', 'editZones', 'undo',
    'redo', 'editDone', 'editReset', 'editDiscard', 'hide', 'show', 'look.standard', 'look.minimal', 'look.clean', 'look.race', 'look.full',
}

--- Settings of the HUD for something this server does not have.
local function useless()
    return {
        ['show.logo'] = Config.info.logo == '', ['show.other'] = Config.money.other == '', ['show.group'] = next(Config.groups) == nil,
        ['show.postal'] = not Display.place.hasPostals(),
    }
end

--- `view` without those; a group left empty goes too.
local function fitting(view)
    local out, groups = {}, {}
    for key, value in pairs(view) do out[key] = value end
    local skip = useless()
    for _, group in ipairs(view.groups) do
        local kept = {}
        for _, s in ipairs(group.settings) do
            if not skip[s.key] then kept[#kept + 1] = s end
        end
        if #kept > 0 then groups[#groups + 1] = { label = group.label, settings = kept } end
    end
    out.groups = groups
    return out
end

--- What `resource` lets this player set, after `change` when given. Nil
--- when it has nothing to set or refuses the change.
local function ask(resource, change)
    local ok, view = pcall(function() return exports[resource]:playerSettings(change) end)
    if ok and type(view) == 'table' and type(view.groups) == 'table' then return resource == RES and fitting(view) or view end
    return nil
end

--- Every started package with settings for this player. This one is first,
--- the others follow by name.
local function packages()
    local out, left = {}, FSXOptions.locks(Config.menu.leaveOut)
    for i = 0, GetNumResources() - 1 do
        local name = GetResourceByFindIndex(i)
        if name and not left[name] and GetResourceState(name) == 'started' and GetResourceMetadata(name, 'fsx_settings', 0) == 'settings.json' then
            local view = ask(name)
            if view and #view.groups > 0 then out[#out + 1] = view end
        end
    end
    table.sort(out, function(a, b)
        if (a.name == RES) ~= (b.name == RES) then return a.name == RES end
        return tostring(a.label) < tostring(b.label)
    end)
    return out
end

local function setEditing(on)
    if editing == on then return end
    editing = on
    TriggerEvent('fsx_lib:layoutEditing', on)
end

local function close()
    if not open then return false, 'NOT_OPEN' end
    open = false
    setEditing(false)
    SetNuiFocus(false, false)
    Hud.send({ type = 'menuClose' })
    TriggerEvent('fsx_lib:settingsShown', false)
    return true
end

--- `{ tab, scroll, search }` as the page told it, or nil.
local function placeInMenu(raw)
    if type(raw) ~= 'table' or type(raw.tab) ~= 'string' or type(raw.search) ~= 'string' or type(raw.scroll) ~= 'number' then return nil end
    if #raw.tab > MOST_TEXT or #raw.search > MOST_TEXT then return nil end
    return { tab = raw.tab, scroll = raw.scroll, search = raw.search }
end

local function lastPlace()
    local ok, raw = pcall(json.decode, GetResourceKvpString(LEFT) or 'null')
    return ok and placeInMenu(raw) or nil
end

--- Open the menu at the settings of `name` when it is given, else where
--- the player left it.
local function show(name)
    if not Config.modules.settings then return false, 'TURNED_OFF' end
    if open then return false, 'ALREADY_OPEN' end
    local text, e = {}, Config.editor
    for _, key in ipairs(WORDS) do text[key] = FSX.locale('menu.' .. key) end
    open = true
    SetNuiFocus(true, true)
    -- first, so that a page knows it is a sample before it is measured
    TriggerEvent('fsx_lib:settingsShown', true)
    Hud.send({
        type = 'menuOpen', packages = packages(), text = text, at = type(name) == 'string' and name or nil, left = lastPlace(),
        look = {
            title = Config.menu.title, looks = Config.menu.looks, share = Config.menu.share, editor = e.enabled, overlap = e.overlap,
            pop = e.pop, rows = e.rows, snap = e.snap, safe = e.safe, zones = e.zones,
        },
    })
    return true
end

local function toggle(name)
    if not close() then show(name) end
end

Hud.command(Config.menu.command, function(_, args) toggle(args and args[1]) end)
FSXKeys.add({ name = 'menu', label = FSX.locale('key.menu'), key = Config.key.menu, onPress = function() toggle() end })

exports('openSettings', show)
exports('closeSettings', close)
exports('isSettingsOpen', function() return open end)

-- ------------------------------------------------------------ the page

RegisterNUICallback('choose', function(data, cb)
    if not open or type(data) ~= 'table' or type(data.resource) ~= 'string' or (data.all ~= true and type(data.key) ~= 'string') then
        return cb({ ok = false })
    end
    if GetResourceMetadata(data.resource, 'fsx_settings', 0) ~= 'settings.json' then return cb({ ok = false }) end
    local view = ask(data.resource, { key = data.key, value = data.value, all = data.all == true })
    -- a refused change still answers what counts now
    cb({ ok = view ~= nil, package = view or ask(data.resource) })
end)

RegisterNUICallback('edit', function(data, cb)
    setEditing(open and Config.editor.enabled and type(data) == 'table' and data.on == true)
    cb({ ok = true })
end)

RegisterNUICallback('pop', function(data, cb)
    if editing and type(data) == 'table' and type(data.parts) == 'table' then
        TriggerEvent('fsx_lib:layoutPop', data.parts, data.out == true)
    end
    cb({ ok = true })
end)

RegisterNUICallback('copy', function(data, cb)
    local text = open and type(data) == 'table' and type(data.text) == 'string' and data.text or ''
    cb({ ok = text ~= '' and exports.fsx_lib:setClipboard(text) == true })
end)

RegisterNUICallback('menuLeft', function(data, cb)
    local place = placeInMenu(data)
    if place then SetResourceKvp(LEFT, json.encode(place)) end
    cb({ ok = place ~= nil })
end)

RegisterNUICallback('menuClosed', function(_, cb)
    close()
    cb({ ok = true })
end)

AddEventHandler('fsx_lib:layoutRects', function(resource, elements)
    if editing and type(resource) == 'string' and type(elements) == 'table' then
        Hud.send({ type = 'rects', resource = resource, elements = elements })
    end
end)

AddEventHandler('onClientResourceStop', function(name)
    if name == RES then close() end
end)

FSXOptions.onChange(function(changed)
    if changed['modules.settings'] and not Config.modules.settings then close() end
end)

-- ------------------------------------------------------------ for the owner

--- What this player chose, as lines for settings.cfg.
local function lines()
    local out = {}
    for _, view in ipairs(packages()) do
        for _, group in ipairs(view.groups) do
            for _, s in ipairs(group.settings) do
                if s.changed and not tostring(s.value):find('["%c]') then
                    out[#out + 1] = ('setr fsx:%s:%s "%s"'):format(view.name, s.key, tostring(s.value))
                end
            end
        end
    end
    return out
end

-- The server sends it to who may use the command (server.lua).
RegisterNetEvent('fsx_hud:exportSettings', function()
    local out = lines()
    if #out == 0 then return Hud.toast(FSX.locale('menu.exportNone')) end
    local done = exports.fsx_lib:setClipboard(table.concat(out, '\n') .. '\n')
    if done then Hud.toast(FSX.locale('menu.exported', { count = #out }), 'success') end
end)
