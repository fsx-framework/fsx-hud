// SPDX-License-Identifier: Apache-2.0
// The speedometer's styles, drawn in code: no images, no fonts of their
// own. Each entry of DIALS builds its elements once and returns
// `{ root, set(v) }`; `set` takes readings already checked by read.js:
//   { speed: { dim, lit }, unit, gear, dial, rpm, fuel, electric, lowFuel, engine, badEngine, running, distance, words }
// `dial` (speed), `rpm`, `fuel` and `engine` are percents, `fuel` and `engine`
// null when there is none; `lowFuel` and `badEngine` warn; `distance` is text, `words` the `{ rpm, distance }` labels.
// Text goes in with textContent only.

import { glyphElement } from 'fsx-lib/components/icon.js';
import { arcDash, litBlocks, needleTurn, point } from './read.js';

const NS = 'http://www.w3.org/2000/svg';
export const REDLINE = 85; // percent of the rev range
const START = 135; // degrees clockwise from the right: the lower left
const SWEEP = 270;

function make(el, attrs, kids) {
  for (const [k, v] of Object.entries(attrs)) if (v !== null) el.setAttribute(k, String(v));
  el.append(...kids.filter(Boolean));
  return el;
}
const h = (tag, cls, ...kids) => make(document.createElement(tag), { class: cls }, kids);
const s = (tag, attrs, ...kids) => make(document.createElementNS(NS, tag), attrs, kids);

function setText(el, value) {
  if (el.textContent !== value) el.textContent = value;
}

/** An arc on a 200-unit square whose dash fills it: 360 path units a turn. */
const arc = (cls, r, dash, from = START) => s('circle', {
  class: `arc ${cls}`, cx: 100, cy: 100, r, pathLength: 360, 'stroke-dasharray': dash, transform: `rotate(${from} 100 100)`,
});

const svg = (...kids) => s('svg', { class: 'face', viewBox: '0 0 200 200', 'aria-hidden': 'true' }, ...kids);

/** A line along the radius at `percent` of the sweep. */
function tick(cls, percent, inner, outer) {
  const at = START + (SWEEP * percent) / 100;
  const [x1, y1] = point(at, inner);
  const [x2, y2] = point(at, outer);
  return s('line', { class: `tick ${cls}`, x1, y1, x2, y2 });
}

/** Gear, speed and unit. */
function readout() {
  const gear = h('span', 'gear');
  const dim = h('span', 'dim');
  const lit = h('span', null);
  const unit = h('span', 'unit');
  return {
    gear, unit, speed: h('span', 'speed', dim, lit),
    set(v) {
      setText(gear, v.gear);
      gear.hidden = v.gear === '';
      setText(dim, v.speed.dim);
      setText(lit, v.speed.lit);
      setText(unit, v.unit);
    },
  };
}

/** The fuel pump, or the bolt of an electric vehicle, in `el`. */
function fuelIcon(el) {
  let shown = null;
  return (electric) => {
    if (shown === electric) return;
    shown = electric;
    el.querySelector('svg')?.remove();
    el.prepend(glyphElement(electric ? 'bolt' : 'fuel'));
  };
}

/** The fuel pump, red and blinking when the tank is low. */
function pump() {
  const el = h('span', 'pump');
  const icon = fuelIcon(el);
  return {
    el,
    set(v) {
      icon(v.electric === true);
      el.classList.toggle('low', v.lowFuel);
    },
  };
}

/** The engine, red and blinking when it is nearly broken. */
function engine() {
  const el = h('span', 'pump motor', glyphElement('engine'));
  return {
    el,
    set(v) {
      el.hidden = v.engine === null;
      el.classList.toggle('low', v.badEngine);
    },
  };
}

const HALF = 32; // degrees of each arc in the dial's open quarter
const EDGE = 55; // where that quarter ends

/** An arc in the gap at the bottom that fills towards the middle: from the left with `mirror`, else from the right. */
function lowArc(cls, r, mirror) {
  const value = arc(cls, r, '0 720', EDGE);
  const el = s('g', { class: 'low-arc', transform: mirror ? 'matrix(-1 0 0 1 200 0)' : null }, arc(`${cls} track`, r, `${HALF} 720`, EDGE), value);
  return {
    el,
    set(percent, low) {
      el.toggleAttribute('hidden', percent === null);
      value.setAttribute('stroke-dasharray', `${Math.round(((percent ?? 0) * HALF) / 10) / 10} 720`);
      el.classList.toggle('low', low);
    },
  };
}

/** Fuel and engine side by side in that gap, each an arc with its icon. */
function lowArcs(r) {
  const [fuel, health, icon, motor] = [lowArc('fuel', r, true), lowArc('health', r, false), pump(), engine()];
  return {
    arcs: [fuel.el, health.el],
    icons: h('div', 'dial-icons', icon.el, motor.el),
    set(v) {
      fuel.set(v.fuel, v.lowFuel);
      health.set(v.engine, v.badEngine);
      icon.set(v);
      icon.el.hidden = v.fuel === null;
      motor.set(v);
    },
  };
}

