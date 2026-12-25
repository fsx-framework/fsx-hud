// SPDX-License-Identifier: Apache-2.0
// The layout editor's arithmetic, on rectangles { x, y, w, h } in pixels.
// Pure: no DOM.

import { SCALE } from 'fsx-lib/lib/place.js';

export const SNAP = 8; // pixels
export const JOIN = 8; // parts this close, or closer, move as one
export const GAP = 4; // between combined parts
const APART = 12; // between parts that lie next to each other but are not combined
export const STRETCH = Object.freeze({ min: 0.4, max: 2.5 }); // the limits settings.json has too
export const MARGIN = Object.freeze({ x: 0.015, y: 0.025 }); // the HUD's usual distance from the edges

const hundredths = (v) => Math.round(v * 100) / 100;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** `rect` kept on the screen; one larger than the screen starts at 0. */
export function keepIn(rect, view) {
  return { ...rect, x: clamp(rect.x, 0, Math.max(0, view.w - rect.w)), y: clamp(rect.y, 0, Math.max(0, view.h - rect.h)) };
}

/** The nearest line one of the element's three edges is close to. */
function nearest(at, size, lines) {
  let best = null;
  for (const line of lines) {
    for (const part of [0, size / 2, size]) {
      const off = line - (at + part);
      if (Math.abs(off) <= SNAP && (best === null || Math.abs(off) < Math.abs(best.off))) best = { off, line };
    }
  }
  return best;
}

/** The distance that brings the nearer edge of `at`..`at + size` to a grid line; one line runs through the middle. */
function toGrid(at, size, grid, middle) {
  const off = (v) => Math.round((v - middle) / grid) * grid + middle - v;
  const [start, end] = [off(at), off(at + size)];
  return Math.abs(start) <= Math.abs(end) ? start : end;
}

/**
 * `rect` moved by (dx, dy), pulled to the middle of the screen, its usual
 * margins and the edges of the `others`, else to the `grid` (pixels, 0 for
 * none): `{ rect, guideX, guideY }` with the line it holds to, or null.
 */
export function moveRect(rect, dx, dy, view, others = [], grid = 0) {
  const moved = keepIn({ ...rect, x: rect.x + dx, y: rect.y + dy }, view);
  const across = [view.w / 2, view.w * MARGIN.x, view.w * (1 - MARGIN.x), ...others.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w])];
  const down = [view.h / 2, view.h * MARGIN.y, view.h * (1 - MARGIN.y), ...others.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h])];
  const x = nearest(moved.x, moved.w, across);
  const y = nearest(moved.y, moved.h, down);
  const [gx, gy] = grid > 0 ? [toGrid(moved.x, moved.w, grid, view.w / 2), toGrid(moved.y, moved.h, grid, view.h / 2)] : [0, 0];
  return {
    rect: keepIn({ ...moved, x: moved.x + (x?.off ?? gx), y: moved.y + (y?.off ?? gy) }, view),
    guideX: x?.line ?? null, guideY: y?.line ?? null,
  };
}

/** How far apart two rectangles are on each axis; negative where they overlap. */
function gaps(a, b) {
  return { x: Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w), y: Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h) };
}

export function overlaps(a, b) {
  const g = gaps(a, b);
  return g.x < 0 && g.y < 0;
}

/** Side by side or on top of each other, close enough to be one stack. */
export function touches(a, b) {
  const g = gaps(a, b);
  return g.x <= JOIN && g.y <= JOIN && Math.min(g.x, g.y) < 0;
}

/** The IDs of the parts that move with `id`: every one it touches, and those they touch. */
export function stackOf(id, rects) {
  const found = new Set([id]);
  const queue = [id];
  while (queue.length > 0) {
    const at = rects.get(queue.pop());
    if (!at) continue;
    for (const [other, rect] of rects) {
      if (found.has(other) || !touches(at, rect)) continue;
      found.add(other);
      queue.push(other);
    }
  }
  return found;
}

/** The smallest rectangle around `rects`. */
export function around(rects) {
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  return { x, y, w: Math.max(...rects.map((r) => r.x + r.w)) - x, h: Math.max(...rects.map((r) => r.y + r.h)) - y };
}

/** How much of the smaller of two rectangles lies over the other, 0..1. */
export function cover(a, b) {
  const g = gaps(a, b);
  return g.x >= 0 || g.y >= 0 ? 0 : (g.x * g.y) / Math.min(a.w * a.h, b.w * b.h);
}

export const shiftBy = (rect, { dx, dy }) => ({ ...rect, x: rect.x + dx, y: rect.y + dy });

const inside = (r, view) => r.x >= 0 && r.y >= 0 && r.x + r.w <= view.w && r.y + r.h <= view.h;

/** The start, the middle or the end of a side, whichever is nearest. */
function lineUp(at, size, start, length) {
  return [start, start + (length - size) / 2, start + length - size]
    .reduce((best, v) => (Math.abs(v - at) < Math.abs(best - at) ? v : best));
}

