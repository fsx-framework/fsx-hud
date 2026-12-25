// SPDX-License-Identifier: Apache-2.0

// The page of the whole package. Messages from the client scripts go to the
// part they belong to; this file keeps what all share:
//   { fsx: 1, type: 'visible', on }
//   { fsx: 1, type: 'parts', display, needs, scale }   what runs, and the size of everything
//   { fsx: 1, type: 'cinema', on, size }               black bars
// The HUD takes no pointer and no focus. Messages arrive only when a value
// changed, and nothing runs while the HUD is hidden.

import 'fsx-lib/theme.js';
import { watchLayout } from 'fsx-lib/layout.js';
import { listen, post } from 'fsx-lib/lib/nui.js';
import { setSize } from './place.js';
import * as display from './hud/page.js';
import * as needs from './needs/page.js';
import * as menu from './menu/page.js';

const $ = (id) => document.getElementById(id);
const bars = $('bars');
let visible = false;
let runs = { display: false, needs: false };

function show() {
  $('hud').hidden = !visible || !runs.display;
  display.shown();
  needs.setVisible(visible && runs.needs);
}

const own = {
  visible(m) {
    visible = m.on === true;
    show();
  },
  parts(m) {
    runs = { display: m.display === true, needs: m.needs === true };
    setSize(m.scale);
    display.resized();
    needs.resized();
    show();
  },
  cinema(m) {
    bars.style.setProperty('--bar', `${Number.isFinite(m.size) ? m.size : 12}vh`);
    bars.classList.toggle('on', m.on === true);
  },
};

const handlers = { ...own, ...display.handlers, ...needs.handlers, ...menu.handlers };

// One list for all parts: the editor takes each answer as everything this
// page has.
watchLayout(() => [...($('hud').hidden ? [] : display.layout()), ...needs.layout()], (open) => {
  display.setEditing(open);
  needs.setEditing(open);
});

listen((m) => {
  if (Object.hasOwn(handlers, m.type)) handlers[m.type](m);
});
post('ready');
