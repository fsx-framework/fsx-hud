// SPDX-License-Identifier: Apache-2.0
// The status icons. Messages from modules/needs/*.lua:
//   row            { items, enabled, style, place, direction, gap, backdrop, colour, opacity, values }
//   status-values  { statuses, serverNow }   or empty: none known
//   vitals         { health, armour, stamina, air, diving, voice, talking, radio, channel, onRadio, parachute }
//   icons          { icons }                 those of other scripts
//   try-icon       { id }                    show that one for a moment
// An icon with a place of its own leaves the row.
//
// While hidden nothing runs. While shown, one timer ticks once a second, and
// only while a shown need is falling.

import { glide } from 'fsx-lib/layout.js';
import { glyphOf } from '../hud/glyphs.js';
import { put, scaleOf } from '../place.js';
import { coreClock, needsTick, normalizeStatuses, parseTime, permille } from './decay.js';
import { DOTS, isCritical, isShown, readIcons, readRow, readVitals, ringDash } from './row.js';

const TICK_MS = 1000;
const TRY_MS = 4000;
const SVG = 'http://www.w3.org/2000/svg';
const SHAPES = { square: 'M24 3h14a7 7 0 0 1 7 7v28a7 7 0 0 1-7 7H10a7 7 0 0 1-7-7V10a7 7 0 0 1 7-7Z', hexagon: 'M24 2.5 42.6 13.25v21.5L24 45.5 5.4 34.75v-21.5Z' };
const SAMPLES = new Set(['radio', 'parachute', 'voice']); // shown full in the editor
const rowEl = document.getElementById('needs');

let row = readRow(null);
let rowMessage = null;
let foreign = []; // the icons of other scripts
let vitals = readVitals(null);
let statuses = null; // from the last push, or null: none known
let serverNow = 0;
let receivedAt = 0;
let visible = false;
let editing = false; // the layout editor is open
let tried = null; // the icon shown for a moment, because its colour changed
let tryTimer = null;
let alone = []; // a row of one for each icon with its own place
let gauges = new Map(); // item ID -> { item, el, lit, value, icon, shown }
let timer = null;

const now = () => coreClock(serverNow, receivedAt, performance.now());

/** The outline that fills: a circle, or the path of the style. */
function outline(cls) {
  const d = SHAPES[row.style];
  const el = document.createElementNS(SVG, d ? 'path' : 'circle');
  const at = d ? { d } : { cx: 24, cy: 24, r: 21, transform: 'rotate(-90 24 24)' };
  for (const [k, v] of Object.entries({ ...at, class: cls, pathLength: row.style === 'dots' ? DOTS : 100 })) el.setAttribute(k, String(v));
  return el;
}

function setIcon(g, name) {
  if (g.iconName === name) return;
  g.iconName = name;
  const svg = glyphOf(name) ?? glyphOf('info');
  svg?.style.setProperty('--icon-accent', 'currentColor');
  g.icon.replaceChildren(...(svg ? [svg] : []));
}

function makeGauge(item) {
  const el = document.createElement('div');
  el.className = item.id === 'voice' || item.id === 'radio' ? 'need quiet' : 'need';
  el.setAttribute('role', 'meter');
  el.setAttribute('aria-label', item.label);
  el.style.color = item.colour;
  const icon = document.createElement('span');
  icon.className = 'glyph';
  const value = document.createElement('span');
  value.className = 'value';
  const badge = document.createElement('span');
  badge.className = 'badge';
  badge.hidden = true;
  const g = { item, el, icon, value, badge, lit: null, shown: null, iconName: null };
  if (row.style === 'bar') {
    const track = document.createElement('span');
    track.className = 'track';
    g.fill = document.createElement('span');
    track.append(g.fill);
    el.append(icon, track, value, badge);
  } else if (row.style === 'fill') {
    const level = document.createElement('span');
    level.className = 'level';
    g.fill = document.createElement('span');
    level.append(g.fill);
    el.append(level, icon, value, badge);
  } else {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 48 48');
    svg.setAttribute('class', 'outline');
    g.lit = outline('lit');
    svg.append(outline('unlit'), g.lit);
    el.append(svg, icon, value, badge);
  }
  setIcon(g, item.icon);
  return g;
}

/** The icon's gauge: the one on the page when only its place or colour changed. */
function gaugeOf(item, known) {
  if (!known || known.item.icon !== item.icon || known.item.label !== item.label) return makeGauge(item);
  known.item = item;
  known.el.style.color = item.colour;
  return known;
}

function setRow() {
  const next = readRow(rowMessage);
  // while the layout is edited the row makes room in one move
  const inRow = editing ? [...gauges.values()].filter((g) => !g.item.place).map((g) => g.el) : [];
  glide(inRow, () => layRow({ ...next, items: [...next.items, ...foreign] }));
}

