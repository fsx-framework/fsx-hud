-- SPDX-License-Identifier: Apache-2.0

-- Status icons of other scripts, in the row with ours. An icon belongs to
-- the script that adds it and goes when that script stops.
--
--   exports.fsx_hud:setIcon('drunk', { icon = 'drop', label = 'Drunk', value = 40, colour = '#a855f7' })
--   exports.fsx_hud:setIcon('drunk', { value = 60 })   -- only what changes
--   exports.fsx_hud:removeIcon('drunk')

NeedsIcons = {}

local MOST = 12
local icons, count = {}, 0 -- ID -> { by, order, fields }
local order = 0

--- Turns one field into what the page takes, or nil when it does not fit.
local CHECK = {
    icon = function(v) return type(v) == 'string' and #v <= 200 and v or nil end,
    label = function(v) return type(v) == 'string' and #v <= 48 and v or nil end,
    text = function(v) return (type(v) == 'string' or type(v) == 'number') and #tostring(v) <= 8 and tostring(v) or nil end,
    colour = function(v) return type(v) == 'string' and v:match('^#%x%x%x%x%x%x$') end,
    value = function(v) return type(v) == 'number' and v == v and math.floor(math.max(0, math.min(100, v)) + 0.5) or nil end,
    high = function(v) return type(v) == 'boolean' and v or nil end,
    shown = function(v) if type(v) == 'boolean' then return v end return nil end,
}

--- Every icon in the order it was added, for the page.
function NeedsIcons.list()
    local out = {}
    for id, icon in pairs(icons) do
        local f = { id = 'x-' .. id, order = icon.order }
        for key, value in pairs(icon.fields) do f[key] = value end
        out[#out + 1] = f
    end
    table.sort(out, function(a, b) return a.order < b.order end)
    return out
end

local function tell()
    if Hud.runs('needs') then Hud.sendChanged({ type = 'icons', icons = NeedsIcons.list() }) end
end
NeedsIcons.tell = tell

exports('setIcon', function(id, fields)
    if type(id) ~= 'string' or not id:match('^[%w_%-]+$') or #id > 32 or type(fields) ~= 'table' then return false, 'INVALID_ARGUMENT' end
    local by = GetInvokingResource() or '?'
    local icon = icons[id]
    if icon and icon.by ~= by then return false, 'TAKEN' end
    if not icon and count >= MOST then return false, 'LIMIT' end
    local next_ = { value = 100, shown = true, icon = 'info', label = id }
    for key, value in pairs(icon and icon.fields or {}) do next_[key] = value end
    for key, value in pairs(fields) do
        if CHECK[key] then
            local fits = CHECK[key](value)
            if fits == nil and value ~= false then return false, 'INVALID_ARGUMENT' end
            next_[key] = fits
        end
    end
    if not icon then
        count, order = count + 1, order + 1
        icon = { by = by, order = order }
        icons[id] = icon
    end
    icon.fields = next_
    tell()
    return true
end)

exports('removeIcon', function(id)
    local icon = icons[id]
    if not icon or icon.by ~= (GetInvokingResource() or '?') then return false, 'NOT_FOUND' end
    icons[id], count = nil, count - 1
    tell()
    return true
end)

AddEventHandler('onClientResourceStop', function(name)
    for id, icon in pairs(icons) do
        if icon.by == name then icons[id], count = nil, count - 1 end
    end
    tell()
end)
