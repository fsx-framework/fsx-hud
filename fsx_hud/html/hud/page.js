// SPDX-License-Identifier: Apache-2.0

// The display: info and money, street and compass, minimap, weapon,
// and the speedometer with its lamps. Messages from modules/display/*.lua
// and modules/minimap/client.lua:
//   text      { text }
//   settings  { settings, look, dial, map, places, pills }
//   status    { money, job, group, currency }
//   info      { name, logo, id, online, clock }
//   clock     { hours, minutes, day, month, year }   the game's time
//   place     { on, bearing, point, street, cross, zone, way, postal }
//   weapon    { held, name, icon, clip, rest, condition }
//   vehicle   { inside, kind, speed, unit, ... }
//   map       { on, shown, off, shape, left, bottom, width, height }
//   peek      { what, on }   the info while a key is held, or the money for a moment
// Text goes in with textContent only.

import { glide } from 'fsx-lib/layout.js';
import { clearBy, put, scaleOf, stack } from '../place.js';
import { glyphOf } from './glyphs.js';
import {
  ARRANGE, clockText, dateText, formatMoney, jobLine, lookProperties, MONEY, moneyChange, PILLS, readDial, readInfo, readMap, readPlace, readSettings, readStatus, readWeapon, roadText, tapeMarks, tapeShift,
} from './read.js';
import { createVehicle } from './vehicle.js';

const $ = (id) => document.getElementById(id);
const ICONS = { id: 'hash', online: 'users', clock: 'clock', date: 'calendar', job: 'case', group: 'mask', cash: 'cash', bank: 'bank', other: 'money' };
const CHANGE_MS = 4000;

let text = {};
let settings = readSettings({});
let status = null;
let info = readInfo(null);
let place = readPlace(null);
let weapon = readWeapon(null);
let map = readMap(null);
let places = {};
let ownPlaces = {};
let stretches = {}; // of the parts and the fields, by name
let gameTime = null; // the game's time, as it came last
let clockTimer = null;
let editing = false; // the layout editor is open: draw what is hidden too
let held = false; // the info key
let moneyUntil = 0; // money shows for a moment until then
let moneyTimer = null;
let lastBearing = null;
const shownMoney = new Map();
const changeTimers = new Map();

const on = (key) => settings[key] || editing;

function setText(el, value) {
  const v = String(value ?? '');
  if (el.textContent !== v) el.textContent = v;
}

function make(tag, cls, ...kids) {
  const el = document.createElement(tag);
  el.className = cls;
  el.append(...kids.filter(Boolean));
  return el;
}

for (const el of document.querySelectorAll('[data-icon]')) {
  const icon = glyphOf(el.dataset.icon);
  if (icon) el.prepend(icon);
}

const vehicle = createVehicle({ settings: () => settings, words: () => text, on });

// ------------------------------------------------------------ info

/** Each field: `{ el, value, extra }`, an icon and its text. */
const pills = Object.fromEntries(PILLS.map((id) => {
  const value = make('span', 'value');
  const extra = make('span', 'muted');
  const icon = ICONS[id] ? make('span', 'glyph', glyphOf(ICONS[id])) : null;
  const el = make('div', `pill ${id}${icon ? '' : ' plain'}`, icon, value, extra);
  el.hidden = true;
  return [id, { el, value, extra }];
}));
const duty = make('span', 'duty');
pills.job.el.append(duty);
const logo = document.createElement('img');
logo.alt = '';
pills.logo.el.replaceChildren(logo);

/** Put each field in its row, or where the player moved it. */
function arrange() {
  const alone = (id) => typeof ownPlaces[id] === 'string' && ownPlaces[id] !== '';
  $('info').replaceChildren(...ARRANGE[settings.arrange].map((ids) => make('div', 'line', ...ids.filter((id) => !alone(id)).map((id) => pills[id].el))));
  for (const id of PILLS) {
    const { el } = pills[id];
    el.classList.toggle('alone', alone(id));
    put(el, alone(id) ? ownPlaces[id] : '', '', stretches[id]);
    if (alone(id)) $('hud').append(el);
  }
}

