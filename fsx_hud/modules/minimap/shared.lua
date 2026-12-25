-- SPDX-License-Identifier: Apache-2.0
-- Where the minimap goes and when it shows. No natives here.

MapMath = {}

--- Whether the minimap shows: `always`, only in a `vehicle`, or `never`.
function MapMath.shows(inVehicle, show)
    return show == 'always' or (show ~= 'never' and inVehicle == true)
end

-- Where the game itself puts the minimap's components, in shares of a
-- screen, from the bottom left (the game's frontend settings).
MapMath.GAME_MAP = {
    minimap = { x = -0.0045, y = 0.002, w = 0.150, h = 0.188888 },
    minimap_mask = { x = 0.020, y = 0.032, w = 0.111, h = 0.159 },
    minimap_blur = { x = -0.03, y = 0.022, w = 0.266, h = 0.237 },
}

-- What of the screen the game's own map covers: a quarter of the height
-- wide, and this share of it high. html/map/rect.png cuts out exactly this
-- part, and html/map/circle.png the largest circle in its middle.
local MAP_WIDTH, MAP_HEIGHT = 0.25, 1 / 5.674
local WIDE = 16 / 9

local function aspectOf(aspect)
    return type(aspect) == 'number' and aspect >= 0.5 and aspect <= 5 and aspect or WIDE
end

local ACROSS, DOWN = { l = 0, c = 0.5, r = 1 }, { t = 0, m = 0.5, b = 1 }

--- The map's visible rectangle at `place` (the setting), in shares of the
--- screen from the bottom left, kept on the screen: `{ left, bottom,
--- width, height, scale, stretch, inset }`. A circle is as wide as it is high, and
--- `inset` is what the game's own map has left of it. `stretch` is the
--- width compared with the height.
function MapMath.rect(place, aspect, shape, stretch)
    local a = aspectOf(aspect)
    local row, column, x, y, scale = place:match('^(.)(.) (%S+) (%S+) (%S+)$')
    scale = tonumber(scale)
    local height = MAP_HEIGHT * scale
    local wide = stretch or 1
    local whole = MAP_WIDTH / a * scale * wide
    local width = shape == 'circle' and height / a * wide or whole
    local left = tonumber(x) / 100 - width * ACROSS[column]
    local bottom = 1 - tonumber(y) / 100 - height * (1 - DOWN[row])
    return {
        left = math.max(0, math.min(1 - width, left)), bottom = math.max(0, math.min(1 - height, bottom)),
        width = width, height = height, scale = scale, stretch = wide, inset = (whole - width) / 2,
    }
end

--- The components' places that put the map at `rect`: the game's own,
--- scaled from the bottom left. The game counts from the safe zone's
--- corner, upwards in negative numbers, and lays the map out for 16:9.
function MapMath.layout(rect, safeZone, aspect)
    local edge = math.max(0, math.min(0.1, (1 - (tonumber(safeZone) or 1)) / 2))
    local k = rect.scale
    local across = k * rect.stretch
    local dx = (rect.left - rect.inset - edge) * aspectOf(aspect) / WIDE
    local dy = edge - rect.bottom
    local out = {}
    for part, r in pairs(MapMath.GAME_MAP) do
        out[part] = { x = r.x * across + dx, y = r.y * k + dy, w = r.w * across, h = r.h * k }
    end
    return out
end
