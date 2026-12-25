-- SPDX-License-Identifier: Apache-2.0
-- fsx_hud: the HUD, the minimap, the status icons, and one settings menu for
-- every package. Each part can be turned off (modules.* in settings.cfg).
fx_version 'cerulean'
game 'gta5'

version '0.1.1'
fsx_sdk '>=1.0.0 <2.0.0'
description 'FSX HUD: display, minimap, status icons and the settings menu'

-- Core access, approved by the owner with `fsx-server resources sync`. Only
-- the status icons use it: status.read for hunger, thirst and stress,
-- status.adjust for stress, groups.read for jobs without stress. Money and
-- job are the player's own client fields, `[adapter] client_fields`.
fsx_requires { 'status', 'groups' }
fsx_grants { 'status.read', 'status.adjust', 'groups.read' }

-- fsx_core cannot be a `dependency` here: it is server only, and this
-- package has client scripts. Ensure it before this one in server.cfg.
dependency 'fsx_lib'
nui_callback_strict_mode 'true'

fsx_settings 'settings.json'
shared_script 'config.lua'
shared_script '@fsx_lib/modules/options/shared.lua'
shared_script 'modules/needs/shared.lua'

server_script '@fsx_core/server/sdk.lua'
server_script 'modules/display/server.lua'
server_script 'modules/needs/server.lua'
server_script 'modules/needs/stress_server.lua'
server_script 'modules/settings/server.lua'

client_script '@fsx_core/client/sdk.lua'
client_script '@fsx_lib/modules/keys/client.lua'
client_script '@fsx_lib/modules/style/theme.lua'
client_script '@fsx_lib/modules/style/layout.lua'
client_script 'client/core.lua'
client_script 'client/screen.lua'
client_script 'modules/display/shared.lua'
client_script 'modules/display/weapons.lua'
client_script 'modules/display/info.lua'
client_script 'modules/display/vehicle.lua'
client_script 'modules/display/place.lua'
client_script 'modules/display/weapon.lua'
client_script 'modules/display/parts.lua'
client_script 'modules/display/client.lua'
client_script 'modules/minimap/shared.lua'
client_script 'modules/minimap/client.lua'
client_script 'modules/needs/icons.lua'
client_script 'modules/needs/stress_client.lua'
client_script 'modules/needs/client.lua'
client_script 'modules/settings/client.lua'

ui_page 'html/index.html'

files {
    'settings.json',
    'locales/*.json',
    'data/postals.json',
    'html/index.html',
    'html/app.js', 'html/place.js',
    'html/css/*.css',
    'html/hud/*.js',
    'html/needs/*.js',
    'html/menu/*.js',
    'html/map/*.png',
    'html/weapons/*.png',
}
