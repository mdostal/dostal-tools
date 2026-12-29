// Demos for the theme-switch harvest options (story motion-catalogue-harvest-b).
// Each demo is a panel with its own theme, data-theme="light|dark", and a control ([data-thsw-toggle]) that flips
// it; play() flips it once. The theme is an attribute, not a class, so the layout around it stays the same.
// Nothing touches the DOM on import.

/** Flip the panel's theme and say so on its control (a pressed button, or a switch). */
function flipper(stage) {
  const scope = stage.querySelector('[data-theme]');
  const control = stage.querySelector('[data-thsw-toggle]');
  return () => {
    const dark = scope.dataset.theme !== 'dark';
    scope.dataset.theme = dark ? 'dark' : 'light';
    if (control.getAttribute('role') === 'switch') control.setAttribute('aria-checked', String(dark));
    else if (control.hasAttribute('aria-label')) control.setAttribute('aria-pressed', String(dark)); // an icon button keeps its name
    else {
      control.setAttribute('aria-pressed', String(dark));
      control.textContent = dark ? 'Light theme' : 'Dark theme';
    }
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

export default {
  'h-theme-wipe-320': {
    // The kit's wipe at 320 ms, on the demo's stage (the catalogue page's own dark theme for a stage).
    setup(stage, kit) {
      const button = stage.querySelector('button');
      const flip = (from) => kit.themeWipe(() => {
        const dark = stage.dataset.catTheme !== 'dark';
        stage.dataset.catTheme = dark ? 'dark' : 'light';
        button.setAttribute('aria-pressed', String(dark));
        button.textContent = dark ? 'Light theme' : 'Dark theme';
      }, { from, duration: 320 });
      button.addEventListener('click', (e) => flip(e));
      return { play: () => flip(button) };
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
