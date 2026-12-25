// SPDX-License-Identifier: Apache-2.0
// How combined parts look in the layout editor: one liquid shape around
// them all. The shapes are plain rectangles; an SVG filter melts those near
// each other together, so a part that comes close grows a neck to its
// neighbour, and one that leaves draws it out until it breaks. Only the
// outline and a light fill show: the HUD itself stays visible.

import { POP, popFrames } from 'fsx-lib/lib/pop.js';

const SVG = 'http://www.w3.org/2000/svg';
const PAD = 6; // pixels the shape reaches past its parts
const ROUND = 14;

function make(tag, attributes = {}, ...children) {
  const el = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value));
  el.append(...children);
  return el;
}

/** Blur, cut the blur at half its strength, then keep the edge and a light fill. */
function melting() {
  return make('filter', { id: 'melt', x: '-20%', y: '-20%', width: '140%', height: '140%', 'color-interpolation-filters': 'sRGB' },
    make('feGaussianBlur', { in: 'SourceAlpha', stdDeviation: 7, result: 'soft' }),
    make('feColorMatrix', { in: 'soft', values: '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 22 -9', result: 'body' }),
    make('feMorphology', { in: 'body', operator: 'erode', radius: 1.5, result: 'core' }),
    make('feComposite', { in: 'body', in2: 'core', operator: 'out', result: 'edge' }),
    make('feComponentTransfer', { in: 'body', result: 'fill' }, make('feFuncA', { type: 'linear', slope: 0.14 })),
    make('feMerge', {}, make('feMergeNode', { in: 'fill' }), make('feMergeNode', { in: 'edge' })));
}

/** `svg` covers the screen. */
export function createLiquid(svg) {
  const layer = make('g');
  svg.replaceChildren(make('defs', {}, melting()), layer);
  const drops = new Map(); // id -> { g, rects: Map }

  function drop(id) {
    const known = drops.get(id);
    if (known) return known;
    const made = { g: make('g', { class: 'drop', filter: 'url(#melt)' }), rects: new Map() };
    layer.append(made.g);
    drops.set(id, made);
    return made;
  }

  return {
    /** The shapes now: `[{ id, parts: [{ id, rect, held }] }]`. */
    draw(shapes) {
      const seen = new Set(shapes.map((s) => s.id));
      for (const [id, { g }] of drops) {
        if (seen.has(id)) continue;
        g.remove();
        drops.delete(id);
      }
      for (const shape of shapes) {
        const { g, rects } = drop(shape.id);
        const here = new Set(shape.parts.map((p) => p.id));
        for (const [id, el] of rects) {
          if (here.has(id)) continue;
          el.remove();
          rects.delete(id);
        }
        for (const { id, rect, held } of shape.parts) {
          let el = rects.get(id);
          if (!el) {
            el = make('rect', { rx: ROUND, ry: ROUND });
            rects.set(id, el);
            g.append(el);
          }
          el.classList.toggle('held', held === true);
          Object.assign(el.style, { x: `${rect.x - PAD}px`, y: `${rect.y - PAD}px`, width: `${rect.w + 2 * PAD}px`, height: `${rect.h + 2 * PAD}px` });
        }
      }
    },
    /** The shapes that hold any of `ids` pop: out of one, or into one. */
    pop(ids, out) {
      for (const { rects } of drops.values()) {
        for (const [id, el] of rects) {
          if (ids.includes(id)) el.animate(popFrames(out), POP);
        }
      }
    },
    clear() {
      for (const { g } of drops.values()) g.remove();
      drops.clear();
    },
  };
}
