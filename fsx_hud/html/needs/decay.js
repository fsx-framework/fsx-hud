// SPDX-License-Identifier: Apache-2.0
// Needs between the core's changes, for the HUD page. Pure: no DOM.
//
// The core's `status` field (fsx.toml, [status.<id>]) holds, per
// need, `{ value, max, decayPerHour, asOf, active }` in thousandths of a
// point; `value` is as stored at `asOf`, and decay runs only while
// `active`. The page derives the current value on the core's clock:
//   coreNow = serverNow + (performance.now() - receivedAt)
//   current = clamp(value - decayPerHour * (coreNow - asOf) / 1 h, 0, max)
// `serverNow` arrives with each push, so the PC's own clock never counts.

const HOUR = 3600000;
const SECONDS_BELOW = 1e11; // below: seconds (1e11 s is in 5138; 1e11 ms in 1973)
const MAX_MS = 253402300800000; // 9999-12-31
const MAX_STATUSES = 16;
const KEY = /^[a-z][a-z0-9._-]{0,47}$/;
const RFC3339 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/i;

/**
 * Unix milliseconds from a time the core sent: a number or decimal string
 * of milliseconds (or seconds, below 1e11), or an RFC 3339 string with a
 * zone. Null for anything else, a negative time or one past 9999.
 * @param {unknown} v
 * @returns {number|null}
 */
export function parseTime(v) {
  let n = null;
  let dated = false; // a parsed date is already in milliseconds
  if (typeof v === 'number') n = v;
  else if (typeof v === 'string' && v.length <= 40) {
    if (/^\d+(\.\d+)?$/.test(v)) n = Number(v);
    else if (RFC3339.test(v)) {
      n = Date.parse(v);
      dated = true;
    }
  }
  if (n === null || !Number.isFinite(n) || n < 0) return null;
  const ms = Math.floor(n < SECONDS_BELOW && !dated ? n * 1000 : n);
  return ms <= MAX_MS ? ms : null;
}

const isCount = (v) => Number.isInteger(v) && v >= 0;

/**
 * The status field, checked again: at most 16 well-formed needs by ID,
 * value clamped to max, times as Unix ms. A null-prototype object.
 * @param {unknown} raw
 */
export function normalizeStatuses(raw) {
  const out = Object.create(null);
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const ids = Object.keys(raw).filter((id) => KEY.test(id)).sort().slice(0, 64);
  let n = 0;
  for (const id of ids) {
    const e = raw[id];
    if (n >= MAX_STATUSES || e === null || typeof e !== 'object') continue;
    const asOf = parseTime(e.asOf);
    if (!isCount(e.value) || !isCount(e.max) || e.max === 0 || !isCount(e.decayPerHour) || asOf === null) continue;
    out[id] = Object.freeze({ value: Math.min(e.value, e.max), max: e.max, decayPerHour: e.decayPerHour, asOf, active: e.active === true });
    n += 1;
  }
  return out;
}

/**
 * The core's time now: `serverNow` plus the monotonic time since it
 * arrived (never negative).
 */
export function coreClock(serverNow, receivedAt, now) {
  return serverNow + Math.max(0, now - receivedAt);
}

/** The value of a need at `coreNow`: decayed since asOf while active, clamped. */
export function currentValue(e, coreNow) {
  let v = e.value;
  if (e.active && e.decayPerHour > 0 && Number.isFinite(coreNow)) {
    v -= (e.decayPerHour * Math.max(0, coreNow - e.asOf)) / HOUR;
  }
  return Math.min(e.max, Math.max(0, v));
}

/** The share of its maximum, in thousandths (0..1000), rounded. */
export function permille(e, coreNow) {
  return Math.round((currentValue(e, coreNow) / e.max) * 1000);
}

/**
 * Whether the page needs its 1 Hz tick: some shown need is active, decays
 * and is not yet empty. Otherwise nothing on the HUD can change by itself.
 * @param {Record<string, any>|null} statuses
 * @param {string[]} ids the needs the page shows
 */
export function needsTick(statuses, ids, coreNow) {
  if (!statuses) return false;
  return ids.some((id) => {
    const e = statuses[id];
    return Boolean(e && e.active && e.decayPerHour > 0 && currentValue(e, coreNow) > 0);
  });
}
