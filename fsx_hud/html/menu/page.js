// SPDX-License-Identifier: Apache-2.0
// The settings menu. Messages from modules/settings/client.lua:
//   menuOpen { packages, text, look, at }   menuClose
//   rects    { resource, elements }         for Edit Mode
// It posts `choose` ({ resource, key, value }, without a value to reset, or
// { resource, all: true }), `edit` ({ on }), `pop` ({ parts, out }), `copy`
// ({ text }) and `menuClosed`. The package checks every choice; the page
// shows what it answers. Text goes in with textContent only.

import 'fsx-lib/components/select.js';
import { idleBecause } from './effect.js';
import { h } from 'fsx-lib/components/base.js';
import { glyphElement } from 'fsx-lib/components/icon.js';
import { post } from 'fsx-lib/lib/nui.js';
import { createEditor } from './editor.js';
import { createHistory } from './history.js';
import { codeChanges, LOOK_IDS, lookChanges, readCode, shareCode } from './looks.js';
import { changedCount, differences, findSetting, numberText, places, readColour, readLeft, readLook, readPackage, readPackages, replacePackage, sections, sideBySide } from './settings.js';

const $ = (id) => document.getElementById(id);
const SWATCHES = ['#d0103a', '#f97316', '#facc15', '#84cc16', '#22d3ee', '#3b82f6', '#a855f7', '#ec4899', '#f5f5f6'];
const RESET_MS = 3000;
const LOOKS = 'looks'; // the tab with the ready-made looks

let packages = [];
let text = {};
let tab = null;
let resetArmed = null;
let look = readLook(null);
let scrolled = 0; // how far the list was scrolled when Edit Mode hid it

const say = (message, bad = false) => {
  $('saved').textContent = message ?? '';
  $('saved').classList.toggle('bad', bad);
};

/** Ask the package for a change. True when it took it. */
async function choose(resource, change) {
  const answer = await post('choose', { resource, ...change });
  const next = answer.ok ? readPackage(answer.package) : null;
  if (next) packages = replacePackage(packages, next);
  return next !== null || answer.ok === true;
}

async function change(resource, body) {
  const done = await choose(resource, body);
  render();
  say(done ? text.saved : text.notSaved, !done);
}

// ------------------------------------------------------------ one setting

function control(p, s) {
  const set = (value) => change(p.name, { key: s.key, value });
  if (s.type === 'boolean') {
    const el = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': s.value === true ? 'true' : 'false', 'aria-label': s.label });
    el.addEventListener('click', () => set(s.value !== true));
    return el;
  }
  if (s.type === 'select') {
    const el = h('fsx-select', { variant: sideBySide(s.options) ? 'segmented' : 'list', value: s.value });
    el.options = s.options;
    el.addEventListener('change', (e) => { if (e.detail?.value !== undefined) set(e.detail.value); });
    return el;
  }
  if (s.type === 'number') {
    const range = h('input', { type: 'range', min: s.min, max: s.max, step: s.step, 'aria-label': s.label });
    range.value = String(s.value);
    const out = h('output', {}, [numberText(s.value, s.unit)]);
    range.addEventListener('input', () => { out.textContent = numberText(Number(range.value), s.unit); });
    range.addEventListener('change', () => set(Number(range.value)));
    return h('div', { class: 'range' }, [range, out]);
  }
  const field = h('input', { class: 'field', type: 'text', maxlength: s.type === 'colour' ? 7 : s.max, spellcheck: 'false', 'aria-label': s.label });
  field.value = String(s.value ?? '');
  field.addEventListener('change', () => {
    const value = s.type !== 'colour' ? field.value : s.auto && field.value.trim() === '' ? '' : readColour(field.value);
    if (value === null) {
      field.value = String(s.value);
      say(text.badColour, true);
    }
    else if (value !== s.value) set(value);
  });
  if (s.type === 'text') return field;
  const swatches = (s.auto ? ['', ...SWATCHES] : SWATCHES).map((c) => {
    const b = h('button', { type: 'button', class: `swatch${c === s.value ? ' on' : ''}${c ? '' : ' accent'}`, 'aria-label': c || text.accent, title: c || text.accent });
    if (c) b.style.background = c;
    b.addEventListener('click', () => set(c));
    return b;
  });
  const dot = h('span', { class: 'dot' });
  dot.style.background = readColour(s.value) ?? (s.auto ? 'var(--fsx-color-accent)' : 'transparent');
  return h('div', { class: 'colour' }, [h('div', { class: 'swatches' }, swatches), h('div', { class: 'hex' }, [dot, field])]);
}

