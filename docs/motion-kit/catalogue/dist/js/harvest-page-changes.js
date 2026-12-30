// Demos for the page-changes harvest options (story motion-catalogue-harvest-b; page to page in
// motion-catalogue-release).
// Each demo is a small two-page panel: its links (and the page's Play button) swap the pages inside a
// same-document View Transition with the option's type, which is what scopes the option's CSS. Its last link goes
// to catalogue-next.html?option=<id>, a real page-to-page navigation: the head() hook below adds the option's
// types in pageswap and pagereveal (as its use.js does on a site) and, on the next page, puts the option's classes
// on that page's main, blocks and picture. A hook acts only for its own option: on the catalogue when the link goes
// to its next page, on the next page when html[data-cat-option] is its id. Nothing touches the DOM on import.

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

const NEXT = /\/catalogue-next\.html$/;
/** Is `url` this option's next page? */
const nextOf = (id, url) => {
  if (!url) return false;
  const u = new URL(url, location.href);
  return NEXT.test(u.pathname) && u.searchParams.get('option') === id;
};
/** A history step to an earlier entry (the browser's Back); anything else goes forward. */
const isBack = (a) => a?.navigationType === 'traverse' && a.from != null && a.entry.index < a.from.index;

/**
 * The page-to-page half of a demo. `direction` adds `<type>-forward|back` (the slide's CSS turns round on -back).
 * `mark(main)` puts the option's classes on the next page; `picture` names one picture at a time, as its use.js does.
 */
function navigation(id, type, kit, { direction = false, mark, picture = false }) {
  if (!('onpagereveal' in window)) return;
  const onNext = document.documentElement.dataset.catOption === id;
  const main = document.querySelector('main');
  if (onNext && main) mark(main);
  const typesFor = (back) => [type, ...(direction ? [`${type}-${back ? 'back' : 'forward'}`] : [])];
  // The picture to name: on the next page its big picture; on the catalogue the shown page of the demo that links there.
  const pic = (url) => (onNext
    ? main?.querySelector('.pgc-picture-pic')
    : [...document.querySelectorAll('a[href]')].find((a) => a.href === url)?.closest('.cat-panel')?.querySelector('[data-pgc-page]:not([hidden]) .pgc-picture-pic'));
  const unpick = () => document.querySelectorAll('[data-pgc-picked]').forEach((el) => el.removeAttribute('data-pgc-picked'));
  const take = (vt, back, url) => {
    vt.ready.catch(() => {}); // skipped, or the other page does not take part
    if (kit.reducedMotion()) return void vt.skipTransition();
    for (const t of typesFor(back)) vt.types.add(t);
    if (picture) {
      unpick();
      pic(url)?.setAttribute('data-pgc-picked', '');
      vt.finished.then(unpick, unpick);
    }
  };
  addEventListener('pageswap', (e) => {
    const to = e.activation?.entry?.url;
    if (e.viewTransition && (onNext || nextOf(id, to))) take(e.viewTransition, isBack(e.activation), to);
  });
  addEventListener('pagereveal', (e) => {
    const act = globalThis.navigation?.activation;
    if (e.viewTransition && (onNext || nextOf(id, act?.from?.url))) take(e.viewTransition, isBack(act), act?.from?.url);
  });
}

const page = (cls) => (main) => main.classList.add(cls);
const demo = (id, type, opts = {}) => ({
  setup: (stage, kit) => pages(stage, type, kit),
  head: (kit) => navigation(id, type, kit, { mark: page(`${type}-page`), ...opts }),
});

export default {
  'h-pages-crossfade': demo('h-pages-crossfade', 'pgc-fade'),
  'h-pages-rise': demo('h-pages-rise', 'pgc-rise'),
  'h-pages-slide': demo('h-pages-slide', 'pgc-slide', { direction: true }),
  'h-pages-settle': demo('h-pages-settle', 'pgc-settle'),
  'h-pages-wipe': demo('h-pages-wipe', 'pgc-wipe'),
  'h-pages-blur': demo('h-pages-blur', 'pgc-blur'),
  'h-pages-stagger': demo('h-pages-stagger', 'pgc-stagger', {
    mark: (main) => main.querySelectorAll('[data-cat-next-block]').forEach((b) => b.classList.add(`pgc-stagger-${b.dataset.catNextBlock}`)),
  }),
  'h-pages-picture': demo('h-pages-picture', 'pgc-picture', {
    picture: true,
    mark: (main) => {
      main.classList.add('pgc-picture-page');
      main.querySelector('[data-cat-next-picture]')?.classList.add('pgc-picture-pic');
    },
  }),
  'new-pages-turn': demo('new-pages-turn', 'pgc-turn'),
};
