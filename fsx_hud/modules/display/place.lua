-- SPDX-License-Identifier: Apache-2.0

-- Street, area, compass, the way to the waypoint and the postal code.

Display.place = {}
local Place = Display.place

local WAYPOINT = 8 -- the blip sprite of the player's own mark
local SAMPLE_WAY = 1250 -- metres, shown in the settings without a mark
local slow = { at = nil }
local postals = nil

--- data/postals.json, read when the postal code is first shown.
local function codes()
    if not postals then
        local ok, raw = pcall(json.decode, LoadResourceFile(GetCurrentResourceName(), 'data/postals.json') or '[]')
        postals = HudMath.postals(ok and raw or nil)
    end
    return postals
end

--- Whether this server has postal codes at all.
function Place.hasPostals() return #codes() > 0 end

local function streetOf(pos)
    local street, crossing = GetStreetNameAtCoord(pos.x, pos.y, pos.z)
    local function name(hash)
        local text = hash and hash ~= 0 and GetStreetNameFromHashKey(hash) or ''
        return text ~= '' and text or nil
    end
    local zone = GetNameOfZone(pos.x, pos.y, pos.z)
    local label = zone and GetLabelText(zone) or nil
    return name(street), name(crossing), label ~= 'NULL' and label or zone
end

--- How far the waypoint is, by road when the game knows a way.
local function wayTo(pos)
    local blip = GetFirstBlipInfoId(WAYPOINT)
    if not Hud.yes(DoesBlipExist(blip)) then return nil end
    local to = GetBlipInfoIdCoord(blip)
    local dx, dy = to.x - pos.x, to.y - pos.y
    local straight = math.sqrt(dx * dx + dy * dy)
    local road = CalculateTravelDistanceBetweenPoints(pos.x + 0.0, pos.y + 0.0, pos.z + 0.0, to.x + 0.0, to.y + 0.0, to.z + 0.0)
    -- the game answers 100000 for a road it has not loaded
    if type(road) == 'number' and road >= straight and road < 99999 then return road end
    return straight
end

local function readSlow(entity)
    local show, pos = Config.show, GetEntityCoords(entity)
    slow.street, slow.cross, slow.zone, slow.way, slow.postal = nil, nil, nil, nil, nil
    if show.street or Hud.preview then slow.street, slow.cross, slow.zone = streetOf(pos) end
    if show.waypoint then slow.way = HudMath.way(wayTo(pos) or (Hud.preview and SAMPLE_WAY) or nil, Config.vehicle.unit) end
    if show.postal then slow.postal = HudMath.nearest(codes(), pos.x, pos.y) end
end

--- The direction the player looks or stands, as the game's heading.
local function heading(entity)
    if Config.compass.follow == 'camera' then return GetGameplayCamRot(2).z % 360 end
    return GetEntityHeading(entity)
end

--- True when the compass has to be read often.
function Place.tick(entity, inside, now)
    local shows = Hud.preview or (Config.show.location and (inside or Config.location.when == 'always'))
    if not shows then
        Hud.sendChanged({ type = 'place', on = false })
        return false
    end
    if not slow.at or now - slow.at >= Config.every.street then
        slow.at = now
        readSlow(entity)
    end
    local message = {
        type = 'place', on = true, street = slow.street, cross = slow.cross, zone = slow.zone, way = slow.way, postal = slow.postal,
    }
    if Config.show.compass or Hud.preview then message.bearing, message.point = HudMath.compass(heading(entity)) end
    Hud.sendChanged(message)
    return Config.show.compass and Config.compass.style ~= 'letter'
end

function Place.refresh() slow.at = nil end
