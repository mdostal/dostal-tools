// Demos for the theme-switch harvest options (story motion-catalogue-harvest-b).
// Each demo is a panel with its own theme, data-theme="light|dark", and a control ([data-thsw-toggle]) that flips
// it; play() flips it once. The theme is an attribute, not a class, so the layout around it stays the same.
// Nothing touches the DOM on import.

/** Flip the panel's theme and say so on its control: a switch is checked, a button pressed; its name never changes. */
function flipper(stage) {
  const scope = stage.querySelector('[data-theme]');
  const control = stage.querySelector('[data-thsw-toggle]');
  return () => {
    const dark = scope.dataset.theme !== 'dark';
    scope.dataset.theme = dark ? 'dark' : 'light';
    if (control.getAttribute('role') === 'switch') control.setAttribute('aria-checked', String(dark));
    else control.setAttribute('aria-pressed', String(dark)); // the name stays "Dark theme"; pressed says it is on
  };
}

/** A theme switch whose motion is CSS (or `run(apply)` around the flip). */
function themed(stage, kit, run = (apply) => apply()) {
  const apply = flipper(stage);
  const go = () => run(apply, kit);
  stage.querySelector('[data-thsw-toggle]').addEventListener('click', () => go());
  return { play: go };
}

/** A same-document View Transition typed `type` around the flip (skipped under reduced motion). */
const typed = (type) => (apply, kit) => {
  if (kit.reducedMotion() || typeof document.startViewTransition !== 'function') return apply();
  let t;
  try {
    t = document.startViewTransition({ update: apply, types: [type] });
  } catch {
    t = document.startViewTransition(apply);
  }
  t.ready.catch(() => {});
  t.updateCallbackDone.catch(() => {});
  return t.finished.catch(() => {});
};

/** Where the wipe starts: the pointer, or (a key press, play()) the middle of the toggle. */
const origin = (e, el) => {
  if (e?.detail) return { x: e.clientX, y: e.clientY };
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** The circle wipe: a View Transition typed thsw-wipe whose new look grows as a circle from `x, y` in 320 ms. */
function wipe(apply, { x, y }, kit) {
  if (kit.reducedMotion() || typeof document.startViewTransition !== 'function') return apply();
  const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  let t;
  try {
    t = document.startViewTransition({ update: apply, types: ['thsw-wipe'] });
  } catch {
    return apply();
  }
  t.ready
    .then(() => document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 320, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
    ))
    .catch(() => {});
  t.updateCallbackDone.catch(() => {});
  return t.finished.catch(() => {});
}

export default {
  'h-theme-wipe-320': {
    // The 320 ms circle wipe, on the demo's stage (the catalogue page's own dark theme for a stage) and its panel.
    setup(stage, kit) {
      const button = stage.querySelector('[data-thsw-toggle]');
      const panel = stage.querySelector('[data-theme]');
      const flip = (e) => wipe(() => {
        const dark = panel.dataset.theme !== 'dark';
        panel.dataset.theme = dark ? 'dark' : 'light';
        stage.dataset.catTheme = dark ? 'dark' : 'light';
        button.setAttribute('aria-pressed', String(dark)); // the name stays "Dark theme"
      }, origin(e, button), kit);
      button.addEventListener('click', (e) => flip(e));
      return { play: () => flip(null) };
    },
  },
  'new-theme-crossfade': { setup: (stage, kit) => themed(stage, kit) },
  'new-theme-stagger': { setup: (stage, kit) => themed(stage, kit) },
  'new-theme-dip': {
    // The panel's content dims for 100 ms, the colours change, and the content comes back (140 ms).
    setup(stage, kit) {
      const scope = stage.querySelector('[data-theme]');
      return themed(stage, kit, (apply) => {
        if (kit.reducedMotion()) return apply();
        scope.toggleAttribute('data-dip', true);
        return new Promise((done) => setTimeout(() => {
          apply();
          scope.removeAttribute('data-dip');
          done();
        }, 100));
      });
    },
  },
  'new-theme-dissolve': { setup: (stage, kit) => themed(stage, kit, typed('thsw-dissolve')) },
  'new-theme-top-wipe': { setup: (stage, kit) => themed(stage, kit, typed('thsw-topwipe')) },
  'new-theme-sweep': { setup: (stage, kit) => themed(stage, kit) },
  'new-theme-icon-turn': { setup: (stage, kit) => themed(stage, kit) },
  'new-theme-knob': { setup: (stage, kit) => themed(stage, kit) },
};