const moneyShows = () => settings.moneyWhen === 'always' || editing || performance.now() < moneyUntil;
const infoShows = () => on('info') && (settings.infoWhen === 'always' || held || editing);

function show(id, value) {
  setText(pills[id].value, value);
  const known = value !== null && value !== undefined && value !== '';
  const wanted = MONEY.includes(id) ? on('info') && moneyShows() : infoShows();
  pills[id].el.hidden = !known || !wanted || !on(id);
}

/** Show the money for a moment. */
function peekMoney() {
  moneyUntil = performance.now() + CHANGE_MS;
  clearTimeout(moneyTimer);
  moneyTimer = setTimeout(renderInfo, CHANGE_MS + 20);
}

/** What came or went, beside the amount for a moment. */
function flash(kind, change) {
  const { extra } = pills[kind];
  setText(extra, change);
  extra.className = `delta${change.startsWith('-') ? ' less' : ''}`;
  clearTimeout(changeTimers.get(kind));
  changeTimers.set(kind, setTimeout(() => setText(extra, ''), CHANGE_MS));
}

function renderMoney() {
  for (const kind of MONEY) {
    const balance = status?.money[kind];
    const before = shownMoney.get(kind);
    if (balance !== undefined && before !== undefined && before !== balance) {
      peekMoney();
      const { value } = pills[kind];
      value.classList.remove('bump');
      void value.offsetWidth; // restart the animation
      value.classList.add('bump');
      if (settings.moneyChange) flash(kind, moneyChange(before, balance, status.currency, settings.cents));
    }
    if (balance === undefined) shownMoney.delete(kind);
    else shownMoney.set(kind, balance);
  }
  for (const kind of MONEY) {
    const balance = status?.money[kind];
    show(kind, balance === undefined ? null : formatMoney(balance, status.currency, settings.cents));
    pills[kind].el.title = text[kind] ?? kind;
    pills[kind].value.classList.toggle('negative', balance?.startsWith('-') === true);
  }
}

function renderInfo() {
  if (info.logo && logo.getAttribute('src') !== info.logo) logo.src = info.logo;
  pills.logo.el.hidden = !info.logo || !infoShows() || !on('logo');
  show('server', info.name);
  show('id', info.id);
  show('online', info.online);
  show('clock', pills.clock.value.textContent);
  show('date', pills.date.value.textContent);
  const job = jobLine(status, text);
  show('job', job.label);
  setText(pills.job.extra, job.grade);
  duty.hidden = job.duty === null;
  duty.classList.toggle('on', job.duty === true);
  duty.title = (job.duty ? text.onDuty : text.offDuty) ?? '';
  show('group', status?.group);
  renderMoney();
}

function setTime(hours, minutes, day, month, year) {
  setText(pills.clock.value, clockText(hours, minutes, settings.twelve));
  setText(pills.date.value, dateText(day, month, year, settings.dateOrder));
}

function tellTime() {
  clearTimeout(clockTimer);
  if (info.clock !== 'real') {
    if (gameTime) setTime(gameTime.hours, gameTime.minutes, gameTime.day, gameTime.month, gameTime.year);
    return;
  }
  if ($('hud').hidden) return;
  const now = new Date();
  setTime(now.getHours(), now.getMinutes(), now.getDate(), now.getMonth() + 1, now.getFullYear());
  clockTimer = setTimeout(() => { tellTime(); renderInfo(); }, (60 - now.getSeconds()) * 1000 + 50);
}

// ------------------------------------------------------------ street, compass and weapon

$('strip').append(...tapeMarks().map((m) => {
  const el = make('span', m.major ? 'major' : '');
  el.style.left = `${m.at}rem`;
  el.textContent = m.text;
  return el;
}));

