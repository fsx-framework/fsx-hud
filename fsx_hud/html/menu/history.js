// SPDX-License-Identifier: Apache-2.0
// Undo and redo for the layout editor. A step is a list of changes,
// `{ resource, key, before, after }`; an undefined value is "not chosen":
// the server's own. Pure: no DOM.

const MERGE_MS = 800; // key presses this close are one step
const MAX_STEPS = 100;

const id = (c) => `${c.resource} ${c.key}`;
const same = (a, b) => a.length === b.length && a.every((c, i) => id(c) === id(b[i]));

export function createHistory(now = () => Date.now()) {
  let done = [];
  let undone = [];
  return {
    /** Keep a step; with `merge`, as one with the last when it changed the same settings just now. */
    add(changes, merge = false) {
      const real = changes.filter((c) => c.before !== c.after);
      if (real.length === 0) return;
      const last = done.at(-1);
      const at = now();
      if (merge && last?.merge && at - last.at < MERGE_MS && same(last.changes, real)) {
        done = [...done.slice(0, -1), { merge, at, changes: real.map((c, i) => ({ ...c, before: last.changes[i].before })) }];
      } else {
        done = [...done, { merge, at, changes: real }].slice(-MAX_STEPS);
      }
      undone = [];
    },
    /** The settings to store for one step back: `[{ resource, key, value }]`, empty when there is none. */
    undo() {
      const step = done.at(-1);
      if (!step) return [];
      done = done.slice(0, -1);
      undone = [...undone, step];
      return step.changes.map(({ resource, key, before }) => ({ resource, key, value: before }));
    },
    redo() {
      const step = undone.at(-1);
      if (!step) return [];
      undone = undone.slice(0, -1);
      done = [...done, { ...step, merge: false }];
      return step.changes.map(({ resource, key, after }) => ({ resource, key, value: after }));
    },
    can: () => ({ undo: done.length > 0, redo: undone.length > 0 }),
    clear() {
      done = [];
      undone = [];
    },
  };
}
