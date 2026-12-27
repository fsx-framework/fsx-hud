// SPDX-License-Identifier: Apache-2.0
// Pure helpers of the HUD page: money text, and the info, status, place,
// map, vehicle and settings messages checked before anything shows. No DOM
// here, so node:test runs them.

const SIGNED = /^-?(0|[1-9][0-9]{0,17})$/;
export const PILLS = Object.freeze(['logo', 'server', 'id', 'online', 'clock', 'date', 'job', 'group', 'cash', 'bank', 'other']);
export const MONEY = Object.freeze(['cash', 'bank', 'other']);
export const ELEMENTS = Object.freeze(['info', ...PILLS, 'vehicle', 'weapon', 'location', 'street', 'compass', 'waypoint', 'postal']);
export const ARRANGE = Object.freeze({
  lines: [['logo'], ['server'], ['id', 'online', 'clock', 'date'], ['job'], ['group'], ['cash', 'bank', 'other']],
  row: [PILLS],
  column: PILLS.map((id) => [id]),
});
export const STYLES = Object.freeze(['gauge', 'sport', 'blocks', 'digital', 'capsule', 'ring']);
const POINTS = new Set(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']);

function plain(v, max = 48) {
  return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) || null : null;
}

/** Signed minor units as "$1,234.56", or "$1,234" without `cents`, with the currency's digits and symbol; "?" when malformed. */
export function formatMoney(minor, currency = {}, cents = true) {
  const raw = String(minor ?? '');
  if (!SIGNED.test(raw)) return '?';
  const digits = Number.isInteger(currency?.digits) && currency.digits >= 0 && currency.digits <= 4 ? currency.digits : 2;
  const symbol = typeof currency?.symbol === 'string' ? currency.symbol.slice(0, 4) : '';
  const negative = raw.startsWith('-');
  const body = raw.replace('-', '').padStart(digits + 1, '0');
  const whole = body.slice(0, body.length - digits).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}${symbol}${digits && cents ? `${whole}.${body.slice(body.length - digits)}` : whole}`;
}

/** What came or went between two balances, as "+$50" or "-$50", or "". */
export function moneyChange(before, after, currency, cents) {
  if (!SIGNED.test(before ?? '') || !SIGNED.test(after ?? '')) return '';
  const change = BigInt(after) - BigInt(before);
  if (change === 0n) return '';
  return `${change > 0n ? '+' : ''}${formatMoney(change.toString(), currency, cents)}`;
}

/** The status message: `{ money: { cash, bank, other }, job, group, currency }`. */
export function readStatus(raw) {
  const money = {};
  for (const m of Array.isArray(raw?.money) ? raw.money : []) {
    if (MONEY.includes(m?.kind) && SIGNED.test(String(m.balance ?? ''))) money[m.kind] = String(m.balance);
  }
  const job = raw?.job && plain(raw.job.label)
    ? Object.freeze({ label: plain(raw.job.label), grade: plain(raw.job.grade), duty: raw.job.duty === true })
    : null;
  return Object.freeze({ money, job, group: plain(raw?.group), currency: raw?.currency ?? {} });
}

/** What the job field shows: `{ label, grade, duty }`. Without a job it says
 * so, and duty is null: there is nothing to be on duty for. */
export function jobLine(status, text) {
  if (status?.job) return status.job;
  return { label: status ? text.unemployed : null, grade: null, duty: null };
}

const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const COLOUR = /^#[0-9a-f]{6}$/i;
const colour = (v, or) => (COLOUR.test(v ?? '') ? v : or);

const KINDS = new Set(['car', 'bike', 'bicycle', 'boat', 'heli', 'plane', 'train']);
const UNITS = new Set(['kmh', 'mph', 'knots']);

/** The vehicle message, or `{ inside: false }`. */
export function readVehicle(raw) {
  if (!raw || raw.inside !== true) return Object.freeze({ inside: false });
  return Object.freeze({
    inside: true,
    kind: KINDS.has(raw.kind) ? raw.kind : 'car',
    unit: UNITS.has(raw.unit) ? raw.unit : 'kmh',
    speed: Number.isInteger(raw.speed) ? Math.max(0, Math.min(999, raw.speed)) : 0,
    dial: int(raw.dial, 0, 100) ?? 0,
    rpm: int(raw.rpm, 0, 100) ?? 0,
    gear: /^([NR]|\d{1,2})$/.test(raw.gear ?? '') ? raw.gear : '',
    fuel: int(raw.fuel, 0, 100),
    engine: int(raw.engine, 0, 100) ?? 100,
    running: raw.running !== false,
    low: raw.low === true,
    high: raw.high === true,
    signals: int(raw.signals, 0, 3) ?? 0,
    cruise: typeof raw.cruise === 'boolean' ? raw.cruise : null,
    distance: int(raw.distance, 0, 999999),
    locked: raw.locked === true,
    seatbelt: typeof raw.seatbelt === 'boolean' ? raw.seatbelt : null,
    harness: raw.harness === true,
    nitro: int(raw.nitro, 0, 100),
    electric: raw.electric === true,
    altitude: int(raw.altitude, -1000, 99999),
    bearing: int(raw.bearing, 0, 359),
    wheels: typeof raw.wheels === 'boolean' ? raw.wheels : null,
  });
}

/** Where the player is, or `{ on: false }`. */
export function readPlace(raw) {
  if (!raw || raw.on !== true) return Object.freeze({ on: false });
  return Object.freeze({
    on: true,
    bearing: int(raw.bearing, 0, 359),
    point: POINTS.has(raw.point) ? raw.point : null,
    street: plain(raw.street, 64),
    cross: plain(raw.cross, 64),
    zone: plain(raw.zone, 64),
    way: raw.way && /^[\d.]{1,8}$/.test(raw.way.value ?? '') ? Object.freeze({ value: raw.way.value, unit: plain(raw.way.unit, 4) ?? '' }) : null,
    postal: plain(raw.postal, 12),
  });
}

const ADDRESS = /^(https|nui):\/\/[^\s"'<>\\]{1,190}$/;

/** The server's name and logo, the player's ID, players online and the clock's kind. */
export function readInfo(raw) {
  return Object.freeze({
    name: plain(raw?.name, 40),
    logo: ADDRESS.test(raw?.logo ?? '') ? raw.logo : null,
    id: int(raw?.id, 1, 65535),
    online: int(raw?.online, 0, 4096),
    clock: raw?.clock === 'real' ? 'real' : 'game',
  });
}

const HIGH = 0.93; // above this there is no room for the street over the map

/**
 * The minimap: whether it shows, whether the player hid it (`off`), and
 * its rectangle as CSS lengths (null when the map is not ours, or with
 * values that make no sense).
 */
export function readMap(raw) {
  const shown = raw?.shown === true;
  const sides = ['left', 'bottom', 'width', 'height'].map((k) => raw?.[k]);
  const sane = sides.every((v) => Number.isFinite(v) && v >= 0 && v <= 1) && sides[2] > 0.02 && sides[3] > 0.02;
  if (raw?.on !== true || !sane) return Object.freeze({ shown, off: false, round: false, rect: null });
  const [left, bottom, width, height] = sides;
  const css = (v, unit) => `${Math.round(v * 100000) / 1000}${unit}`;
  return Object.freeze({
    shown,
    off: raw.off === true,
    round: raw.shape === 'circle',
    rect: Object.freeze({ left: css(left, 'vw'), bottom: css(bottom, 'vh'), width: css(width, 'vw'), height: css(height, 'vh') }),
    top: css(bottom + height, 'vh'),
    floor: css(bottom, 'vh'),
    high: bottom + height > HIGH,
  });
}

const PICTURE = /^[a-z0-9_]{1,40}$/;

/** The address of a weapon's picture: one of ours by name, or a full address. */
export function pictureOf(icon) {
  if (PICTURE.test(icon ?? '')) return `./weapons/${icon}.png`;
  return ADDRESS.test(icon ?? '') ? icon : null;
}

/** The weapon in hand, or `{ held: false }`. */
export function readWeapon(raw) {
  if (!raw || raw.held !== true || !plain(raw.name)) return Object.freeze({ held: false });
  const clip = int(raw.clip, 0, 99999);
  const rest = int(raw.rest, 0, 99999);
  return Object.freeze({
    held: true,
    name: plain(raw.name),
    picture: pictureOf(raw.icon),
    condition: int(raw.condition, 0, 100),
    // the rounds left, then the ones in the magazine
    rounds: rest === null ? '' : clip === null ? String(rest) : `${rest}/${clip}`,
    empty: rest === 0 && (clip ?? 0) === 0,
  });
}

/** The dial's colour; null follows the server's accent. */
export function readDial(raw) {
  return Object.freeze({ colour: colour(raw?.colour, null) });
}

/** The panels' look as CSS properties; null leaves one to the stylesheet. */
export function lookProperties(raw) {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(colour(raw?.colour, '#0c0d0f').slice(i, i + 2), 16));
  const corners = int(raw?.corners, 0, 24) ?? 12;
  return {
    '--panel': `rgb(${r} ${g} ${b} / ${(int(raw?.opacity, 0, 100) ?? 88) / 100})`,
    '--corner': `${corners / 16}rem`,
    '--corner-in': `${Math.max(0, corners - 2) / 16}rem`,
    color: colour(raw?.text, null),
  };
}

/** The dash that fills `percent` of a dial with a 90 degree gap below (pathLength 360). */
export function arcDash(percent) {
  const v = Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : 0;
  return `${Math.round(v * 2.7 * 10) / 10} 720`;
}

/** The needle's CSS turn at `percent` of the dial, from the lower left. */
export function needleTurn(percent) {
  const v = Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : 0;
  return `rotate(${Math.round((135 + v * 2.7) * 10) / 10}deg)`;
}

/** How many of `count` blocks are lit at `percent`; any reading above 0 lights one. */
export function litBlocks(percent, count) {
  if (!Number.isFinite(percent) || percent <= 0) return 0;
  return Math.min(count, Math.max(1, Math.round((percent / 100) * count)));
}

/** The point at `degrees` (clockwise from the right) and `radius` on a 200-unit dial. */
export function point(degrees, radius) {
  const a = (degrees * Math.PI) / 180;
  return [100 + radius * Math.cos(a), 100 + radius * Math.sin(a)].map((v) => Math.round(v * 100) / 100);
}

/** "19:05", or "7:05 PM" with `twelve`, or null. */
export function clockText(hours, minutes, twelve = false) {
  if (int(hours, 0, 23) === null || int(minutes, 0, 59) === null) return null;
  const mm = String(minutes).padStart(2, '0');
  return twelve ? `${hours % 12 || 12}:${mm} ${hours < 12 ? 'AM' : 'PM'}` : `${String(hours).padStart(2, '0')}:${mm}`;
}

/** "24/12/2026", "12/24/2026" or "2026-12-24" as `order` says, or null. */
export function dateText(day, month, year, order = 'dmy') {
  if (int(day, 1, 31) === null || int(month, 1, 12) === null || int(year, 1, 9999) === null) return null;
  const [d, m] = [day, month].map((v) => String(v).padStart(2, '0'));
  if (order === 'ymd') return `${year}-${m}-${d}`;
  return order === 'mdy' ? `${m}/${d}/${year}` : `${d}/${m}/${year}`;
}

export const TAPE = Object.freeze({ step: 15, degree: 0.2, width: 20 }); // degrees a mark, rem a degree, rem

/** The marks of the compass tape: twice around, so that north has both sides. */
export function tapeMarks() {
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  const out = [];
  for (let at = -180; at <= 540; at += TAPE.step) {
    const degrees = ((at % 360) + 360) % 360;
    out.push({ at: (at + 180) * TAPE.degree, text: names[degrees] ?? String(degrees), major: degrees in names });
  }
  return out;
}

/** How far the tape is moved for `bearing`, in rem. */
export function tapeShift(bearing) {
  return Math.round((TAPE.width / 2 - (bearing + 180) * TAPE.degree) * 1000) / 1000;
}

/** The settings message: every element on or off, the unit and the speedometer's style. */
export function readSettings(raw) {
  const out = {};
  for (const k of ELEMENTS) out[k] = raw?.[k] !== false;
  out.unit = raw?.unit === 'mph' ? 'mph' : 'kmh';
  out.dial = STYLES.includes(raw?.dial) ? raw.dial : 'gauge';
  for (const k of ['panel', 'lamps', 'weaponPanel', 'weaponPicture', 'tint', 'weaponCondition', 'moneyChange', 'crossing', 'icons', 'distance']) out[k] = raw?.[k] !== false;
  out.cents = raw?.cents === true;
  out.arrange = Object.hasOwn(ARRANGE, raw?.arrange ?? '') ? raw.arrange : 'lines';
  out.twelve = raw?.hours === '12';
  out.dateOrder = ['dmy', 'mdy', 'ymd'].includes(raw?.dateOrder) ? raw.dateOrder : 'dmy';
  out.infoWhen = raw?.infoWhen === 'key' ? 'key' : 'always';
  out.moneyWhen = raw?.moneyWhen === 'change' ? 'change' : 'always';
  out.placeDark = int(raw?.placeDark, 0, 100) ?? 0;
  out.compassStyle = ['degrees', 'tape'].includes(raw?.compassStyle) ? raw.compassStyle : 'letter';
  out.altitude = raw?.altitude === 'ft' ? 'ft' : 'm';
  out.lowFuel = int(raw?.lowFuel, 0, 100) ?? 15;
  out.badEngine = int(raw?.badEngine, 0, 100) ?? 40;
  return Object.freeze(out);
}

/** The road: "Street / Crossing", only the parts known. */
export function roadText(v, crossing = true) {
  return [v.street, crossing ? v.cross : null].filter(Boolean).join(' / ');
}

/** The speed's three digits, leading zeros dimmed by the page: ["0", "4", "2"] → { dim: "0", lit: "42" }. */
export function speedDigits(speed) {
  const text = String(Math.max(0, Math.min(999, Number.isInteger(speed) ? speed : 0))).padStart(3, '0');
  const lit = text.replace(/^0+(?=\d)/, '');
  return { dim: text.slice(0, text.length - lit.length), lit };
}

/** "024389", or "" without a reading. */
export function distanceText(distance) {
  return distance === null || distance === undefined ? '' : String(distance).padStart(6, '0');
}

/** Black or white, whichever reads better on the colour `#rrggbb`. */
export function inkOn(colour) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(colour.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.35 ? '#0a0b0e' : '#ffffff';
}
