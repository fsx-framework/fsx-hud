// SPDX-License-Identifier: Apache-2.0

// Icons fsx_lib does not have, drawn with the same pen on the same 24-unit
// grid, and glyphOf(name), which gives either kind or a picture.

import { glyphElement } from 'fsx-lib/components/icon.js';

const NS = 'http://www.w3.org/2000/svg';
const PATHS = {
  calendar: 'M4.5 6h15v14h-15ZM4.5 10h15M8.5 3.5V7M15.5 3.5V7',
  parachute: 'M3.5 11a8.5 7.5 0 0 1 17 0ZM3.5 11 12 20.5 20.5 11M9 11l3 9.5L15 11',
  radio: 'M7.5 8.5h9v12h-9ZM9.5 8.5V3M10 12h4M10 15.5h1M13 15.5h1',
  nitro: 'M8.5 9.5a3.5 3.5 0 0 1 7 0v11h-7ZM10.5 6V3.5h3V6M13 3.5h3M8.5 13h7M8.5 17h7',
  harness: 'M8 3v7l4 3 4-3V3M12 13v8M4 17h16M10 15.5h4v3h-4Z',
  wheels: 'M12 3v9M7 12h10M7 12v2M17 12v2M7 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM17 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  mask: 'M4 7c5-2.5 11-2.5 16 0 0 7-3 12-8 13C7 19 4 14 4 7ZM7.5 11.5h3M13.5 11.5h3',
};
const ADDRESS = /^(https|nui):\/\/[^\s"'<>\\]{1,190}$/;

/** An <svg> for one of the icons above, or null. */
function drawn(name) {
  if (!Object.hasOwn(PATHS, name)) return null;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('class', 'stroke');
  path.setAttribute('d', PATHS[name]);
  svg.append(path);
  return svg;
}

/** The icon `name`: ours, one of fsx_lib, or a picture for an address. Null when there is none. */
export function glyphOf(name) {
  if (typeof name !== 'string') return null;
  if (ADDRESS.test(name)) {
    const img = document.createElement('img');
    img.alt = '';
    img.src = name;
    return img;
  }
  return drawn(name) ?? glyphElement(name);
}
