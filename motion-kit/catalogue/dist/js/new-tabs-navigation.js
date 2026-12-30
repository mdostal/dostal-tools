// Demos for the new tabs-and-navigation options (story motion-catalogue-new-a1). Generated from the same source
// text as each option's use.js: tabs() and follow() below are what a person copies. Nothing touches the DOM on import.

// Tabs (the ARIA tabs pattern): the selected tab is the only one in the Tab order; Left, Right, Home and End
// select and focus; every panel but the selected one is inert. Any number of tabs: the CSS reads the count from
// --ntn-n and the selected index from --ntn-i, both set here. onSelect(i, from, panels) runs before each switch.
function tabs(root, onSelect) {
  const list = root.querySelector('[role="tablist"]');
  const all = [...list.querySelectorAll('[role="tab"]')];
  const panels = all.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  let at = Math.max(0, all.findIndex((t) => t.getAttribute('aria-selected') === 'true'));
  const mark = () => {
    all.forEach((t, k) => { t.setAttribute('aria-selected', String(k === at)); t.tabIndex = k === at ? 0 : -1; });
    panels.forEach((p, k) => { p.inert = k !== at; });
    root.style.setProperty('--ntn-i', String(at));
  };
  root.style.setProperty('--ntn-n', String(all.length));
  mark();
  void root.offsetWidth; // start on the tab the markup selects, with no slide on load
  root.getAnimations({ subtree: true }).forEach((a) => a.finish());
  const select = (i, focus = false) => {
    i = (i + all.length) % all.length;
    if (focus) all[i].focus();
    if (i === at) return;
    const from = at;
    at = i;
    onSelect?.(i, from, panels);
    mark();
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
    const t = tabs(stage.querySelector('[role="tablist"]').parentElement, onSelect);
    return { play: t.next };
  },
});

function follow(nav) {
  const hl = nav.querySelector('.ntn-follow-hl');
  const links = [...nav.querySelectorAll(':scope > a')];
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  nav.style.setProperty('--ntn-n', String(links.length));
  const show = (i) => {
    if (!nav.hasAttribute('data-ntn-on')) {
      hl.style.transition = 'none'; // first appearance: in place, then fade in
      nav.style.setProperty('--ntn-i', String(i));
      void hl.offsetWidth;
      hl.style.transition = '';
      nav.setAttribute('data-ntn-on', '');
    } else nav.style.setProperty('--ntn-i', String(i));
  };
  const rest = () => {
    const f = links.findIndex((a) => a.matches(':focus-visible'));
    if (f >= 0) show(f); else nav.removeAttribute('data-ntn-on');
  };
  links.forEach((a, i) => {
    a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && fine.matches) show(i); });
    a.addEventListener('focus', () => { if (a.matches(':focus-visible')) show(i); });
  });
  nav.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') rest(); });
  nav.addEventListener('focusout', (e) => {
    if (!nav.contains(e.relatedTarget) && !(fine.matches && nav.matches(':hover'))) nav.removeAttribute('data-ntn-on');
  });
}

export default {
  'new-tn-indicator-slide': tabDemo(),
  'new-tn-pill-glide': tabDemo(),
  'new-tn-fade-swap': tabDemo(),
  'new-tn-underline-grow': tabDemo(),
  'new-tn-panel-rise': tabDemo(),
  'new-tn-direction-slide': tabDemo((i, from, panels) => {
    const d = i > from ? 1 : -1;
    panels[i].style.transition = 'none';
    panels[i].style.setProperty('--ntn-x', `${d * 24}px`);
    void panels[i].offsetWidth;
    panels[i].style.transition = '';
    panels[from].style.setProperty('--ntn-x', `${-d * 24}px`);
  }),
  'new-tn-clip-reveal': tabDemo(),
  'new-tn-hop-dot': {
    setup(stage) {
      const nav = stage.querySelector('.ntn-hop');
      const dot = nav.querySelector('.ntn-hop-dot');
      const t = tabs(nav, () => { dot.removeAttribute('data-ntn-hop'); void dot.offsetWidth; dot.setAttribute('data-ntn-hop', ''); });
      return { play: t.next };
    },
  },
  'new-tn-stretch': {
    setup(stage) {
      const nav = stage.querySelector('.ntn-stretch');
      const t = tabs(nav, (i, from) => nav.setAttribute('data-ntn-dir', i > from ? 'right' : 'left'));
      return { play: t.next };
    },
  },
  'new-tn-sticky-shadow': {
    setup(stage) {
      const box = stage.querySelector('.ntn-shadow');
      const update = () => box.toggleAttribute('data-ntn-scrolled', box.scrollTop > 0);
      box.addEventListener('scroll', update, { passive: true });
      update();
      // Play: scroll the text under the bar (at once, no smooth scrolling), or back to the top.
      const play = () => {
        box.scrollTop = box.scrollTop > 0 ? 0 : 96;
        update();
      };
      return { play };
    },
  },
  'new-tn-scroll-spy': {
    setup(stage) {
      const box = stage.querySelector('.ntn-spy');
      const scroller = box.querySelector('.ntn-spy-scroll');
      const links = [...box.querySelectorAll('.ntn-spy-toc a')];
      const sections = links.map((a) => document.getElementById(a.getAttribute('href').slice(1)));
      const update = () => {
        let k = 0;
        sections.forEach((s, i) => { if (s.offsetTop <= scroller.scrollTop + 8) k = i; });
        if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) k = sections.length - 1;
        links.forEach((a, i) => (i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
      };
      const go = (i) => { scroller.scrollTop = sections[i].offsetTop; update(); };
      links.forEach((a, i) => a.addEventListener('click', (e) => { e.preventDefault(); go(i); }));
      scroller.addEventListener('scroll', update, { passive: true });
      update();
      return { play: () => go(links[links.length - 1].hasAttribute('aria-current') ? 0 : links.length - 1) };
    },
  },
  'new-tn-follow-highlight': {
    setup(stage) {
      // The option's use.js, run on this demo's nav only.
      for (const nav of stage.querySelectorAll('.ntn-follow')) follow(nav);
    },
  },
};