/** Why a setting does nothing now. */
function reason(other) {
  const value = other.type === 'boolean' ? text.off : other.options.find((o) => o.value === other.value)?.label;
  return String(text.idle ?? '').replace('{name}', () => other.label).replace('{value}', () => value ?? '');
}

function row(p, s) {
  const reset = s.changed ? h('button', { type: 'button', class: 'quiet small' }, [text.reset]) : null;
  reset?.addEventListener('click', () => change(p.name, { key: s.key }));
  const why = idleBecause(p, s);
  return h('div', { class: `setting ${s.type}${why ? ' idle' : ''}`, 'data-id': `${p.name} ${s.key}` }, [
    h('div', { class: 'what' }, [
      h('div', { class: 'name' }, [h('span', {}, [s.label]), reset]),
      s.help ? h('p', { class: 'muted small' }, [s.help]) : null,
      why ? h('p', { class: 'why small' }, [reason(why)]) : null,
    ]),
    control(p, s),
  ]);
}

// ------------------------------------------------------------ the menu

const hasLooks = () => (look.looks || look.share) && packages.some((p) => p.name === 'fsx_hud');

/** Open a section; a search ends with it. */
function go(id) {
  tab = id;
  $('search').value = '';
  say('');
  render(true);
}

function renderTabs(shown, searching) {
  const nodes = [];
  let owner = null;
  if (hasLooks() && !searching) {
    const b = h('button', { type: 'button', class: tab === LOOKS ? 'on' : null }, [text.looks]);
    b.addEventListener('click', () => go(LOOKS));
    nodes.push(b);
  }
  for (const s of shown) {
    if (s.pack.name !== owner) {
      owner = s.pack.name;
      nodes.push(h('p', { class: 'owner' }, [s.pack.label]));
    }
    const b = h('button', { type: 'button', class: !searching && s.id === tab ? 'on' : null }, [s.label]);
    b.addEventListener('click', () => go(s.id));
    nodes.push(b);
  }
  $('tabs').replaceChildren(...nodes);
}

/** Take several changes, one after another; true when all were taken. */
async function takeAll(changes) {
  let all = true;
  for (const { resource, key, value } of changes) all = await choose(resource, { key, value }) && all;
  render();
  return all;
}

async function useCode(value) {
  const choices = readCode(value);
  if (!choices) return say(text.badCode, true);
  const { changes, left } = codeChanges(choices, packages);
  const all = await takeAll(changes);
  return say(all && left === 0 ? text.used : text.partly);
}

/** The ready-made looks and the codes. */
function looksPage() {
  const nodes = [];
  if (look.looks) {
    const cards = LOOK_IDS.map((id) => {
      const current = lookChanges(id, packages).length === 0;
      const b = h('button', { type: 'button', class: current ? 'look on' : 'look' }, [text[`look.${id}`]]);
      b.addEventListener('click', async () => say(await takeAll(lookChanges(id, packages)) ? text.saved : text.partly));
      return b;
    });
    nodes.push(h('section', {}, [h('h2', {}, [text.looks]), h('p', { class: 'muted' }, [text.looksHelp]), h('div', { class: 'looks' }, cards)]));
  }
  if (look.share) {
    const copy = h('button', { type: 'button', class: 'quiet' }, [text.copy]);
    copy.disabled = shareCode(packages) === '';
    copy.addEventListener('click', async () => {
      const done = await post('copy', { text: shareCode(packages) });
      say(done.ok ? text.copied : text.notSaved, !done.ok);
    });
    const field = h('input', { class: 'field', type: 'text', spellcheck: 'false', autocomplete: 'off', placeholder: text.paste, 'aria-label': text.paste });
    const use = h('button', { type: 'button', class: 'quiet' }, [text.use]);
    use.addEventListener('click', () => useCode(field.value));
    nodes.push(h('section', {}, [h('h2', {}, [text.share]), h('p', { class: 'muted' }, [text.shareHelp]), h('div', { class: 'code' }, [copy, field, use])]));
  }
  return nodes;
}