function renderTape(known) {
  $('compass').hidden = !(known && settings.compassStyle === 'tape' && on('compass') && place.bearing !== null);
  if ($('compass').hidden) return;
  // past north the tape starts again: no way back across the whole of it
  $('strip').classList.toggle('jump', lastBearing === null || Math.abs(place.bearing - lastBearing) > 180);
  $('strip').style.transform = `translateX(${tapeShift(place.bearing)}rem)`;
  setText($('bearing'), `${place.point ?? ''} ${place.bearing}\u00b0`.trim());
  lastBearing = place.bearing;
}

function renderPlace() {
  const known = place.on && on('location');
  const point = known && on('compass') && settings.compassStyle !== 'tape' ? place.point : '';
  const parts = {
    street: known && on('street') ? roadText(place, settings.crossing) : '',
    zone: known && on('street') ? place.zone : '',
    way: known && on('waypoint') && place.way ? `${place.way.value} ${text[place.way.unit] ?? place.way.unit}` : '',
    postal: known && on('postal') && place.postal ? `${text.postal ?? ''} ${place.postal}`.trim() : '',
    point: point && settings.compassStyle === 'degrees' ? `${point} ${place.bearing}\u00b0` : point,
  };
  for (const [id, value] of Object.entries(parts)) {
    setText($(id), value);
    $(id).hidden = !value;
  }
  $('place').hidden = !Object.values(parts).some(Boolean);
  renderTape(known);
}

function renderWeapon() {
  $('weapon').hidden = !on('weapon') || !weapon.held;
  if ($('weapon').hidden) return;
  setText($('weapon-name'), weapon.name);
  setText($('weapon-rounds'), weapon.rounds);
  $('weapon-rounds').classList.toggle('empty', weapon.empty);
  const icon = $('weapon-icon');
  icon.hidden = weapon.picture === null || !settings.weaponPicture;
  if (weapon.picture && icon.getAttribute('src') !== weapon.picture) icon.setAttribute('src', weapon.picture);
  const bar = $('weapon-condition');
  bar.hidden = weapon.condition === null || !settings.weaponCondition;
  bar.classList.toggle('worn', weapon.condition <= 50);
  bar.classList.toggle('broken', weapon.condition <= 15);
  bar.firstElementChild.style.transform = `scaleX(${(weapon.condition ?? 0) / 100})`;
}

/** The weapon without a place of its own stays on top of the speedometer. */
function settleWeapon() {
  const el = $('weapon');
  el.style.marginTop = '';
  if (el.hidden) return;
  if (!places.weapon) return stack(el, $('vehicle'));
  // on a low screen, or with more rows, the panels at the top reach it
  if (editing || String(places.weapon).charAt(0) !== 't') return;
  const by = clearBy(el.getBoundingClientRect(), $('info').getBoundingClientRect(), window.innerHeight * 0.012);
  if (by) el.style.marginTop = `${by}px`;
}
new ResizeObserver(settleWeapon).observe($('info'));
new ResizeObserver(settleWeapon).observe($('vehicle'));
new ResizeObserver(settleWeapon).observe($('weapon'));
window.addEventListener('resize', settleWeapon);

function renderAll() {
  renderInfo();
  renderPlace();
  renderWeapon();
  vehicle.render();
}

// ------------------------------------------------------------ messages

function placeAll() {
  put($('info'), places.info, '', stretches.info);
  $('info').dataset.side = String(places.info ?? '').charAt(1);
  put($('vehicle'), places.vehicle, '', stretches.vehicle);
  put($('weapon'), places.weapon, '', stretches.weapon);
  put($('place'), places.street, 'bottom left', stretches.street);
  put($('compass'), places.compass, '', stretches.compass);
  settleWeapon();
}

