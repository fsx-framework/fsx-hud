-- SPDX-License-Identifier: Apache-2.0

-- The minimap: a rectangle or a circle, its size and place, and when it
-- shows. The game draws the map itself. This moves the parts it is made
-- of and swaps the texture that cuts it out for our own (html/map). The
-- game stretches that texture over the whole minimap_blur part, far larger
-- than the map, and shows the map where its colour is white. The page only
-- learns where the map is, for the street line and Edit Mode.

local GRAPHICS, MASK = 'platform:/textures/graphics', 'radarmasksm'
local TXD = 'fsx_hud_map'
local BARS, NO_BARS = 0, 3 -- SETUP_HEALTH_ARMOUR: the game's bars, or none
local CHECK_MS, LOOK_MS, BARS_MS = 200, 1000, 1000

local txd = nil
local textures = {}  -- shape -> our cut-out, made once
local mask = nil     -- the shape whose cut-out is in place
local placed = nil   -- the layout the parts have, nil: the game's own
local shown = nil    -- whether we let the map show, nil: untouched
local scaleform, north = nil, nil
local barsHidden = false
local generation = 0

local function cut(shape)
    if mask == shape then return end
    if mask then RemoveReplaceTexture(GRAPHICS, MASK) end
    mask = shape
    if not shape then return end
    txd = txd or CreateRuntimeTxd(TXD)
    textures[shape] = textures[shape] or CreateRuntimeTextureFromImage(txd, shape, ('html/map/%s.png'):format(shape))
    AddReplaceTexture(GRAPHICS, MASK, TXD, shape)
end

local function target()
    return MapMath.rect(Config.minimap.place, GetAspectRatio(false), Config.minimap.shape, Config.minimap.stretch)
end

--- Tell the page where the map is, whether it shows, and whether the
--- player hid it.
local function report()
    local r = target()
    Hud.sendChanged({
        type = 'map', on = true, shown = shown == true, off = Config.minimap.show == 'never', shape = Config.minimap.shape,
        left = r.left, bottom = r.bottom, width = r.width, height = r.height,
    })
end

--- The layout for this screen, and a text that changes when it does.
local function layoutNow()
    local layout = MapMath.layout(target(), GetSafeZoneSize(), GetAspectRatio(false))
    local r = layout.minimap
    return layout, ('%s %.4f %.4f %.4f %.4f'):format(Config.minimap.shape, r.x, r.y, r.w, r.h)
end

local function setNorth(on)
    if north == on then return end
    north = on
    SetBlipAlpha(GetNorthRadarBlip(), on and 255 or 0)
end

local function setBars(kind)
    BeginScaleformMovieMethod(scaleform, 'SETUP_HEALTH_ARMOUR')
    ScaleformMovieMethodAddParamInt(kind)
    EndScaleformMovieMethod()
end

--- The game reads the places of its map only when the map changes size.
local function redraw()
    SetBigmapActive(true, false)
    Wait(0)
    SetBigmapActive(false, false)
end

--- Hide the game's health bars. It brings them back at times, so this is
--- called again and again. True the first time: the game empties the map
--- then, and draws it again only when it changes size.
local function hideBars()
    scaleform = scaleform or RequestScaleformMovie('minimap')
    if not Hud.yes(HasScaleformMovieLoaded(scaleform)) then return false end
    setBars(NO_BARS)
    local first = not barsHidden
    barsHidden = true
    return first
end

--- Hide them before the map is drawn, if the game is ready for it in time.
local function hideBarsFirst()
    if barsHidden or not Config.minimap.hideBars then return end
    local till = GetGameTimer() + BARS_MS
    while not hideBars() and GetGameTimer() < till do Wait(50) end
end

--- Bring the game's map in line with the settings. Yields.
local function apply()
    local m, mine = Config.minimap, generation
    hideBarsFirst()
    if generation ~= mine then return end -- stopped meanwhile
    cut(m.shape)
    SetMinimapClipType(m.shape == 'circle' and 1 or 0)
    local layout, name = layoutNow()
    placed = name -- before the wait below: a stop then still restores
    for _, part in ipairs({ 'minimap', 'minimap_mask', 'minimap_blur' }) do
        local r = layout[part]
        SetMinimapComponentPosition(part, 'L', 'B', r.x, r.y, r.w, r.h)
    end
    redraw()
    if m.north then LockMinimapAngle(0) else UnlockMinimapAngle() end
    setNorth(m.northMark)
    report()
end

--- Ask the game, not our own memory: it turns its map on by itself, such as
--- when the player spawns.
local function show(on)
    if Hud.yes(IsRadarHidden()) == on then DisplayRadar(on) end
    if shown == on then return end
    shown = on
    report()
end

--- The safe zone or the resolution may change at any time: look again.
local function look()
    local _, name = layoutNow()
    if name ~= placed then apply() end
    if shown then
        report()
        if Config.minimap.hideBars and hideBars() then apply() end
    end
end

local function decide()
    local inside = Hud.yes(IsPedInAnyVehicle(PlayerPedId(), false))
    show(Hud.visible() and MapMath.shows(inside or Hud.preview, Config.minimap.show))
end

local function start()
    generation = generation + 1
    local mine = generation
    CreateThread(function()
        decide()
        apply()
        local looked = GetGameTimer()
        while generation == mine do
            decide()
            if GetGameTimer() - looked >= LOOK_MS then
                looked = GetGameTimer()
                look()
            end
            Wait(CHECK_MS)
        end
    end)
end

--- Give the map back to the game.
local function stop()
    generation = generation + 1
    cut(nil)
    if placed then
        placed = nil
        for part, r in pairs(MapMath.GAME_MAP) do SetMinimapComponentPosition(part, 'L', 'B', r.x, r.y, r.w, r.h) end
        SetMinimapClipType(0)
        UnlockMinimapAngle()
        setNorth(true)
        if barsHidden then setBars(BARS) end
        barsHidden = false
        CreateThread(redraw)
    end
    if shown == false then DisplayRadar(true) end
    shown, north = nil, nil
    Hud.sendChanged({ type = 'map', on = false, shown = true })
end

local function changed(keys)
    for key in pairs(keys) do
        if key:find('^minimap%.') then return CreateThread(apply) end
    end
end

Hud.part('minimap', { start = start, stop = stop, changed = changed, again = report })