const controls = (el) => [...el.querySelectorAll('button, input, fsx-select')];

/** The control that has the keyboard, counted from the end of its setting: "Reset" comes and goes before it. */
function focused() {
  const setting = document.activeElement?.closest('.setting');
  if (!setting) return null;
  const all = controls(setting);
  return { id: setting.dataset.id, back: all.length - all.indexOf(document.activeElement) };
}

function refocus(was) {
  const setting = was && [...$('body').querySelectorAll('.setting')].find((x) => x.dataset.id === was.id);
  if (setting) controls(setting).at(-was.back)?.focus({ preventScroll: true });
}

function render(top = false) {
  const was = focused();
  const query = $('search').value;
  const searching = query.trim() !== '';
  const shown = sections(packages, query);
  // a search leaves the open section alone, to come back to
  if (!searching && !shown.some((s) => s.id === tab) && !(tab === LOOKS && hasLooks())) tab = shown[0]?.id ?? null;
  renderTabs(shown, searching);
  // a search shows every match, a tab its own section
  const open = searching ? shown : shown.filter((s) => s.id === tab);
  const body = $('body');
  const at = body.scrollTop;
  if (tab === LOOKS && !searching) body.replaceChildren(...looksPage());
  else {
    body.replaceChildren(...(open.length
      ? open.map((s) => h('section', {}, [h('h2', {}, [s.label]), ...s.settings.map((x) => row(s.pack, x))]))
      : [h('p', { class: 'muted' }, [packages.length ? text.none : text.empty])]));
  }
  body.scrollTop = top ? 0 : at;
  refocus(was);
  $('reset-all').hidden = !packages.some((p) => changedCount(p) > 0);
  $('edit').hidden = !look.editor || places(packages).length === 0;
}

function disarm() {
  clearTimeout(resetArmed);
  resetArmed = null;
  $('reset-all').textContent = text.resetAll;
}

// ------------------------------------------------------------ the editor

const SWITCHES = [['snap', 'editSnap'], ['safe', 'editSafe'], ['zones', 'editZones']];
const view = { snap: true, safe: true, zones: false, overlap: 25, rows: 54, pop: true }; // the owner's values come with 'open'
const history = createHistory();
let before = []; // the packages as they were when the editor opened

const editor = createEditor({
  boxes: $('boxes'), liquid: $('liquid'), guideX: $('guide-x'), guideY: $('guide-y'), view,
  words: () => text,
  find: (resource, key) => findSetting(packages, resource, key),
  choose: (resource, key, value) => choose(resource, { key, value }),
  popped: (parts, out) => {
    const by = {};
    for (const { resource, key } of parts) by[resource] = [...(by[resource] ?? []), key];
    post('pop', { parts: by, out });
  },
  changed: (changes, merge) => {
    history.add(changes, merge);
    renderTools();
  },
});

function renderTools() {
  const can = history.can();
  $('undo').disabled = !can.undo;
  $('redo').disabled = !can.redo;
  for (const [key] of SWITCHES) $(`switch-${key}`)?.setAttribute('aria-checked', String(view[key]));
  $('safe').hidden = !view.safe;
  $('zones').hidden = !view.zones;
}

function buildTools() {
  $('edit-switches').replaceChildren(...SWITCHES.map(([key, word]) => {
    const el = h('button', { type: 'button', class: 'switch', role: 'switch', id: `switch-${key}`, 'aria-label': text[word] });
    el.addEventListener('click', () => {
      view[key] = !view[key];
      renderTools();
    });
    return h('label', {}, [h('span', {}, [text[word]]), el]);
  }));
}

/** The grid, a line of it through the middle of the screen. */
function drawGrid() {
  const size = editor.grid();
  $('grid').style.backgroundSize = `${size}px ${size}px`;
  $('grid').style.backgroundPosition = `${(window.innerWidth / 2) % size}px ${(window.innerHeight / 2) % size}px`;
}

function edit(on) {
  editor.clear();
  history.clear();
  if (on) {
    before = packages;
    buildTools();
    renderTools();
    drawGrid();
  }
  if (on) scrolled = $('body').scrollTop;
  $('editor').hidden = !on;
  $('panel').hidden = on;
  post('edit', { on });
  if (!on) {
    render();
    $('body').scrollTop = scrolled;
  }
}