const long = ({ dx, dy }) => Math.hypot(dx, dy);

/**
 * How the `moved` rectangles, which move as one, stack onto the `group`:
 * the shortest move that puts one of them beside one of the group, lined
 * up with it, on the screen and over none of `all`. `{ dx, dy }`, or null
 * when there is no room.
 */
export function dock(moved, group, view, all = group) {
  const moves = moved.flatMap((m) => group.flatMap((o) => {
    const [x, y] = [lineUp(m.x, m.w, o.x, o.w), lineUp(m.y, m.h, o.y, o.h)];
    return [
      { x: o.x - GAP - m.w, y }, { x: o.x + o.w + GAP, y },
      { x, y: o.y - GAP - m.h }, { x, y: o.y + o.h + GAP },
    ].map((to) => ({ dx: to.x - m.x, dy: to.y - m.y }));
  }));
  return moves.sort((a, b) => long(a) - long(b)).find((by) => moved.every((m) => {
    const r = shiftBy(m, by);
    return inside(r, view) && !all.some((o) => overlaps(r, o));
  })) ?? null;
}

/**
 * The shortest move that takes `moved` clear of the `others` it touches,
 * so that parts which only lie near each other stay on their own. Null
 * when they are clear already or there is no room.
 */
export function apart(moved, others, view) {
  const hits = moved.flatMap((m) => others.filter((o) => touches(m, o)).map((o) => [m, o]));
  const moves = hits.flatMap(([m, o]) => [
    { dx: o.x - APART - m.w - m.x, dy: 0 }, { dx: o.x + o.w + APART - m.x, dy: 0 },
    { dx: 0, dy: o.y - APART - m.h - m.y }, { dx: 0, dy: o.y + o.h + APART - m.y },
  ]);
  return moves.sort((a, b) => long(a) - long(b)).find((by) => moved.every((m) => {
    const r = shiftBy(m, by);
    return inside(r, view) && !others.some((o) => touches(r, o));
  })) ?? null;
}

/** The side of `a` its neighbour `b` is on: 'l', 'r', 't' or 'b'. */
function sideOf(a, b) {
  const g = gaps(a, b);
  if (g.x > g.y) return b.x < a.x ? 'l' : 'r';
  return b.y < a.y ? 't' : 'b';
}

/**
 * The edges a combined part hangs from: the ones its neighbours are at, so
 * it grows away from them when its content does. `{ h, v }`, each only
 * when a neighbour decides it.
 */
export function anchorOf(rect, others) {
  const at = new Set(others.filter((o) => touches(rect, o)).map((o) => sideOf(rect, o)));
  const pick = (a, b, middle) => (at.has(a) ? (at.has(b) ? middle : a) : at.has(b) ? b : undefined);
  return { h: pick('l', 'r', 'c'), v: pick('t', 'b', 'm') };
}

/**
 * Combined parts resized as one by `factor`, around the point (fx, fy) of
 * their box, 0..1: `{ rects, scales }`. Each keeps its shape, and the space
 * between them stays as it is.
 */
export function grow(rects, scales, factor, fx = 0.5, fy = 0.5) {
  const least = Math.max(...scales.map((s) => SCALE.min / s));
  const most = Math.min(...scales.map((s) => SCALE.max / s));
  const f = clamp(factor, Math.min(1, least), Math.max(1, most));
  const next = scales.map((s) => hundredths(clamp(s * f, SCALE.min, SCALE.max)));
  const sizes = rects.map((r, i) => ({ w: (r.w * next[i]) / scales[i], h: (r.h * next[i]) / scales[i] }));
  return { rects: spread(rects, sizes, { x: f, y: f }, fx, fy), scales: next };
}

/**
 * `rects` with their new `sizes`, moved apart by the factors `f` ({ x, y })
 * around the point (fx, fy) of their box. Those that touch stay as far
 * apart as they were.
 */
function spread(rects, sizes, f, fx, fy) {
  const box = around(rects);
  const [px, py] = [box.x + box.w * fx, box.y + box.h * fy];
  const off = (r) => Math.hypot(r.x + r.w * fx - px, r.y + r.h * fy - py);
  const free = (i) => ({ x: px + (rects[i].x - px) * f.x, y: py + (rects[i].y - py) * f.y, ...sizes[i] });
  const out = new Array(rects.length);
  // from the part at the fixed point outwards, each beside the one it touches
  const order = rects.map((_, i) => i).sort((a, b) => off(rects[a]) - off(rects[b]));
  for (const first of order) {
    if (out[first]) continue;
    out[first] = free(first);
    const queue = [first];
    while (queue.length > 0) {
      const i = queue.shift();
      for (const j of order) {
        if (out[j] || !touches(rects[i], rects[j])) continue;
        const g = gaps(rects[i], rects[j]);
        const { w, h } = sizes[j];
        const at = { x: out[i].x + (rects[j].x - rects[i].x) * f.x, y: out[i].y + (rects[j].y - rects[i].y) * f.y, w, h };
        const side = sideOf(rects[i], rects[j]);
        if (side === 'l') at.x = out[i].x - g.x - w;
        if (side === 'r') at.x = out[i].x + out[i].w + g.x;
        if (side === 't') at.y = out[i].y - g.y - h;
        if (side === 'b') at.y = out[i].y + out[i].h + g.y;
        out[j] = at;
        queue.push(j);
      }
    }
  }
  return out;
}

