// SPDX-License-Identifier: Apache-2.0

// Which settings of the HUD do nothing while another has the value it has,
// so that the menu can say so. No DOM here.

const PACKAGE = 'fsx_hud';

const off = (key) => ({ key, idle: (v) => v === false });
const never = (key) => ({ key, idle: (v) => v === 'never' });

const INFO = off('show.info');
const VEHICLE = off('show.vehicle');
const PLACE = off('show.location');
const WEAPON = off('show.weapon');
const ICONS = off('status.show');
const MAP = never('minimap.show');

/** The settings each one hangs on, the outermost first. */
const ONE = {
  'hud.refresh': [VEHICLE],
  'info.when': [INFO], 'info.arrange': [INFO], 'info.hours': [INFO, off('show.clock')], 'info.date': [INFO, off('show.date')],
  'show.logo': [INFO], 'show.server': [INFO], 'show.id': [INFO], 'show.online': [INFO], 'show.clock': [INFO], 'show.date': [INFO], 'show.job': [INFO],
  'show.group': [INFO], 'show.cash': [INFO], 'show.bank': [INFO], 'show.other': [INFO],
  'show.street': [PLACE], 'show.waypoint': [PLACE], 'show.postal': [PLACE], 'show.compass': [PLACE], 'location.when': [PLACE],
  'location.background': [PLACE],
  'location.crossing': [PLACE, off('show.street')],
  'minimap.shape': [MAP], 'minimap.north': [MAP], 'minimap.northMark': [MAP],
  'status.colour': [ICONS, off('status.backdrop')], 'status.opacity': [ICONS, off('status.backdrop')],
};

/** The same for every setting whose key starts so. */
const MANY = [['money.', [INFO]], ['vehicle.', [VEHICLE]], ['compass.', [PLACE, off('show.compass')]], ['weapon.', [WEAPON]], ['status.', [ICONS]]];

/** An icon: its colour needs it to show, its limit that it shows by itself. */
function icon(key) {
  const [, id, what] = /^items\.(\w+)\.(\w+)$/.exec(key) ?? [];
  if (!id) return null;
  if (what === 'colour') return [ICONS, never(`items.${id}.show`)];
  if (what === 'at') return [ICONS, { key: `items.${id}.show`, idle: (v) => v !== 'auto' }];
  return [ICONS];
}

/**
 * The setting because of which `setting` of package `pack` does nothing now,
 * or null. One the owner keeps is not in `pack` and counts as no reason.
 */
export function idleBecause(pack, setting) {
  if (pack.name !== PACKAGE || setting.key === 'status.show') return null;
  const rules = ONE[setting.key] ?? icon(setting.key) ?? MANY.find(([start]) => setting.key.startsWith(start))?.[1] ?? [];
  const all = pack.groups.flatMap((g) => g.settings);
  for (const { key, idle } of rules) {
    const other = all.find((s) => s.key === key);
    if (other && idle(other.value)) return other;
  }
  return null;
}
