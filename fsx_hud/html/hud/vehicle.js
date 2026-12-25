// SPDX-License-Identifier: Apache-2.0

// The speedometer, its lamps, and what only aircraft and tuned cars have.

import { DIALS } from './dials.js';
import { distanceText, inkOn, readVehicle, speedDigits } from './read.js';

const $ = (id) => document.getElementById(id);
const LEFT = 1; // bits of the indicator state
const RIGHT = 2;

const lamp = (id, lit) => $(id).classList.toggle('on', lit);

function setText(el, value) {
  const v = String(value ?? '');
  if (el.textContent !== v) el.textContent = v;
}

/** `settings()`, `words()` and `on(key)` are the page's own at the time. */
export function createVehicle({ settings, words, on }) {
  let vehicle = readVehicle(null);
  let dial = null; // the style on the page: { style, root, set }

  function lamps() {
    const { signals } = vehicle;
    lamp('hazard', signals === (LEFT | RIGHT));
    lamp('signal-left', (signals & LEFT) !== 0);
    lamp('signal-right', (signals & RIGHT) !== 0);
    lamp('high', vehicle.high);
    lamp('low', vehicle.low && !vehicle.high);
    $('cruise').hidden = vehicle.cruise === null;
    lamp('cruise', vehicle.cruise === true);
    $('harness').hidden = !vehicle.harness;
    $('belt').hidden = vehicle.seatbelt === null || vehicle.harness;
    $('belt').classList.toggle('bad', vehicle.seatbelt === false);
    $('wheels').hidden = vehicle.wheels === null;
    lamp('wheels', vehicle.wheels === true);
    $('locked').hidden = !vehicle.locked;
    $('lamps').hidden = !settings().lamps || vehicle.kind === 'bicycle' || vehicle.kind === 'train';
  }

  function extras() {
    const flies = vehicle.altitude !== null;
    $('flight').hidden = !flies;
    if (flies) {
      const text = words();
      setText($('altitude-word'), text.altitude);
      setText($('altitude'), `${vehicle.altitude} ${text[settings().altitude] ?? settings().altitude}`);
      setText($('heading-word'), text.heading);
      setText($('heading'), `${vehicle.bearing ?? 0}\u00b0`);
    }
    $('nitro').hidden = vehicle.nitro === null;
    $('nitro-level').style.transform = `scaleX(${(vehicle.nitro ?? 0) / 100})`;
  }

  function render() {
    $('vehicle').hidden = !on('vehicle') || !vehicle.inside;
    if ($('vehicle').hidden || !dial) return;
    const text = words();
    const s = settings();
    dial.set({
      speed: speedDigits(vehicle.speed), unit: text[vehicle.unit] ?? vehicle.unit, gear: vehicle.gear, dial: vehicle.dial, rpm: vehicle.running ? vehicle.rpm : 0,
      fuel: vehicle.fuel, electric: vehicle.electric, engine: vehicle.kind === 'bicycle' ? null : vehicle.engine, running: vehicle.running,
      lowFuel: vehicle.fuel !== null && vehicle.fuel <= s.lowFuel, badEngine: vehicle.engine <= s.badEngine,
      distance: s.distance ? distanceText(vehicle.distance) : '', words: { rpm: text.rpm, distance: s.unit === 'mph' ? text.mi : text.km },
    });
    lamps();
    extras();
  }

  return {
    render,
    read(m) {
      vehicle = readVehicle(m);
      render();
    },
    /** The settings changed: the dial's style, colour and panel. */
    setLook(colour) {
      const el = $('vehicle');
      for (const [name, value] of [['--dial-colour', colour], ['--dial-ink', colour && inkOn(colour)]]) {
        if (value) el.style.setProperty(name, value);
        else el.style.removeProperty(name);
      }
      el.classList.toggle('panel', settings().panel);
      if (dial?.style === settings().dial) return;
      dial = { style: settings().dial, ...DIALS[settings().dial]() };
      $('dial-slot').replaceChildren(dial.root);
    },
  };
}
