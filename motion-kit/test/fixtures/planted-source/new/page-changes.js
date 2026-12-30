// The planted page changes' head() hooks (test/catalogue-planted.test.mjs), each acting only for its own option: on
// the catalogue when the link goes to its next page, on catalogue-next.html when html[data-cat-option] is its id.
//  - planted-pages-lost-type adds its type plx-lost at pageswap and forgets it at pagereveal.
//  - planted-pages-hidden-end puts plx-hide-start (opacity 0) on the next page's main and takes it off only when
//    the transition runs: under reduced motion it skips the transition and leaves main hidden.

const nextOf = (id, url) => {
  if (!url) return false;
  const u = new URL(url, location.href);
  return /\/catalogue-next\.html$/.test(u.pathname) && u.searchParams.get('option') === id;
};

function navigation(id, type, kit, { reveal = true, hideUntilIn = false }) {
  if (!('onpagereveal' in window)) return;
  const onNext = document.documentElement.dataset.catOption === id;
  const main = document.querySelector('main');
  if (onNext && main) main.classList.add(`${type}-page`, ...(hideUntilIn ? ['plx-hide-start'] : []));
  const take = (vt) => {
    vt.ready.catch(() => {});
    if (kit.reducedMotion()) return void vt.skipTransition();
    vt.types.add(type);
    if (onNext) main?.classList.remove('plx-hide-start');
  };
  addEventListener('pageswap', (e) => {
    if (e.viewTransition && (onNext || nextOf(id, e.activation?.entry?.url))) take(e.viewTransition);
  });
  addEventListener('pagereveal', (e) => {
    if (!reveal) return; // planted-pages-lost-type: the type is never added on the new page
    if (e.viewTransition && (onNext || nextOf(id, globalThis.navigation?.activation?.from?.url))) take(e.viewTransition);
  });
}

export default {
  'planted-pages-lost-type': { head: (kit) => navigation('planted-pages-lost-type', 'plx-lost', kit, { reveal: false }) },
  'planted-pages-hidden-end': { head: (kit) => navigation('planted-pages-hidden-end', 'plx-hide', kit, { hideUntilIn: true }) },
};