function setLook(m) {
  for (const [name, value] of Object.entries(lookProperties(m.look))) $('hud').style.setProperty(name, value);
  $('hud').classList.toggle('no-icons', !settings.icons);
  for (const id of PILLS) pills[id].el.classList.toggle('tint', settings.tint);
  $('weapon').classList.toggle('panel', settings.weaponPanel);
  $('place').classList.toggle('panel', settings.placeDark > 0);
  $('place').style.setProperty('--dark', settings.placeDark / 100);
  vehicle.setLook(readDial(m.dial).colour);
}

export const handlers = {
  text(m) {
    if (m.text && typeof m.text === 'object') text = m.text;
  },
  settings(m) {
    settings = readSettings(m.settings);
    places = m.places ?? {};
    ownPlaces = m.pills ?? {};
    stretches = m.stretch ?? {};
    setLook(m);
    placeAll();
    // while the layout is edited the fields make room in one move
    glide(editing ? PILLS.map((id) => pills[id].el).filter((el) => !el.classList.contains('alone')) : [], () => {
      arrange();
      tellTime();
      renderAll();
    });
  },
  status(m) {
    status = readStatus(m);
    renderInfo();
  },
  info(m) {
    info = readInfo(m);
    tellTime();
    renderInfo();
  },
  clock(m) {
    gameTime = m;
    if (info.clock !== 'game') return;
    tellTime();
    renderInfo();
  },
  place(m) {
    place = readPlace(m);
    renderPlace();
  },
  weapon(m) {
    weapon = readWeapon(m);
    renderWeapon();
  },
  vehicle: vehicle.read,
  map(m) {
    map = readMap(m);
    $('map').hidden = !map.rect || (!map.shown && !editing);
    $('map').classList.toggle('round', map.round);
    if (map.rect) Object.assign($('map').style, map.rect);
    // the street line sits on top of the map, or in the corner without one
    const street = $('place').style;
    street.setProperty('--place-bottom', map.shown ? map.top ?? '20vh' : '1.5vh');
    street.setProperty('--place-floor', map.floor ?? '0vh');
    $('place').classList.toggle('under', map.shown && map.high === true);
    street.setProperty('--place-left', map.rect?.left ?? '1.5vw');
  },
  /** The character is gone: the next one's money is no change of this one's. */
  unloaded() {
    status = null;
    shownMoney.clear();
    for (const [kind, timer] of changeTimers) {
      clearTimeout(timer);
      setText(pills[kind].extra, '');
    }
    renderInfo();
  },
  peek(m) {
    if (m.what === 'info') held = m.on === true;
    if (m.what === 'money') peekMoney();
    renderInfo();
  },
};

/** The HUD came up or went: the clock runs only while it shows. */
export function shown() {
  tellTime();
  renderInfo();
}

export function setEditing(open) {
  editing = open;
  $('map').hidden = !map.rect || (!map.shown && !editing);
  renderAll();
  settleWeapon();
}

/** The size of everything changed. */
export function resized() {
  placeAll();
  arrange();
}

/** The parts the player can move, for the editor. */
export function layout() {
  const row = scaleOf(places.info);
  return [
    { key: 'info.place', el: $('info'), group: true, show: 'show.info', hidden: !settings.info },
    ...PILLS.map((id) => ({ key: `pills.${id}.place`, el: pills[id].el, scale: row, home: 'info.place', show: `show.${id}`, hidden: !settings[id] })),
    { key: 'vehicle.place', el: $('vehicle'), show: 'show.vehicle', hidden: !settings.vehicle },
    { key: 'weapon.place', el: $('weapon'), home: 'vehicle.place', show: 'show.weapon', hidden: !settings.weapon },
    { key: 'location.place', el: $('place'), home: 'minimap.place', show: 'show.location', hidden: !settings.location },
    { key: 'compass.place', el: $('compass'), show: 'show.compass', hidden: !settings.compass },
    // the game redraws its map for each move: only when it is dropped
    { key: 'minimap.place', el: $('map'), live: false, show: 'minimap.show', hidden: map.off },
  ];
}