function layRow(next) {
  const same = next.style === row.style;
  row = next;
  const look = `needs ${row.style}${row.backdrop ? ' backdrop' : ''}${row.values ? ' values' : ''}`;
  rowEl.className = `${look}${row.direction === 'column' ? ' column' : ''}`;
  document.body.style.setProperty('--gap', `${row.gap}rem`);
  document.body.style.setProperty('--backdrop', row.colour);
  put(rowEl, row.place, '', row.stretch);
  const known = same ? gauges : new Map();
  gauges = new Map(row.items.map((item) => [item.id, gaugeOf(item, known.get(item.id))]));
  for (const el of alone) el.remove();
  alone = [];
  const inRow = [];
  for (const g of gauges.values()) {
    if (!g.item.place) {
      inRow.push(g.el);
      continue;
    }
    const el = document.createElement('div');
    el.className = look;
    el.append(g.el);
    put(el, g.item.place, '', g.item.stretch);
    alone.push(el);
  }
  rowEl.replaceChildren(...inRow);
  document.body.append(...alone);
}

function valueOf(item, t) {
  if (item.foreign) return item.value;
  if ((editing || tried === item.id) && SAMPLES.has(item.id)) return 100;
  if (!item.status) return vitals[item.id] ?? null;
  const e = statuses?.[item.id];
  return e ? Math.round(permille(e, t) / 10) : null;
}

function draw(g, value) {
  g.el.hidden = !isShown(g.item, value, vitals, editing || (tried === g.item.id && g.item.show !== 'never')) || (!row.enabled && !editing);
  const text = g.item.foreign ? g.item.text : g.item.id === 'radio' ? vitals.channel : '';
  g.badge.hidden = !text;
  if (g.badge.textContent !== text) g.badge.textContent = text;
  if (value === null || g.shown === value) return;
  g.shown = value;
  g.el.setAttribute('aria-valuenow', String(value));
  g.el.classList.toggle('critical', isCritical(g.item, value));
  g.value.textContent = String(value);
  if (g.fill) {
    g.fill.style.transform = `${row.style === 'fill' ? 'scaleY' : 'scaleX'}(${value / 100})`;
    return;
  }
  const dash = ringDash(row.style, value);
  g.lit.style.visibility = dash ? 'visible' : 'hidden';
  if (dash) g.lit.setAttribute('stroke-dasharray', dash);
}

function render() {
  const t = now();
  for (const g of gauges.values()) draw(g, valueOf(g.item, t));
  gauges.get('voice')?.el.classList.toggle('talking', vitals.talking);
  gauges.get('radio')?.el.classList.toggle('talking', vitals.onRadio);
}

function schedule() {
  clearTimeout(timer);
  timer = null;
  const ids = row.items.filter((i) => i.status).map((i) => i.id);
  if (rowEl.hidden || !needsTick(statuses, ids, now())) return;
  timer = setTimeout(() => {
    timer = null;
    render();
    schedule();
  }, TICK_MS);
}

function update() {
  rowEl.hidden = !visible || (!row.enabled && !editing);
  for (const el of alone) el.hidden = rowEl.hidden;
  if (!rowEl.hidden) render();
  schedule();
}

export const handlers = {
  'try-icon'(m) {
    tried = m.id;
    clearTimeout(tryTimer);
    tryTimer = setTimeout(() => {
      tried = null;
      update();
    }, TRY_MS);
    update();
  },
  row(m) {
    rowMessage = m;
    setRow();
    update();
  },
  icons(m) {
    foreign = readIcons(m);
    setRow();
    update();
  },
  'status-values'(m) {
    const at = parseTime(m.serverNow);
    statuses = at === null ? null : normalizeStatuses(m.statuses);
    serverNow = at ?? 0;
    receivedAt = performance.now();
    update();
  },
  vitals(m) {
    vitals = readVitals(m);
    if (!rowEl.hidden) render();
  },
};

export function setVisible(on) {
  visible = on;
  update();
}

export function setEditing(open) {
  editing = open;
  for (const g of gauges.values()) g.shown = null;
  update();
}

/** The size of everything changed. */
export function resized() {
  if (rowMessage) setRow();
}

/** The parts the player can move, for the editor. */
export function layout() {
  if (rowEl.hidden) return [];
  const scale = scaleOf(row.place);
  return [
    { key: 'status.place', el: rowEl, group: true, show: 'status.show', hidden: !row.enabled },
    ...[...gauges.values()].filter((g) => !g.item.foreign).map((g) => ({
      key: `items.${g.item.id}.place`, el: g.el, scale, home: 'status.place', show: `items.${g.item.id}.show`, hidden: g.item.show === 'never',
    })),
  ];
}
