// SPDX-License-Identifier: Apache-2.0
// The layout editor: a frame over each HUD part, to drag, resize, hide and
// combine. The parts live in other packages' pages, which say where they
// are ('rects' messages); each change goes back as that part's `place`,
// `stretch` or visibility setting. Corners resize, sides stretch.
//
// Combining needs no setting of its own. Parts that touch are one shape
// (liquid.js): dragging any of them moves them all, and the corners resize
// them all. A part dropped over another combines with it and stacks beside
// it, lined up; parts that only come near each other stay on their own.
// One pressed and held for a moment pops out of its shape into the hand. A
// part dropped over the row it comes from (an icon, a button, a money
// panel) goes back into the row, which makes room for it.
//
// A part the player hid is gone in the game only. Here it stays, dark and
// with a crossed-out eye, so it can be moved or shown again; it is in no
// shape, and nothing makes room for it.

import { h } from 'fsx-lib/components/base.js';
import { glyphElement } from 'fsx-lib/components/icon.js';
import { parsePlace, placeFrom, placeText } from 'fsx-lib/lib/place.js';
import { anchorOf, apart, around, cover, dock, grow, growBy, heal, keepIn, moveRect, overlaps, readElements, shiftBy, stackOf, stretchBy, touches } from './edit.js';
import { chosen, stretchKey, visibility } from './settings.js';
import { createLiquid } from './liquid.js';
import { POP, popFrames } from 'fsx-lib/lib/pop.js';

const SEND_MS = 50; // while dragging
const SETTLE_MS = 400; // after a drop, before the page's own answer counts again
const PRESS_MS = 320; // a part held this long comes out of its shape
const STILL = 5; // pixels the pointer may move meanwhile
const OUT = 40; // pixels past the shape's edge, where the keyboard puts a part it takes out
const CORNERS = ['tr', 'bl', 'br'];
const SIDES = ['l', 'r', 't', 'b'];
const KEY_STEP = 0.05; // how much of its size a key press adds
const STRETCHES = { ArrowLeft: ['r', -1], ArrowRight: ['r', 1], ArrowUp: ['t', -1], ArrowDown: ['t', 1] };
const STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/**
 * `find(resource, key)` gives the setting or null when the player may not
 * set it; `choose(resource, key, value)` stores one, and without a value
 * gives the server's back; `changed(changes, merge)` hears each step for
 * undo; `popped(parts, out)` has the packages' pages play the pop too; `view`
 * holds the switches ({ snap, overlap, rows, pop }); `words()` the texts.
 */