/** Store several settings, one after another. */
async function apply(changes) {
  editor.follow();
  for (const { resource, key, value } of changes) await choose(resource, { key, value });
  renderTools();
}

async function resetLayout() {
  const changes = places(packages).filter((x) => x.changed).map(({ resource, key }) => ({ resource, key, value: undefined }));
  history.add(changes.map((c) => ({ ...c, before: findSetting(packages, c.resource, c.key).value, after: undefined })));
  await apply(changes);
}

async function discard() {
  await apply(differences(before, packages));
  edit(false);
}

/** The editor's panel moves by its heading, out of the way of what it covers. */
function dragTools(event) {
  if (event.button !== 0) return;
  const box = $('tools').getBoundingClientRect();
  const from = { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 };
  const move = (e) => Object.assign($('tools').style, { left: `${e.clientX - from.x}px`, top: `${e.clientY - from.y}px` });
  const stop = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', stop);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', stop);
}

/** Tell where the player leaves the menu, to open it there next time. */
function leave() {
  if ($('panel').hidden && $('editor').hidden) return;
  const scroll = Math.round($('panel').hidden ? scrolled : $('body').scrollTop);
  post('menuLeft', { tab: tab ?? '', scroll, search: $('search').value });
}

function close() {
  leave();
  $('panel').hidden = true;
  post('menuClosed');
}

$('close').append(glyphElement('close'));
$('close').addEventListener('click', close);
$('search').addEventListener('input', () => { say(''); render(true); });
$('edit').addEventListener('click', () => edit(true));
$('edit-done').addEventListener('click', () => edit(false));
$('edit-reset').addEventListener('click', resetLayout);
$('edit-discard').addEventListener('click', discard);
$('undo').addEventListener('click', () => apply(history.undo()));
$('redo').addEventListener('click', () => apply(history.redo()));
$('tools-head').addEventListener('pointerdown', dragTools);
window.addEventListener('resize', drawGrid);
$('reset-all').addEventListener('click', async () => {
  if (resetArmed === null) {
    $('reset-all').textContent = text.resetAsk;
    resetArmed = setTimeout(disarm, RESET_MS);
    return;
  }
  disarm();
  let done = true;
  for (const p of packages.filter((x) => changedCount(x) > 0)) done = await choose(p.name, { all: true }) && done;
  render();
  say(done ? text.saved : text.notSaved, !done);
});
window.addEventListener('keydown', (e) => {
  if (!$('editor').hidden && e.ctrlKey && ['z', 'y'].includes(e.key.toLowerCase())) {
    e.preventDefault();
    apply(e.key.toLowerCase() === 'y' || e.shiftKey ? history.redo() : history.undo());
    return;
  }
  if (e.key !== 'Escape') return;
  if (!$('editor').hidden) edit(false);
  else if (!$('panel').hidden) close();
});

export const handlers = {
  menuOpen(m) {
    text = m.text ?? {};
    look = readLook(m.look);
    Object.assign(view, look.view);
    packages = readPackages(m.packages);
    $('title').textContent = look.title || text.title;
    $('close').setAttribute('aria-label', text.close);
    for (const [id, word] of [['hint', 'hint'], ['edit', 'edit'], ['edit-title', 'editTitle'], ['edit-help', 'editHelp'], ['edit-reset', 'editReset'], ['edit-discard', 'editDiscard'], ['edit-done', 'editDone'], ['undo', 'undo'], ['redo', 'redo']]) {
      $(id).textContent = text[word];
    }
    $('search').placeholder = text.search;
    const wanted = m.at ? sections(packages).find((s) => s.pack.name === m.at)?.id : null;
    const left = readLeft(wanted ? null : m.left);
    tab = wanted ?? (left.tab || (hasLooks() ? LOOKS : null));
    $('search').value = left.search;
    disarm();
    say('');
    $('editor').hidden = true;
    $('panel').hidden = false;
    render(true);
    $('body').scrollTop = left.scroll;
  },
  menuClose() {
    leave();
    editor.clear();
    $('editor').hidden = true;
    $('panel').hidden = true;
  },
  rects(m) {
    if (!$('editor').hidden) editor.rects(m.resource, m.elements);
  },
};
