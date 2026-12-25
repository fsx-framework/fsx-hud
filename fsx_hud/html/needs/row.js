// SPDX-License-Identifier: Apache-2.0
// The row of status icons, checked before anything shows. Pure: no DOM.

export const DOTS = 24;
export const STYLES = Object.freeze(['ring', 'dots', 'fill', 'square', 'hexagon', 'bar']);
const PLACE = /^[tmb][lcr]( \d{1,3}(\.\d{1,2})?){3}$/;
const SHOW = new Set(['always', 'auto', 'never']);
const KEY = /^[a-z][A-Za-z0-9._-]{0,47}$/;
const COLOUR = /^#[0-9a-f]{6}$/i;
const MAX_ITEMS = 24;
const QUIET = new Set(['voice', 'armour', 'radio', 'parachute']); // empty is no danger

const between = (v, lo, hi, or) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or);

/** The backdrop's colour and opacity (percent) as CSS. */
function backdropOf(colour, opacity) {
  const hex = COLOUR.test(colour ?? '') ? colour : '#0a0b0e';
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r} ${g} ${b} / ${Math.round(between(opacity, 0, 100, 52)) / 100})`;
}

/** The row message: the icons in order, each once, and the layout. */
export function readRow(raw) {
  const seen = new Set();
  const items = [];
  for (const i of Array.isArray(raw?.items) ? raw.items.slice(0, 32) : []) {
    if (items.length >= MAX_ITEMS || !i || !KEY.test(i.id ?? '') || seen.has(i.id)) continue;
    seen.add(i.id);
    items.push(Object.freeze({
      id: i.id,
      label: typeof i.label === 'string' ? i.label.slice(0, 48) : i.id,
      icon: typeof i.icon === 'string' ? i.icon : 'info',
      colour: COLOUR.test(i.colour ?? '') ? i.colour : '#f5f5f6',
      show: SHOW.has(i.show) ? i.show : 'always',
      place: PLACE.test(i.place ?? '') ? i.place : '',
      stretch: between(i.stretch, 0.4, 2.5, 1),
      status: i.status === true,
      at: between(i.at, 1, 100, 50),
      high: i.high === true,
    }));
  }
  return Object.freeze({
    items,
    style: STYLES.includes(raw?.style) ? raw.style : 'ring',
    place: PLACE.test(raw?.place ?? '') ? raw.place : 'bc 50 97.5 1',
    stretch: between(raw?.stretch, 0.4, 2.5, 1),
    direction: raw?.direction === 'column' ? 'column' : 'row',
    gap: between(raw?.gap, 0, 2, 0.625),
    backdrop: raw?.backdrop !== false,
    colour: backdropOf(raw?.colour, raw?.opacity),
    values: raw?.values === true,
    enabled: raw?.enabled !== false,
  });
}

/** The icons of other scripts, as items with a value of their own. */
export function readIcons(raw) {
  const out = [];
  for (const i of Array.isArray(raw?.icons) ? raw.icons.slice(0, 16) : []) {
    if (!KEY.test(i?.id ?? '')) continue;
    out.push(Object.freeze({
      id: i.id,
      label: typeof i.label === 'string' ? i.label.slice(0, 48) : i.id,
      icon: typeof i.icon === 'string' ? i.icon : 'info',
      colour: COLOUR.test(i.colour ?? '') ? i.colour : '#f5f5f6',
      show: i.shown === false ? 'never' : 'always',
      place: '',
      status: false,
      at: 50,
      high: i.high === true,
      foreign: true,
      value: Number.isFinite(i.value) ? between(i.value, 0, 100, 100) : 100,
      text: typeof i.text === 'string' ? i.text.slice(0, 8) : '',
    }));
  }
  return out;
}

/** The vitals message as whole percents; a missing one stays null. */
export function readVitals(raw) {
  const percent = (v) => (Number.isFinite(v) ? Math.round(between(v, 0, 100, 0)) : null);
  return Object.freeze({
    health: percent(raw?.health),
    armour: percent(raw?.armour),
    stamina: percent(raw?.stamina),
    voice: percent(raw?.voice),
    air: percent(raw?.air),
    radio: percent(raw?.radio),
    parachute: percent(raw?.parachute),
    channel: typeof raw?.channel === 'string' ? raw.channel.slice(0, 6) : '',
    onRadio: raw?.onRadio === true,
    diving: raw?.diving === true,
    talking: raw?.talking === true,
  });
}

/**
 * Whether an icon shows at `value` (percent, or null: unknown). While the
 * player is `editing` the layout every known one shows (hidden ones
 * dimmed).
 */
export function isShown(item, value, vitals, editing = false) {
  if (value === null || value === undefined) return false;
  if (item.show === 'always' || (editing && !item.foreign)) return true;
  if (item.show === 'never') return false;
  switch (item.id) {
    case 'voice': return vitals.talking;
    case 'radio': return vitals.onRadio;
    case 'air': return vitals.diving;
    case 'armour': return value > 0;
    case 'stamina': return value < 100;
    default: return item.high ? value >= item.at : value < item.at;
  }
}

/** Whether an icon warns: nearly empty, or nearly full for a bad one. */
export function isCritical(item, value) {
  if (QUIET.has(item.id) || (item.foreign && !item.high && value === 0)) return false;
  return item.high ? value >= 80 : value <= 15;
}

/**
 * The stroke-dasharray that lights `value` percent of an outline. `dots`: a
 * circle of DOTS round dots (pathLength DOTS, zero-length dashes with
 * round caps). The others: one line (pathLength 100). Null: nothing is lit.
 */
export function ringDash(style, value) {
  const v = between(value, 0, 100, 0);
  if (v <= 0) return null;
  if (style !== 'dots') return `${v} 200`;
  const lit = Math.max(1, Math.round((v / 100) * DOTS));
  return lit === DOTS ? '0 1' : `${'0 1 '.repeat(lit - 1)}0 ${DOTS * 2}`;
}