export function createEditor({ boxes, liquid: canvas, guideX, guideY, find, choose, changed, popped, view, words }) {
  const items = new Map(); // "resource key" -> item
  const frames = new Map(); // the first part's ID -> the edge and corners of a shape
  const lastShown = new Map(); // the value a visibility setting had before it hid its part
  const liquid = createLiquid(canvas);
  let dragging = null; // { items, target }: what is in the hand, and what it combines with when let go
  let finish = null; // ends the press or the drag that is going on
  const screen = () => ({ w: window.innerWidth, h: window.innerHeight });
  const grid = () => Math.max(8, Math.round(window.innerHeight / view.rows));

  // ---------------------------------------------------------- who belongs to whom

  const homeOf = (item) => (item.home ? items.get(`${item.resource} ${item.home}`) : undefined);
  const valueOf = (item) => item.sent ?? find(item.resource, item.key)?.value;
  /** Whether the part sits in its row, without a place of its own. */
  const inRow = (item) => Boolean(homeOf(item)) && valueOf(item) === '';
  /** The setting that stretches the part, null when it has none or the owner keeps it. */
  const stretchSetting = (item) => find(item.resource, stretchKey(item.key));
  /** How far it is stretched: in a row as the row is, and not at all where it belongs without a place. */
  function stretchNow(item) {
    if (valueOf(item) !== '') return item.stretchSent ?? stretchSetting(item)?.value ?? 1;
    const home = homeOf(item);
    return home?.group ? stretchNow(home) : 1;
  }
  /** What to store for that, undefined for the server's own. */
  const stretchChoice = (item) => (item.stretch === stretchSetting(item)?.base ? undefined : item.stretch);
  const rowOf = (home) => [...items.values()].filter((i) => homeOf(i) === home && inRow(i));
  /** The parts with a place of their own that show in the game. */
  const units = () => [...items.values()].filter((i) => !i.hidden && !inRow(i));

  /** A part with those in its row, which may lie outside it (the street line above the map). */
  const extent = (item) => around([item.rect, ...rowOf(item).map((c) => c.rect)]);
  const extents = () => new Map(units().map((i) => [i.id, extent(i)]));

  /** The parts of the shape `item` is in, itself (or its row) first. */
  function shapeOf(item, rects = extents()) {
    const unit = inRow(item) ? homeOf(item) : item;
    if (unit.hidden) return [unit];
    // what is in the hand is not combined with what it passes over
    const held = dragging?.items.includes(unit) === true;
    const same = new Map([...rects].filter(([id]) => (dragging?.items.includes(items.get(id)) === true) === held));
    return [unit, ...[...stackOf(unit.id, same)].filter((id) => id !== unit.id).map((id) => items.get(id))];
  }

  /** Every shape of more than one part, as lists of units. */
  function shapes() {
    const rects = extents();
    const seen = new Set();
    const out = [];
    for (const unit of units()) {
      if (seen.has(unit.id)) continue;
      const list = shapeOf(unit, rects);
      for (const i of list) seen.add(i.id);
      if (list.length > 1 || rowOf(unit).length > 0) out.push(list);
    }
    return out;
  }

  /** Where the part is now, as its setting takes it. */
  function placeOf(item) {
    const beside = item.hidden || item.drag || inRow(item) ? [] : units().filter((i) => i !== item && !i.drag).map(extent);
    return placeText(placeFrom(item.rect, item.scale, screen(), anchorOf(item.rect, beside)));
  }

  // ---------------------------------------------------------- drawing

  const put = (el, { x, y, w, h: height }) => Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${height}px` });

  function draw(item) {
    const { y, w, h: height } = item.rect;
    put(item.el, item.rect);
    // small parts lie above the ones they are part of
    item.el.style.zIndex = String(Math.max(2, Math.round(1000 - Math.sqrt(w * height))));
    item.el.classList.toggle('low', y < 32);
    item.el.classList.toggle('group', item.group === true);
    item.el.classList.toggle('small', w < 72 || height < 40);
    item.el.classList.toggle('away', item.hidden === true);
    item.el.classList.toggle('fixed', !stretchSetting(item));
  }

  /** The corners that resize what `list()` gives, and the sides that stretch it. */
  function handles(list) {
    const make = (type, at, resize) => {
      const el = h('i', { class: `${type} ${at}` });
      el.addEventListener('pointerdown', (e) => pull(list(), e, resize));
      return el;
    };
    return [
      ...SIDES.map((side) => make('side', side, (from, dx, dy) => stretchBy(from.rects, from.sizes, side, side === 'l' || side === 'r' ? dx : dy))),
      ...CORNERS.map((c) => make('corner', c, (from, dx, dy) => growBy(from.rects, from.sizes.map((s) => s.scale), c, dx, dy))),
    ];
  }

  /** The edge and corners of the shape that `list` is. */
  function frameOf(list) {
    const id = list.map((i) => i.id).sort()[0];
    const known = frames.get(id);
    if (known) {
      known.list = list;
      return id;
    }
    const frame = { list };
    frame.el = h('div', { class: 'shape' }, handles(() => frame.list));
    frame.el.addEventListener('pointerdown', (e) => drag(frame.list, e));
    boxes.append(frame.el);
    frames.set(id, frame);
    return id;
  }

  /** The liquid shapes, their corners, and what each part's marks say. */
  function marks() {
    const all = shapes();
    const joined = new Set(all.flat());
    const live = new Set();
    const drops = all.map((list) => {
      const id = frameOf(list);
      const box = around(list.map(extent));
      live.add(id);
      put(frames.get(id).el, box);
      frames.get(id).el.classList.toggle('fixed', !list.every(stretchSetting));
      const parts = list.flatMap((unit) => [unit, ...rowOf(unit).filter((c) => !overlaps(c.rect, unit.rect))]);
      return { id, list, parts: parts.map((i) => ({ id: i.id, rect: i.rect, held: i.drag })) };
    });
    // what is in the hand is liquid too, and melts into what it would combine with
    if (dragging) {
      const own = drops.find((d) => d.list.some((i) => dragging.items.includes(i)))
        ?? { id: 'held', parts: dragging.items.filter((i) => !i.hidden).map((i) => ({ id: i.id, rect: i.rect, held: true })) };
      const { target } = dragging;
      const into = target && (drops.find((d) => d.list.includes(target)) ?? { id: `into ${target.id}`, parts: [{ id: target.id, rect: target.rect }] });
      if (into) into.parts.push(...own.parts);
      for (const d of [own, into].filter(Boolean)) if (!drops.includes(d)) drops.push(d);
      if (into) drops.splice(drops.indexOf(own), 1);
    }
    liquid.draw(drops);
    for (const [id, frame] of frames) {
      if (live.has(id)) continue;
      frame.el.remove();
      frames.delete(id);
    }
    for (const item of items.values()) {
      item.el.classList.toggle('target', dragging?.target === item);
      item.el.classList.toggle('joined', !item.hidden && (inRow(item) || joined.has(item)));
      // the place as settings.cfg takes it, for the owner to copy
      item.size.textContent = placeOf(item);
      item.eye.hidden = !(item.show && find(item.resource, item.show));
      if (item.eye.dataset.hidden !== String(item.hidden)) {
        item.eye.dataset.hidden = String(item.hidden);
        item.eye.replaceChildren(glyphElement(item.hidden ? 'eye-off' : 'eye'));
        item.eye.title = words()[item.hidden ? 'show' : 'hide'] ?? '';
      }
    }
  }

  function guides(x, y) {
    guideX.hidden = x === null;
    guideY.hidden = y === null;
    if (x !== null) guideX.style.left = `${x}px`;
    if (y !== null) guideY.style.top = `${y}px`;
  }

  // ---------------------------------------------------------- storing

  /**
   * Store `value` for the part's place and `stretch` for its width; until
   * the package answers they count as stored.
   */
  function store(item, value, stretch) {
    item.sentAt = performance.now();
    item.sent = value ?? find(item.resource, item.key)?.base;
    item.asked += 1;
    const ask = item.asked;
    const waits = [choose(item.resource, item.key, value)];
    const width = stretchSetting(item);
    if (width && (stretch ?? width.base) !== (item.stretchSent ?? width.value)) {
      item.stretchSent = stretch ?? width.base;
      waits.push(choose(item.resource, width.key, stretch));
    }
    Promise.all(waits).then(() => {
      if (item.asked === ask) item.sent = item.stretchSent = null;
    });
  }

  function send(item, now = false) {
    if (!now && (!item.live || performance.now() - item.sentAt < SEND_MS)) return;
    store(item, placeOf(item), stretchChoice(item));
  }

  /** Take the page's own rectangle once nothing is under way. */
  function settle(item) {
    clearTimeout(item.timer);
    item.timer = setTimeout(() => {
      if (item.drag || !item.reported) return;
      Object.assign(item, item.reported);
      item.stretch = stretchNow(item);
      item.reported = null;
      draw(item);
      marks();
    }, SETTLE_MS);
  }

  /** Move `item`'s frame, and those of the parts in its row. */
  function shift(item, rect) {
    const by = { dx: rect.x - item.rect.x, dy: rect.y - item.rect.y };
    for (const child of rowOf(item)) {
      child.rect = shiftBy(child.rect, by);
      child.sentAt = performance.now();
      draw(child);
    }
    item.rect = rect;
    draw(item);
  }

  /** `list` and what is in its rows pop: out of a shape, or into one. */
  function pop(list, out) {
    if (view.pop === false) return;
    const all = [...new Set(list.flatMap((i) => [i, ...rowOf(i)]))];
    for (const i of all) i.el.animate(popFrames(out), POP);
    liquid.pop(all.map((i) => i.id), out);
    popped(all.filter((i) => !rowOf(i).length || !i.group), out);
  }

  /** What the player chose for each part: `{ place, stretch }`. */
  const values = (list) => new Map(list.map((item) => [item, { place: chosen(find(item.resource, item.key)), stretch: chosen(stretchSetting(item)) }]));

  /** The changes of one part, for undo. */
  function step(item, before, after) {
    const width = stretchSetting(item);
    return [
      { resource: item.resource, key: item.key, before: before.place, after: after.place },
      ...(width ? [{ resource: item.resource, key: width.key, before: before.stretch, after: after.stretch }] : []),
    ];
  }

  /** The parts beside `moved` that must hang from another edge now, so that they grow away from them. */
  function neighbours(moved) {
    return units().filter((i) => {
      if (moved.includes(i) || !moved.some((m) => touches(extent(m), extent(i)))) return false;
      const [now, next] = [parsePlace(valueOf(i)), parsePlace(placeOf(i))];
      return now && next && (now.h !== next.h || now.v !== next.v);
    });
  }

  /** Store where `moved` are now, as one step. `before` holds what each had. */
  function keep(moved, before, merge = false) {
    const all = [...new Set([...moved, ...neighbours(moved)])];
    changed(all.flatMap((item) => step(item, before.get(item), { place: placeOf(item), stretch: stretchChoice(item) })), merge);
    for (const item of all) {
      send(item, true);
      settle(item);
    }
    marks();
  }

  /** The value that puts `item` in its row: the server's own when that does. */
  const homeValue = (item) => (find(item.resource, item.key)?.base === '' ? undefined : '');

  /** Give `item`'s place back to the server's own, or with `row` to its row. */
  function back(item, before = values([item]), row = false) {
    const value = row ? homeValue(item) : undefined;
    changed(step(item, before.get(item), { place: value, stretch: undefined }));
    store(item, value);
    settle(item);
    marks();
  }

  // ---------------------------------------------------------- the pointer

  /** Follow the pointer until it is let go: `move(dx, dy)` and `drop(moved)`. */
  function follow(event, move, drop) {
    event.preventDefault();
    event.stopPropagation();
    let dragged = false;
    const moving = (e) => {
      const [dx, dy] = [e.clientX - event.clientX, e.clientY - event.clientY];
      if (!dragged && Math.abs(dx) + Math.abs(dy) < 3) return;
      dragged = true;
      move(dx, dy);
      marks();
    };
    const end = () => {
      finish = null;
      window.removeEventListener('pointermove', moving);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('blur', end);
      guides(null, null);
      drop(dragged);
      marks();
    };
    finish = end;
    window.addEventListener('pointermove', moving);
    window.addEventListener('pointerup', end);
    window.addEventListener('blur', end);
  }

  function hold(list, on) {
    for (const i of list) {
      i.drag = on;
      i.el.classList.toggle('held', on);
    }
    dragging = on ? { items: list, target: null } : null;
  }

  /** Resize a shape, or one part, by a corner or a side: `resize(from, dx, dy)` gives the new sizes. */
  function pull(list, event, resize) {
    if (event.button !== 0) return;
    const before = values([...items.values()]);
    const from = { rects: list.map((i) => i.rect), sizes: sizesOf(list) };
    hold(list, true);
    follow(event, (dx, dy) => {
      resizeTo(list, resize(from, dx, dy));
      for (const i of list) send(i);
    }, (dragged) => {
      hold(list, false);
      if (dragged) finishResize(list, before);
    });
  }

  const sizesOf = (list) => list.map(({ scale, stretch }) => ({ scale, stretch }));

  function resizeTo(list, { rects, scales, stretches }) {
    list.forEach((item, n) => {
      const by = scales[n] / item.scale;
      const stretch = stretches?.[n] ?? item.stretch;
      const across = (by * stretch) / item.stretch;
      for (const child of rowOf(item)) {
        const r = child.rect;
        child.rect = { x: rects[n].x + (r.x - item.rect.x) * across, y: rects[n].y + (r.y - item.rect.y) * by, w: r.w * across, h: r.h * by };
        child.scale *= by;
        child.sentAt = performance.now();
        draw(child);
      }
      item.rect = rects[n];
      item.scale = scales[n];
      item.stretch = stretch;
      draw(item);
    });
  }

  function finishResize(list, before, merge) {
    const rest = units().filter((i) => !list.includes(i)).map(extent);
    const clear = list[0].hidden ? null : apart(list.map(extent), rest, screen());
    if (clear) for (const i of list) shift(i, shiftBy(i.rect, clear));
    const box = around(list.map((i) => i.rect));
    const to = keepIn(box, screen());
    for (const i of list) shift(i, shiftBy(i.rect, { dx: to.x - box.x, dy: to.y - box.y }));
    keep(list, before, merge);
  }

  /**
   * Drag `list` as one. With `out` the one part in it is taken out of its
   * shape first, where it is.
   */
  function drag(list, event, out = false) {
    if (event.button !== 0) return;
    const [lead] = list;
    const home = list.length === 1 ? homeOf(lead) : undefined;
    const before = values([...items.values()]);
    const from = { rects: list.map((i) => i.rect), extents: list.map(extent) };
    const left = out ? shapeOf(lead).filter((i) => i !== lead) : []; // the shape it leaves
    hold(list, true);
    lead.el.focus();

    const others = () => units().filter((o) => !list.includes(o));
    const by = (move) => { for (const i of list) shift(i, shiftBy(i.rect, move)); };

    if (out) {
      send(lead, true); // now, so that its row closes up
      pop([lead], true);
      marks();
    }

    /** The part it would combine with here: the one it covers most, when that is enough. */
    function target() {
      if (lead.hidden) return null;
      const here = list.map(extent);
      const share = (o) => Math.max(...here.map((r) => cover(r, o === home ? o.rect : extent(o))));
      const best = others().reduce((a, o) => (share(o) > (a ? share(a) : 0) ? o : a), null);
      return best && share(best) * 100 >= view.overlap ? best : null;
    }

    function move(dx, dy) {
      const box = around(from.extents);
      const next = moveRect(box, dx, dy, screen(), others().map(extent), view.snap ? grid() : 0);
      list.forEach((i, n) => shift(i, shiftBy(from.rects[n], { dx: next.rect.x - box.x, dy: next.rect.y - box.y })));
      guides(next.guideX, next.guideY);
      dragging.target = target();
      for (const i of list) send(i);
    }

    function drop(dragged) {
      const onto = dragged || out ? target() : null;
      hold(list, false);
      if (!dragged && !out) return;
      if (home && (onto === home || (lead.hidden && !home.hidden && overlaps(lead.rect, home.rect)))) {
        back(lead, before, true);
        if (!lead.hidden) pop([home], false);
        return;
      }
      const rest = others();
      if (onto) {
        const group = shapeOf(onto, new Map(rest.map((i) => [i.id, extent(i)])));
        const to = dock(list.map(extent), group.map(extent), screen(), rest.map(extent));
        if (to) by(to);
        pop([...list, ...group], false);
      } else if (!lead.hidden) {
        by(apart(list.map(extent), rest.map(extent), screen()) ?? { dx: 0, dy: 0 });
      }
      for (const i of list) shift(i, keepIn(i.rect, screen()));
      keep([...list, ...closeUp()], before);
      list.forEach(draw);
    }

    /** The parts of the shape it left that move up to each other. */
    function closeUp() {
      const rest = left.filter((i) => i !== home && !inRow(i));
      if (rest.length < 2) return [];
      if (rest.some((i) => touches(extent(i), extent(lead)))) rest.push(lead);
      const moves = heal(new Map(rest.map((i) => [i.id, extent(i)])), from.extents[0]);
      return [...moves].map(([id, to]) => {
        const item = items.get(id);
        const at = extent(item);
        shift(item, shiftBy(item.rect, { dx: to.x - at.x, dy: to.y - at.y }));
        return item;
      });
    }

    follow(event, move, drop);
  }

  /**
   * A press on a part: moved at once, it takes its shape along; held still
   * for a moment (or with Alt), it comes out of the shape alone.
   */
  function start(target, event) {
    if (event.button !== 0) return;
    const list = shapeOf(target);
    const home = homeOf(target);
    const last = home?.group === true && inRow(target) && rowOf(home).filter((i) => !i.hidden).length === 1;
    const lone = target.hidden || (last ? list.length === 1 : list.length === 1 && !inRow(target));
    if (lone) return drag(target.hidden ? [target] : list, event);
    const item = last ? home : target;
    if (event.altKey) return drag([item], event, true);
    event.preventDefault();
    event.stopPropagation();
    target.el.focus();
    const done = () => {
      finish = null;
      clearTimeout(timer);
      target.el.classList.remove('pressed');
      window.removeEventListener('pointermove', moved);
      window.removeEventListener('pointerup', done);
      window.removeEventListener('blur', done);
    };
    const moved = (e) => {
      if (Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) <= STILL) return;
      done();
      drag(shapeOf(target), event);
    };
    const timer = setTimeout(() => {
      done();
      drag([item], event, true);
    }, PRESS_MS);
    finish = done;
    target.el.classList.add('pressed'); // it swells while it is held
    window.addEventListener('pointermove', moved);
    window.addEventListener('pointerup', done);
    window.addEventListener('blur', done);
  }

  function toggleShown(item) {
    const s = find(item.resource, item.show);
    if (!s) return;
    const id = `${item.resource} ${item.show}`;
    if (!item.hidden) lastShown.set(id, chosen(s));
    const value = visibility(s, item.hidden, lastShown.get(id));
    changed([{ resource: item.resource, key: item.show, before: chosen(s), after: value }]);
    choose(item.resource, item.show, value);
  }

  // ---------------------------------------------------------- the keyboard

  /** Take `item` out of its shape, past the shape's edge in the direction of `step`. */
  function takeOut(item, step) {
    const list = shapeOf(item);
    if (item.hidden || (list.length < 2 && !inRow(item))) return;
    const before = values([...items.values()]);
    const box = around(list.map(extent));
    const at = item.rect;
    const to = {
      ...at,
      x: step[0] === 0 ? at.x : step[0] < 0 ? box.x - OUT - at.w : box.x + box.w + OUT,
      y: step[1] === 0 ? at.y : step[1] < 0 ? box.y - OUT - at.h : box.y + box.h + OUT,
    };
    item.rect = keepIn(to, screen());
    draw(item);
    store(item, placeOf(item), stretchChoice(item));
    keep([item], before);
    pop([item], true);
  }

  function press(item, event) {
    if (event.target !== item.el) return;
    const step = STEPS[event.key];
    if (step && event.altKey) {
      takeOut(item, step);
    } else if (step && event.ctrlKey) {
      const list = item.hidden ? [item] : shapeOf(item);
      if (!list.every(stretchSetting)) return event.preventDefault();
      const before = values([...items.values()]);
      const [side, by] = STRETCHES[event.key];
      const box = around(list.map((i) => i.rect));
      resizeTo(list, stretchBy(list.map((i) => i.rect), sizesOf(list), side, by * KEY_STEP * (side === 'r' ? box.w : box.h)));
      finishResize(list, before, true);
    } else if (step) {
      const moved = item.hidden ? [item] : shapeOf(item);
      const before = values([...items.values()]);
      const by = event.shiftKey ? 10 : 1;
      const box = around(moved.map(extent));
      const to = keepIn(shiftBy(box, { dx: step[0] * by, dy: step[1] * by }), screen());
      // next to a part that is not in its shape it stops: they do not combine by coming near
      const rest = units().filter((i) => !moved.includes(i)).map(extent);
      const next = moved.map((i) => shiftBy(extent(i), { dx: to.x - box.x, dy: to.y - box.y }));
      if (!item.hidden && next.some((r) => rest.some((o) => touches(r, o)))) return event.preventDefault();
      for (const i of moved) shift(i, shiftBy(i.rect, { dx: to.x - box.x, dy: to.y - box.y }));
      keep(moved, before, true);
    } else if (event.key === '+' || event.key === '=' || event.key === '-') {
      const list = item.hidden ? [item] : shapeOf(item);
      const before = values([...items.values()]);
      resizeTo(list, grow(list.map((i) => i.rect), list.map((i) => i.scale), event.key === '-' ? 1 - KEY_STEP : 1 + KEY_STEP));
      finishResize(list, before, true);
    } else if (event.key === 'r' || event.key === 'R') {
      back(item);
    } else if (event.key === 'h' || event.key === 'H') {
      toggleShown(item);
    } else {
      return;
    }
    event.preventDefault();
  }

  // ---------------------------------------------------------- the parts

  function make(resource, key, label) {
    const item = {
      id: `${resource} ${key}`, resource, key, rect: null, scale: 1, stretch: 1, live: true, sentAt: -SETTLE_MS, sent: null, stretchSent: null, asked: 0,
      drag: false, reported: null, timer: null,
    };
    item.size = h('span', { class: 'size' });
    item.eye = h('button', { type: 'button', class: 'mark eye', tabindex: '-1' });
    item.eye.addEventListener('pointerdown', (e) => e.stopPropagation());
    item.eye.addEventListener('click', () => toggleShown(item));
    item.el = h('div', { class: 'box', tabindex: '0', role: 'group', 'aria-label': label },
      [h('span', { class: 'tag' }, [label, item.size]), item.eye, ...handles(() => [item])]);
    item.el.addEventListener('pointerdown', (e) => start(item, e));
    item.el.addEventListener('keydown', (e) => press(item, e));
    boxes.append(item.el);
    return item;
  }

  return {
    grid,
    /** A package said where its parts are. */
    rects(resource, raw) {
      const list = readElements(raw);
      const seen = new Set();
      for (const e of list) {
        const setting = find(resource, e.key);
        if (!setting) continue;
        const id = `${resource} ${e.key}`;
        seen.add(id);
        const next = { ...e, scale: parsePlace(setting.value)?.scale ?? e.scale };
        const known = items.get(id);
        const waits = known && (known.drag || performance.now() - known.sentAt < SETTLE_MS);
        if (waits) {
          known.reported = next;
          if (!known.drag) settle(known);
          continue;
        }
        const item = known ?? make(resource, e.key, setting.label);
        items.set(id, item);
        clearTimeout(item.timer); // an older report must not come after this one
        item.reported = null;
        Object.assign(item, next);
        item.stretch = stretchNow(item);
        draw(item);
      }
      for (const [id, item] of items) {
        if (item.resource !== resource || seen.has(id) || item.drag) continue;
        item.el.remove();
        items.delete(id);
      }
      marks();
    },
    /** Settings change from outside (undo): the next report counts at once. */
    follow() {
      for (const item of items.values()) {
        clearTimeout(item.timer);
        item.sentAt = -SETTLE_MS;
        item.sent = item.stretchSent = null;
        item.reported = null;
      }
    },
    clear() {
      finish?.(); // a part still held is let go where it is
      for (const item of items.values()) {
        clearTimeout(item.timer);
        item.el.remove();
      }
      items.clear();
      for (const { el } of frames.values()) el.remove();
      frames.clear();
      dragging = null;
      liquid.clear();
      guides(null, null);
    },
  };
}