const SIDE = 84; // degrees of the side arcs
/** An arc at the side of the dial that fills from below; `mirror` puts it on the right. */
function sideArc(cls, mirror) {
  const from = 180 - SIDE / 2 - 8;
  const value = arc(cls, 92, '0 720', from);
  const group = s('g', { class: 'side', transform: mirror ? 'matrix(-1 0 0 1 200 0)' : null }, arc(`${cls} track`, 92, `${SIDE} 720`, from), value);
  return { group, set: (percent) => value.setAttribute('stroke-dasharray', `${Math.round(((percent ?? 0) * SIDE) / 10) / 10} 720`) };
}

/** The default: revs as a broad arc around the speed, fuel on the left, the engine's health on the right. */
function gauge() {
  const text = readout();
  const [tank, health] = [sideArc('fuel-side', false), sideArc('health-side', true)];
  const icons = [h('span', 'mark left'), h('span', 'mark right', glyphElement('engine'))];
  const fuelMark = fuelIcon(icons[0]);
  const rev = arc('rev', 77, '0 720');
  const words = s('text', { class: 'words' });
  const along = s('textPath', { href: '#gauge-words' });
  words.append(along);
  // the label runs along the lower left, under the first numbers
  const [x1, y1] = point(131, 58);
  const [x2, y2] = point(196, 58);
  const face = [s('path', { id: 'gauge-words', d: `M${x1} ${y1} A58 58 0 0 1 ${x2} ${y2}`, fill: 'none' }),
    s('circle', { class: 'disc', cx: 100, cy: 100, r: 86 }), tank.group, health.group, arc('track', 77, arcDash(100)), rev, words];
  const numbers = [];
  for (let i = 2; i <= 8; i += 1) {
    const at = START + (SWEEP * i) / 8;
    const [x, y] = point(at, 59);
    const n = s('text', { class: 'number', x, y });
    n.textContent = String(i);
    numbers.push(n);
    const [a, b] = [point(at, 66.5), point(at, 69.5)];
    face.push(s('line', { class: 'tick', x1: a[0], y1: a[1], x2: b[0], y2: b[1] }));
  }
  const distance = h('span', null);
  const measure = h('span', 'unit');
  const line = h('div', 'distance', distance, measure);
  const root = h('div', 'dial gauge', svg(...face, ...numbers), h('div', 'readout', text.gear, text.speed, text.unit), line, ...icons);
  return {
    root,
    set(v) {
      text.set(v);
      tank.set(v.fuel);
      tank.group.toggleAttribute('hidden', v.fuel === null);
      icons[0].hidden = v.fuel === null;
      fuelMark(v.electric === true);
      health.set(v.engine);
      health.group.toggleAttribute('hidden', v.engine === null);
      icons[1].hidden = v.engine === null;
      icons[0].classList.toggle('bad', v.lowFuel);
      icons[1].classList.toggle('bad', v.badEngine);
      rev.setAttribute('stroke-dasharray', arcDash(v.rpm));
      root.classList.toggle('hot', v.rpm >= REDLINE);
      root.classList.toggle('off', !v.running);
      line.hidden = v.distance === '';
      setText(distance, v.distance);
      setText(measure, v.words?.distance ?? '');
      setText(along, v.words?.rpm ?? '');
    },
  };
}

/** A rev counter with numbers, a red zone, a needle and a tinted sweep. */
function sport() {
  const text = readout();
  const low = lowArcs(88);
  const sweep = arc('sweep', 40, '0 720');
  const rev = arc('rev', 88, '0 720');
  const needle = s('g', { class: 'needle' }, s('path', { d: 'M150 98.6 L190 99.4 L190 100.6 L150 101.4 Z' }));
  const face = [s('circle', { class: 'plate', cx: 100, cy: 100, r: 97 }), sweep, arc('track', 88, arcDash(100)),
    arc('red', 88, arcDash(100 - REDLINE), START + (SWEEP * REDLINE) / 100), rev];
  for (let i = 0; i <= 16; i += 1) face.push(tick(i % 2 ? 'minor' : 'major', (i / 16) * 100, i % 2 ? 79 : 76, 82));
  const numbers = [];
  for (let i = 0; i <= 8; i += 1) {
    const [x, y] = point(START + (SWEEP * i) / 8, 65);
    const n = s('text', { class: `number${(i / 8) * 100 >= REDLINE ? ' red' : ''}`, x, y });
    n.textContent = String(i);
    numbers.push(n);
  }
  const root = h('div', 'dial sport', svg(...face, ...numbers, ...low.arcs, needle), h('div', 'readout', text.gear, text.speed, text.unit), low.icons);
  return {
    root,
    set(v) {
      text.set(v);
      low.set(v);
      rev.setAttribute('stroke-dasharray', arcDash(v.rpm));
      sweep.setAttribute('stroke-dasharray', arcDash(v.rpm));
      needle.style.transform = needleTurn(v.rpm);
      root.classList.toggle('hot', v.rpm >= REDLINE);
      const near = Math.round((v.rpm / 100) * 8);
      numbers.forEach((n, i) => n.classList.toggle('on', i === near));
    },
  };
}

