// The planted tabs' demo (test/catalogue-planted.test.mjs): the tabs pattern, with the planted fault that every
// tab stays in the Tab order (tabIndex 0).
export default {
  'planted-tabs-all-tabbable': {
    setup(stage) {
      const root = stage.querySelector('.plx-tabs');
      const all = [...root.querySelectorAll('[role="tab"]')];
      const panels = all.map((t) => document.getElementById(t.getAttribute('aria-controls')));
      let at = Math.max(0, all.findIndex((t) => t.getAttribute('aria-selected') === 'true'));
      const mark = () => {
        all.forEach((t, k) => { t.setAttribute('aria-selected', String(k === at)); t.tabIndex = 0; });
        panels.forEach((p, k) => { p.inert = k !== at; });
      };
      const select = (i, focus = false) => {
        at = (i + all.length) % all.length;
        if (focus) all[at].focus();
        mark();
      };
      all.forEach((t, k) => t.addEventListener('click', () => select(k)));
      root.querySelector('[role="tablist"]').addEventListener('keydown', (e) => {
        const k = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: all.length - 1 }[e.key];
        if (k === undefined) return;
        e.preventDefault();
        select(k, true);
      });
      mark();
      return { play: () => select(at + 1) };
    },
  },
};
