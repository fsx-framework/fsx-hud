// SPDX-License-Identifier: Apache-2.0

// Ready-made looks, and codes that carry a player's look to another player.
// No DOM here.

const PACKAGE = 'fsx_hud';

/** For the looks that show a thing only when it matters. */
const QUIET = {
  'show.date': false, 'compass.style': 'letter', 'location.when': 'vehicle', 'minimap.show': 'vehicle',
  'items.armour.show': 'auto', 'items.stamina.show': 'auto', 'items.air.show': 'auto',
};

/**
 * Each look: its ID (the name is the text menu.look.<id>) and the settings
 * it changes. What a look does not name goes back to the server's own, as
 * far as any look touches it.
 */
const LOOKS = [
  ['standard', {}],
  ['minimal', {
    ...QUIET,
    'show.server': false, 'show.online': false, 'show.group': false, 'info.arrange': 'row', 'money.when': 'change', 'look.icons': false, 'look.opacity': 0, 'money.tint': false,
    'vehicle.style': 'digital', 'vehicle.panel': false, 'vehicle.lamps': false, 'weapon.panel': false, 'weapon.picture': false,
    'status.style': 'bar', 'status.backdrop': true, 'items.health.show': 'auto', 'items.hunger.show': 'auto', 'items.thirst.show': 'auto', 'items.stress.show': 'auto', 'items.voice.show': 'auto', 'items.radio.show': 'auto',
  }],
  ['clean', {
    ...QUIET,
    'info.arrange': 'column', 'look.opacity': 60, 'look.corners': 24, 'vehicle.style': 'ring', 'vehicle.panel': false, 'minimap.shape': 'circle',
    'status.style': 'fill', 'status.backdrop': false,
  }],
  ['race', {
    ...QUIET,
    'show.info': false, 'vehicle.style': 'sport', 'vehicle.panel': false, 'hud.refresh': 'fast', 'compass.style': 'tape', 'compass.follow': 'camera',
    'status.style': 'hexagon', 'status.backdrop': true, 'items.health.show': 'auto', 'items.hunger.show': 'auto', 'items.thirst.show': 'auto', 'items.voice.show': 'auto',
  }],
  ['full', {
    'show.date': true, 'compass.style': 'degrees', 'location.when': 'always', 'minimap.show': 'always', 'vehicle.style': 'blocks', 'status.style': 'square', 'status.backdrop': true, 'status.values': true,
    'items.armour.show': 'always', 'items.stamina.show': 'always', 'items.air.show': 'always',
  }],
];

export const LOOK_IDS = Object.freeze(LOOKS.map(([id]) => id));
const TOUCHED = [...new Set(LOOKS.flatMap(([, set]) => Object.keys(set)))];

const settingsOf = (pack) => pack.groups.flatMap((g) => g.settings);

/**
 * The changes that give `packages` the look `id`: `[{ resource, key, value }]`,
 * value undefined for the server's own. Settings the owner keeps are not
 * among a player's settings, so they are left out.
 */
export function lookChanges(id, packages) {
  const set = LOOKS.find(([name]) => name === id)?.[1];
  const pack = packages.find((p) => p.name === PACKAGE);
  if (!set || !pack) return [];
  const known = new Map(settingsOf(pack).map((s) => [s.key, s]));
  return TOUCHED.filter((key) => known.has(key)).flatMap((key) => {
    const s = known.get(key);
    const value = Object.hasOwn(set, key) ? set[key] : undefined;
    if (value === undefined ? !s.changed : s.value === value) return [];
    return [{ resource: PACKAGE, key, value }];
  });
}

const PREFIX = 'FSX1.';
const MOST = 20000; // characters of a code
const NAME = /^[A-Za-z0-9_-]{1,64}$/;
const KEY = /^[A-Za-z][A-Za-z0-9_.]{0,63}$/;
const plain = (v) => typeof v === 'boolean' || Number.isFinite(v) || (typeof v === 'string' && v.length <= 200);

/** Everything the player chose, as a code. "" when that is nothing. */
export function shareCode(packages) {
  const out = {};
  for (const p of packages) {
    const chosen = settingsOf(p).filter((s) => s.changed).map((s) => [s.key, s.value]);
    if (chosen.length) out[p.name] = Object.fromEntries(chosen);
  }
  if (Object.keys(out).length === 0) return '';
  const bytes = new TextEncoder().encode(JSON.stringify(out));
  return PREFIX + btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** The choices of a code: `{ package: { key: value } }`, or null for anything else. */
export function readCode(text) {
  const code = String(text ?? '').trim();
  if (!code.startsWith(PREFIX) || code.length > MOST) return null;
  try {
    const raw = atob(code.slice(PREFIX.length).replaceAll('-', '+').replaceAll('_', '/'));
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    const packs = Object.entries(data ?? {}).filter(([name, set]) => NAME.test(name) && set !== null && typeof set === 'object' && !Array.isArray(set));
    if (packs.length === 0) return null;
    return new Map(packs.map(([name, set]) => [name, new Map(Object.entries(set).filter(([key, value]) => KEY.test(key) && plain(value)))]));
  } catch {
    return null; // not a code
  }
}

/**
 * The changes that give `packages` the choices of a code, for the packages
 * it names. `left` counts what this server does not have or keeps for itself.
 */
export function codeChanges(choices, packages) {
  const changes = [];
  let left = 0;
  for (const [name, set] of choices) {
    const pack = packages.find((p) => p.name === name);
    if (!pack) {
      left += set.size;
      continue;
    }
    const known = new Map(settingsOf(pack).map((s) => [s.key, s]));
    for (const [key, value] of set) {
      if (!known.has(key)) left += 1;
      else if (known.get(key).value !== value) changes.push({ resource: name, key, value });
    }
    for (const s of known.values()) if (s.changed && !set.has(s.key)) changes.push({ resource: name, key: s.key, value: undefined });
  }
  return { changes, left };
}
