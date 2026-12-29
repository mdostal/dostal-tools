// Demos for the new tabs-and-navigation options (story motion-catalogue-new-a1).
// Nothing here touches the DOM on import. Each option's use.js is the same code, written out for copying.

/**
 * A tab list as the ARIA practices describe it: the selected tab is the only one in the Tab order; Left,
 * Right, Home and End select and focus; panels that are not selected are inert (and the CSS hides them). State
 * lives in attributes, not classes. The selected index is the
 * CSS variable --ntn-i on the root, which the options' CSS moves their indicators by.
 * `onSelect(i, from, panels)` runs before the switch (to set a direction, restart a hop...).
 */
function tabs(root, onSelect) {
  const list = root.querySelector('[role="tablist"]');
  const all = [...list.querySelectorAll('[role="tab"]')];
  const panels = all.map((t) => root.querySelector(`#${t.getAttribute('aria-controls')}`));
  let at = Math.max(0, all.findIndex((t) => t.getAttribute('aria-selected') === 'true'));
  const select = (i, focus = false) => {
    i = (i + all.length) % all.length;
    if (focus) all[i].focus();
    if (i === at) return;
    const from = at;
    at = i;
    onSelect?.(i, from, panels);
    all.forEach((t, k) => {
      t.setAttribute('aria-selected', String(k === i));
      t.tabIndex = k === i ? 0 : -1;
    });
    panels.forEach((p, k) => {
      p.inert = k !== i;
    });
    root.style.setProperty('--ntn-i', String(i));
  };
  all.forEach((t, k) => t.addEventListener('click', () => select(k)));
  list.addEventListener('keydown', (e) => {
    const k = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (k === undefined) return;
    e.preventDefault();
    select(k, true);
  });
  return { select, next: () => select(at + 1) };
}

/** A tab demo whose Play selects the next tab. */
const tabDemo = (onSelect) => ({
  setup(stage) {
    const t = tabs(stage.querySelector('[data-ntn-tabs]'), onSelect);
    return { play: t.next };
  },
});

/** Restart the CSS animation an attribute starts. */
function restart(el, attr) {
  el.removeAttribute(attr);
  void el.offsetWidth;
  el.setAttribute(attr, '');
}

export default {
  'new-tn-indicator-slide': tabDemo(),
  'new-tn-pill-glide': tabDemo(),
  'new-tn-fade-swap': tabDemo(),
  'new-tn-underline-grow': tabDemo(),
  'new-tn-panel-rise': tabDemo(),
  'new-tn-clip-reveal': tabDemo(),
  'new-tn-direction-slide': tabDemo((i, from, panels) => {
    // The new panel comes in from the side of the tab that was chosen; the old one leaves the other way.
    const d = i > from ? 1 : -1;
    const next = panels[i];
    next.style.transition = 'none';
    next.style.setProperty('--ntn-x', `${d * 24}px`);
    void next.offsetWidth;
    next.style.transition = '';
    panels[from].style.setProperty('--ntn-x', `${-d * 24}px`);
  }),
  'new-tn-hop-dot': {
    setup(stage) {
      const root = stage.querySelector('[data-ntn-tabs]');
      const dot = root.querySelector('.ntn-dot');
      const t = tabs(root, () => restart(dot, 'data-ntn-hop'));
      return { play: t.next };
    },
  },
  'new-tn-stretch': {
    setup(stage) {
      const root = stage.querySelector('[data-ntn-tabs]');
      // The leading edge moves first: which edge leads depends on the direction.
      const t = tabs(root, (i, from) => root.setAttribute('data-ntn-dir', i > from ? 'right' : 'left'));
      return { play: t.next };
    },
  },
  'new-tn-sticky-shadow': {
    setup(stage) {
      const box = stage.querySelector('.ntn-shadow');
      const scroller = box.querySelector('.ntn-scroll');
      const update = () => box.toggleAttribute('data-ntn-scrolled', scroller.scrollTop > 0);
      scroller.addEventListener('scroll', update, { passive: true });
      update();
      // Play: scroll the text under the bar (at once, no smooth scrolling), or back to the top.
      const play = () => {
        scroller.scrollTop = scroller.scrollTop > 0 ? 0 : 96;
        update();
      };
      return { play };
    },
  },
  'new-tn-scroll-spy': {
    setup(stage) {
      const box = stage.querySelector('.ntn-spy');
      const scroller = box.querySelector('.ntn-scroll');
      const links = [...box.querySelectorAll('.ntn-toc a')];
      const sections = links.map((a) => box.querySelector(a.getAttribute('href')));
      const update = () => {
        let k = 0;
        sections.forEach((s, i) => {
          if (s.offsetTop <= scroller.scrollTop + 8) k = i;
        });
        if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) k = sections.length - 1;
        links.forEach((a, i) => (i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
      };
      const go = (i) => {
        scroller.scrollTop = sections[i].offsetTop;
        update();
      };
      links.forEach((a, i) => a.addEventListener('click', (e) => {
        e.preventDefault(); // scroll the demo's own box, not the page
        go(i);
      }));
      scroller.addEventListener('scroll', update, { passive: true });
      update();
      const play = () => go(links[links.length - 1].hasAttribute('aria-current') ? 0 : links.length - 1);
      return { play };
    },
  },
  'new-tn-follow-highlight': {
    setup(stage) {
      const nav = stage.querySelector('.ntn-follow');
      const hl = nav.querySelector('.ntn-hl');
      const links = [...nav.querySelectorAll('a')];
      const fine = matchMedia('(hover: hover) and (pointer: fine)');
      const show = (i) => {
        if (!nav.hasAttribute('data-ntn-on')) {
          // First appearance: put it in place without sliding, then fade it in.
          hl.style.transition = 'none';
          nav.style.setProperty('--ntn-i', String(i));
          void hl.offsetWidth;
          hl.style.transition = '';
          nav.setAttribute('data-ntn-on', '');
        } else nav.style.setProperty('--ntn-i', String(i));
      };
      const rest = () => {
        const f = links.findIndex((a) => a.matches(':focus-visible'));
        if (f >= 0) show(f);
        else nav.removeAttribute('data-ntn-on');
      };
      links.forEach((a, i) => {
        a.addEventListener('pointerenter', (e) => {
          if (e.pointerType === 'mouse' && fine.matches) show(i);
        });
        a.addEventListener('focus', () => {
          if (a.matches(':focus-visible')) show(i);
        });
      });
      nav.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse') rest();
      });
      nav.addEventListener('focusout', (e) => {
        if (!nav.contains(e.relatedTarget) && !(fine.matches && nav.matches(':hover'))) nav.removeAttribute('data-ntn-on');
      });
    },
  },
};
