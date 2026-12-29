// Demos for the page-changes harvest options (story motion-catalogue-harvest-b).
// Each demo is a small two-page panel: its links (and the page's Play button) swap the pages inside a
// same-document View Transition with the option's type, which is what scopes the option's CSS. On a site the
// same CSS runs on a page-to-page navigation when the type is added in pageswap and pagereveal (see use.js).
// Nothing touches the DOM on import.

/** The picture morph names one picture at a time: the shown page's, then the next page's (data-pgc-picked). */
const mark = (page, on) => page.querySelector('.pgc-picture-pic')?.toggleAttribute('data-pgc-picked', on);

/** Swap the two [data-pgc-page] children of the demo, in a View Transition typed `type` and `type-forward|back`. */
function pages(stage, type, kit) {
  const [first, second] = stage.querySelectorAll('[data-pgc-page]');
  let at = first;
  const go = ({ focus = false } = {}) => {
    const next = at === first ? second : first;
    const update = () => {
      mark(at, false);
      mark(next, true);
      at.hidden = true;
      next.hidden = false;
      at = next;
      if (focus) next.querySelector('[data-pgc-go]')?.focus();
    };
    if (kit.reducedMotion() || typeof document.startViewTransition !== 'function') {
      update();
      mark(at, false);
      return Promise.resolve();
    }
    const types = [type, `${type}-${next === second ? 'forward' : 'back'}`];
    mark(at, true);
    let t;
    try {
      t = document.startViewTransition({ update, types });
    } catch {
      t = document.startViewTransition(update); // a browser without typed transitions: the default crossfade
    }
    t.ready.catch(() => {});
    t.updateCallbackDone.catch(() => {});
    return t.finished.catch(() => {}).finally(() => mark(at, false));
  };
  for (const link of stage.querySelectorAll('[data-pgc-go]')) {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      go({ focus: true });
    });
  }
  return { play: () => go() };
}

const demo = (type) => ({ setup: (stage, kit) => pages(stage, type, kit) });

export default {
  'h-pages-crossfade': demo('pgc-fade'),
  'h-pages-rise': demo('pgc-rise'),
  'h-pages-slide': demo('pgc-slide'),
  'h-pages-settle': demo('pgc-settle'),
  'h-pages-wipe': demo('pgc-wipe'),
  'h-pages-blur': demo('pgc-blur'),
  'h-pages-stagger': demo('pgc-stagger'),
  'h-pages-picture': demo('pgc-picture'),
  'new-pages-turn': demo('pgc-turn'),
};
