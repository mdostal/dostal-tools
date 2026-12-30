// Demos for the rows-lists seed options.
export default {
  'kit-drag-lift': {
    setup(stage, kit) {
      const list = stage.querySelector('[data-drag]');
      kit.dragLift(list);
      // Play: the keyboard path. Pick the first row up, move it down one place, drop it.
      const play = () => {
        const handle = list.querySelector('[data-mk-handle]');
        handle.focus();
        for (const key of [' ', 'ArrowDown', ' ']) handle.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      };
      return { play };
    },
  },
  'kit-swipe-actions': {
    setup(stage, kit) {
      const rows = [...stage.querySelectorAll('[data-swipe]')].map((row) => {
        const api = kit.swipeActions(row);
        row.querySelectorAll('.mk-swipe-actions button').forEach((b) => b.addEventListener('click', () => api.close()));
        return api;
      });
      return { play: () => rows[0].open() };
    },
  },
  'kit-delete-collapse': {
    setup(stage, kit) {
      const list = stage.querySelector('[data-del]');
      const original = list.innerHTML;
      const wire = () => list.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
        const li = b.closest('li');
        const next = li.nextElementSibling?.querySelector('button') ?? li.previousElementSibling?.querySelector('button');
        kit.deleteCollapse(li).then(() => next?.focus());
      }));
      wire();
      const play = () => {
        const first = list.querySelector('li');
        if (!first) {
          list.innerHTML = original; // all gone: put the rows back, without motion
          wire();
          return Promise.resolve();
        }
        return kit.deleteCollapse(first);
      };
      return { play };
    },
  },
};
