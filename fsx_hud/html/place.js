// SPDX-License-Identifier: Apache-2.0

// Puts an element where its place setting says, times the size the player
// gave everything (look.size).

import { applyPlace } from 'fsx-lib/layout.js';
import { parsePlace, placeCss } from 'fsx-lib/lib/place.js';

let size = 1;
export const setSize = (value) => { size = Number.isFinite(value) && value >= 0.5 && value <= 2 ? value : 1; };

const stretchOf = (value) => (Number.isFinite(value) && value >= 0.4 && value <= 2.5 ? value : 1);

/**
 * `home` is the corner an element without a place grows from, such as
 * "bottom left". `stretch` is the width compared with the height, for an
 * element with a place.
 */
export function put(el, place, home = '', stretch = 1) {
  const p = parsePlace(place);
  applyPlace(el, place);
  if (p) el.style.transform = `${placeCss({ ...p, scale: p.scale * size }).transform} scaleX(${stretchOf(stretch)})`;
  else if (home && size !== 1) Object.assign(el.style, { transformOrigin: home, transform: `scale(${size})` });
}

/** Put `el` on top of `other`, below it when there is no room, and in its
    corner of the screen while it is hidden. */
export function stack(el, other) {
  const box = other.getBoundingClientRect();
  const [w, h] = [window.innerWidth, window.innerHeight];
  const gap = h * 0.012;
  const tall = el.offsetHeight * size;
  const shown = box.width > 0;
  const left = shown && box.left + box.right < w;
  const above = !shown || box.top - gap - tall > 0;
  Object.assign(el.style, {
    left: left ? `${box.left}px` : 'auto',
    right: left ? 'auto' : `${shown ? w - box.right : w * 0.015}px`,
    top: above ? 'auto' : `${box.bottom + gap}px`,
    bottom: above ? `${shown ? h - box.top + gap : h * 0.025}px` : 'auto',
    transformOrigin: `${above ? 'bottom' : 'top'} ${left ? 'left' : 'right'}`,
    transform: size === 1 ? '' : `scale(${size})`,
  });
}

export const scaleOf = (place) => parsePlace(place)?.scale ?? 1;
