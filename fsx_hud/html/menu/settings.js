// SPDX-License-Identifier: Apache-2.0
// Pure helpers of the settings menu: the packages checked before anything
// shows, the sections and the search, and how a value reads. No DOM here.

const TYPES = new Set(['boolean', 'number', 'select', 'colour', 'text', 'place']);
const COLOUR = /^#[0-9a-f]{6}$/i;

const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');

function readSetting(raw) {
  if (!raw || typeof raw.key !== 'string' || !TYPES.has(raw.type)) return null;
  const options = (Array.isArray(raw.options) ? raw.options : [])
    .filter((o) => o && typeof o.value === 'string')
    .map((o) => ({ value: o.value, label: str(o.label) || o.value }));
  if (raw.type === 'select' && options.length === 0) return null;
  const num = (v, or) => (Number.isFinite(v) ? v : or);
  return Object.freeze({
    key: raw.key,
    type: raw.type,
    label: str(raw.label) || raw.key,
    help: str(raw.help, 400),
    unit: str(raw.unit, 12),
    options,
    min: num(raw.min, 0),
    max: num(raw.max, raw.type === 'text' ? 200 : 100),
    step: num(raw.step, 1),
    value: raw.value,
    base: raw.base,
    changed: raw.changed === true,
    auto: raw.auto === true,
  });
}

/**
 * The owner's say about the menu itself: its title ("" for the usual one),
 * whether it has looks, codes and Edit Mode, and how that works.
 */
export function readLook(raw) {
  const within = (v, lo, hi, or) => (Number.isFinite(v) && v >= lo && v <= hi ? v : or);
  return Object.freeze({
    title: str(raw?.title, 40).trim(),
    looks: raw?.looks !== false,
    share: raw?.share !== false,
    editor: raw?.editor !== false,
    view: Object.freeze({
      snap: raw?.snap !== false, safe: raw?.safe !== false, zones: raw?.zones === true, pop: raw?.pop !== false,
      overlap: within(raw?.overlap, 5, 90, 25), rows: within(raw?.rows, 18, 108, 54),
    }),
  });
}

/** Where the player left the menu: `{ tab, scroll, search }`. */
export function readLeft(raw) {
  return Object.freeze({
    tab: typeof raw?.tab === 'string' ? raw.tab : null,
    scroll: Number.isFinite(raw?.scroll) && raw.scroll > 0 ? raw.scroll : 0,
    search: str(raw?.search, 100),
  });
}

/** One package: `{ name, label, groups: [{ label, settings }] }`, or null. */
export function readPackage(raw) {
  if (!raw || typeof raw.name !== 'string') return null;
  const groups = (Array.isArray(raw.groups) ? raw.groups : [])
    .map((g) => ({ label: str(g?.label), settings: (Array.isArray(g?.settings) ? g.settings : []).map(readSetting).filter(Boolean) }))
    .filter((g) => g.settings.length > 0);
  return groups.length ? Object.freeze({ name: raw.name, label: str(raw.label) || raw.name, groups }) : null;
}

export function readPackages(raw) {
  return (Array.isArray(raw) ? raw : []).map(readPackage).filter(Boolean);
}

/** The setting that stretches the part of place setting `key`, "" for none: vehicle.place has vehicle.stretch. */
export const stretchKey = (key) => (key.endsWith('.place') ? key.replace(/place$/, 'stretch') : '');

const isLayout = (s) => s.type === 'place' || (s.type === 'number' && s.key.endsWith('.stretch'));

/**
 * The menu's sections: each group of each package, with only the settings
 * that match every word of `query`. Places are left to the layout editor,
 * and so is how far a part is stretched.
 */
export function sections(packages, query = '') {
  const words = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  return packages.flatMap((pack) => pack.groups.map((g, i) => ({
    id: `${pack.name} ${i}`,
    pack,
    label: g.label || pack.label,
    settings: g.settings.filter((s) => {
      if (isLayout(s)) return false;
      const text = `${pack.label} ${g.label} ${s.label} ${s.help}`.toLowerCase();
      return words.every((w) => text.includes(w));
    }),
  }))).filter((s) => s.settings.length > 0);
}

const all = (p) => p.groups.flatMap((g) => g.settings);

/** Every place and stretch the player may set: `{ resource, key, changed }`. */
export function places(packages) {
  return packages.flatMap((p) => all(p).filter(isLayout).map((s) => ({ resource: p.name, key: s.key, changed: s.changed })));
}

export function findSetting(packages, resource, key) {
  const p = packages.find((x) => x.name === resource);
  return (p && all(p).find((s) => s.key === key)) ?? null;
}

/** What the player chose for `s`, or undefined for the server's own value. */
export const chosen = (s) => (s?.changed ? s.value : undefined);

/** The settings that differ between two readings of the packages, with the value to go back to `before`. */
export function differences(before, now) {
  return now.flatMap((p) => all(p).flatMap((s) => {
    const value = chosen(findSetting(before, p.name, s.key));
    return value === chosen(s) ? [] : [{ resource: p.name, key: s.key, value }];
  }));
}

const LINE = 29; // letters that fit next to each other, all choices as wide as the longest
const SPACE = 2; // and what each choice needs around it

/** Whether choices fit on one line, so that they can stand side by side. */
export function sideBySide(options) {
  return options.length <= 3 && options.length * (Math.max(...options.map((o) => o.label.length)) + SPACE) <= LINE;
}

/** Whether a visibility setting hides its part: a boolean, or a select with "never". */
const hides = (s, value) => (s.type === 'boolean' ? value === false : value === 'never');

/**
 * The value that shows or hides the part of visibility setting `s`;
 * undefined is the server's own. `last` is the value it had before it was
 * hidden, when known.
 */
export function visibility(s, visible, last) {
  if (!visible) return s.type === 'boolean' ? false : 'never';
  if (last !== undefined && !hides(s, last)) return last;
  if (!hides(s, s.base)) return undefined;
  return s.type === 'boolean' ? true : s.options.find((o) => o.value !== 'never')?.value;
}

/** How many settings of a package the player changed. */
export function changedCount(p) {
  return all(p).filter((s) => s.changed).length;
}

/** `packages` with `next` in place of the package of the same name. */
export function replacePackage(packages, next) {
  return packages.map((p) => (next && p.name === next.name ? next : p));
}

/** A typed colour as #rrggbb, or null. `f00` and `#F00` work too. */
export function readColour(text) {
  let v = String(text ?? '').trim().replace(/^#?/, '#');
  if (/^#[0-9a-f]{3}$/i.test(v)) v = `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  return COLOUR.test(v) ? v.toLowerCase() : null;
}

/** A number with its unit, without float noise. */
export function numberText(value, unit) {
  const n = Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : '';
  return unit ? `${n} ${unit}` : n;
}