/** An arc made of blocks that light with the revs, the speed as a thin arc inside. */
function blocks() {
  const COUNT = 40;
  const text = readout();
  const low = lowArcs(84);
  const speed = arc('thin speed-arc', 70, '0 720');
  const cells = Array.from({ length: COUNT }, (_, i) => tick(`block${((i + 1) / COUNT) * 100 > REDLINE ? ' red' : ''}`, (i / (COUNT - 1)) * 100, 78, 94));
  const root = h('div', 'dial blocks', svg(s('circle', { class: 'plate soft', cx: 100, cy: 100, r: 97 }), ...cells, arc('thin track', 70, arcDash(100)), speed, ...low.arcs),
    h('div', 'readout', text.gear, text.speed, text.unit), low.icons);
  return {
    root,
    set(v) {
      text.set(v);
      low.set(v);
      const lit = litBlocks(v.rpm, COUNT);
      cells.forEach((c, i) => c.classList.toggle('on', i < lit));
      speed.setAttribute('stroke-dasharray', arcDash(v.dial));
    },
  };
}

/** Big digits over a rev bar of blocks, with bars for fuel and engine. */
function digital() {
  const COUNT = 28;
  const text = readout();
  const icon = pump();
  const cells = Array.from({ length: COUNT }, (_, i) => h('i', ((i + 1) / COUNT) * 100 > REDLINE ? 'red' : null));
  const motor = engine();
  const level = h('i', 'level');
  const tank = h('div', 'tank', icon.el, h('div', 'bar', level));
  const strength = h('i', 'level');
  const health = h('div', 'tank health', motor.el, h('div', 'bar', strength));
  const root = h('div', 'dial digital', h('div', 'top', text.gear, text.speed, text.unit), h('div', 'revs', ...cells), h('div', 'tanks', tank, health));
  return {
    root,
    set(v) {
      text.set(v);
      icon.set(v);
      const lit = litBlocks(v.rpm, COUNT);
      cells.forEach((c, i) => c.classList.toggle('on', i < lit));
      tank.hidden = v.fuel === null;
      tank.classList.toggle('low', v.lowFuel);
      level.style.transform = `scaleX(${(v.fuel ?? 0) / 100})`;
      motor.set(v);
      health.hidden = v.engine === null;
      health.classList.toggle('low', v.badEngine);
      strength.style.transform = `scaleX(${(v.engine ?? 0) / 100})`;
    },
  };
}

/** A small pill: gear in a rev ring, the speed, fuel and engine in rings. */
function capsule() {
  const text = readout();
  const icon = pump();
  const rev = arc('rev', 86, '0 720');
  const tank = arc('fuel', 86, '0 720');
  const tankRing = h('div', 'ring', svg(arc('fuel track', 86, arcDash(100)), tank), icon.el);
  const motor = engine();
  const strength = arc('health', 86, '0 720');
  const healthRing = h('div', 'ring', svg(arc('health track', 86, arcDash(100)), strength), motor.el);
  const root = h('div', 'dial capsule', h('div', 'ring', svg(arc('track', 86, arcDash(100)), rev), text.gear), h('div', 'middle', text.speed, text.unit), tankRing, healthRing);
  return {
    root,
    set(v) {
      text.set(v);
      icon.set(v);
      rev.setAttribute('stroke-dasharray', arcDash(v.rpm));
      tank.setAttribute('stroke-dasharray', arcDash(v.fuel ?? 0));
      tankRing.hidden = v.fuel === null;
      tankRing.classList.toggle('low', v.lowFuel);
      motor.set(v);
      strength.setAttribute('stroke-dasharray', arcDash(v.engine ?? 0));
      healthRing.hidden = v.engine === null;
      healthRing.classList.toggle('low', v.badEngine);
      root.classList.toggle('hot', v.rpm >= REDLINE);
    },
  };
}

/** The speed as a ring, the revs as a thin one inside. */
function ring() {
  const text = readout();
  const icon = pump();
  const level = h('span', null);
  const speed = arc('speed-arc', 90, '0 720');
  const rev = arc('thin rev', 77, '0 720');
  icon.el.append(level);
  const motor = engine();
  const strength = h('span', null);
  motor.el.append(strength);
  const root = h('div', 'dial ring-style', svg(s('circle', { class: 'plate soft', cx: 100, cy: 100, r: 97 }), arc('track', 90, arcDash(100)), speed, arc('thin track', 77, arcDash(100)), rev),
    h('div', 'readout', text.gear, text.speed, text.unit), h('div', 'dial-icons', icon.el, motor.el));
  return {
    root,
    set(v) {
      text.set(v);
      icon.set(v);
      icon.el.hidden = v.fuel === null;
      setText(level, v.fuel === null ? '' : `${v.fuel}%`);
      motor.set(v);
      setText(strength, v.engine === null ? '' : `${v.engine}%`);
      speed.setAttribute('stroke-dasharray', arcDash(v.dial));
      rev.setAttribute('stroke-dasharray', arcDash(v.rpm));
    },
  };
}

export const DIALS = Object.freeze({ gauge, sport, blocks, digital, capsule, ring });