/** `grow` by a `corner` of their box ('tr', 'bl' or 'br') pulled by (dx, dy). */
export function growBy(rects, scales, corner, dx, dy) {
  const box = around(rects);
  const wider = (corner[1] === 'l' ? -dx : dx) / box.w;
  const higher = (corner[0] === 't' ? -dy : dy) / box.h;
  const pull = Math.abs(wider) > Math.abs(higher) ? wider : higher;
  return grow(rects, scales, 1 + pull, corner[1] === 'l' ? 1 : 0, corner[0] === 't' ? 1 : 0);
}

/**
 * Combined parts stretched as one by the `side` of their box ('l', 'r', 't'
 * or 'b') pulled by `by` pixels; the other side stays. `sizes` holds each
 * part's { scale, stretch }: the scale is its height, and the stretch its
 * width compared with that. `{ rects, scales, stretches }`.
 */
export function stretchBy(rects, sizes, side, by) {
  const box = around(rects);
  const across = side === 'l' || side === 'r';
  const start = side === 'l' || side === 't';
  const limits = sizes.map(({ scale, stretch }) => (across
    ? [STRETCH.min / stretch, STRETCH.max / stretch]
    : [Math.max(SCALE.min / scale, stretch / STRETCH.max), Math.min(SCALE.max / scale, stretch / STRETCH.min)]));
  const [least, most] = [Math.max(...limits.map((l) => l[0])), Math.min(...limits.map((l) => l[1]))];
  const f = clamp(1 + (start ? -by : by) / (across ? box.w : box.h), Math.min(1, least), Math.max(1, most));
  const scales = sizes.map(({ scale }) => (across ? scale : hundredths(scale * f)));
  const stretches = sizes.map(({ scale, stretch }, i) => clamp(Math.round((across ? stretch * f : (stretch * scale) / scales[i]) * 1000) / 1000, STRETCH.min, STRETCH.max));
  const next = rects.map((r, i) => ({ w: (r.w * scales[i] * stretches[i]) / (sizes[i].scale * sizes[i].stretch), h: (r.h * scales[i]) / sizes[i].scale }));
  const fixed = start ? 1 : 0;
  return { rects: spread(rects, next, { x: across ? f : 1, y: across ? 1 : f }, across ? fixed : 0, across ? 0 : fixed), scales, stretches };
}

/**
 * What is left of a combined shape when `gone` left it: the parts it held
 * together move up to each other. `rects` maps IDs to rectangles; the
 * answer holds only those that move.
 */
export function heal(rects, gone) {
  const groups = [];
  for (const id of rects.keys()) {
    if (!groups.some((g) => g.has(id))) groups.push(stackOf(id, rects));
  }
  const moves = new Map();
  if (groups.length < 2) return moves;
  groups.sort((a, b) => b.size - a.size);
  const stay = [...groups[0]].map((id) => rects.get(id));
  for (const group of groups.slice(1)) {
    const box = around([...group].map((id) => rects.get(id)));
    const [dx, dy] = { l: [1, 0], r: [-1, 0], t: [0, 1], b: [0, -1] }[sideOf(gone, box)];
    const by = { dx: dx * (gone.w + GAP), dy: dy * (gone.h + GAP) };
    const next = [...group].map((id) => [id, shiftBy(rects.get(id), by)]);
    if (next.some(([, r]) => stay.some((o) => overlaps(r, o))) || !next.some(([, r]) => stay.some((o) => touches(r, o)))) continue;
    for (const [id, r] of next) {
      moves.set(id, r);
      stay.push(r);
    }
  }
  return moves;
}

const text = (v) => (typeof v === 'string' ? v : '');

/** A package's reported elements, checked. */
export function readElements(raw) {
  return (Array.isArray(raw) ? raw : [])
    .filter((e) => e && typeof e.key === 'string' && [e.x, e.y, e.w, e.h].every(Number.isFinite) && e.w > 0 && e.h > 0)
    .map((e) => ({ key: e.key, rect: { x: e.x, y: e.y, w: e.w, h: e.h },
      scale: Number.isFinite(e.scale) && e.scale > 0 ? e.scale : 1, live: e.live !== false, group: e.group === true,
      show: text(e.show), hidden: e.hidden === true, home: text(e.home) }));
}
