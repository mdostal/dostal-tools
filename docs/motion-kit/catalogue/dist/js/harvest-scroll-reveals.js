// Demos for the scroll-reveals harvest options (story motion-catalogue-harvest-b).
// setup(stage, kit) runs on catalogue.html. The demo's stage is the scroll container: what starts below its
// fold is hidden (class is-out) and revealed as it scrolls in; play() replays the reveal of the blocks shown.
// Nothing touches the DOM on import.

const reduced = (kit) => kit.reducedMotion();

/**
 * Reveal every `.cls` element inside `stage` as it scrolls into the stage's view. Elements already in view
 * are never hidden; under reduced motion nothing is. Each batch that enters together gets --rvl-i = 0, 1, 2…
 * (the stagger options delay by it).
 */
function reveals(stage, cls, kit) {
  const items = [...stage.querySelectorAll(`.${cls}`)];
  const io = new IntersectionObserver((entries) => {
    let i = 0;
    for (const e of entries) {
      // A quarter in view, or (a block taller than the stage) as soon as it enters.
      const tall = e.boundingClientRect.height > (e.rootBounds?.height ?? stage.clientHeight);
      if (!e.isIntersecting || (e.intersectionRatio < 0.25 && !tall)) continue;
      e.target.style.setProperty('--rvl-i', String(i++));
      e.target.classList.remove('is-out');
      io.unobserve(e.target);
    }
  }, { root: stage, threshold: [0, 0.25] });
  if (!reduced(kit)) {
    const fold = stage.getBoundingClientRect().bottom;
    for (const el of items) {
      if (el.getBoundingClientRect().top < fold) continue;
      el.classList.add('is-out');
      io.observe(el);
    }
  }
  // Replay the blocks already revealed; those still below the fold keep waiting for the scroll.
  const replay = () => {
    if (reduced(kit)) return Promise.resolve();
    const shown = items.filter((el) => !el.classList.contains('is-out'));
    shown.forEach((el, i) => {
      el.style.setProperty('--rvl-i', String(i));
      el.classList.add('is-out');
    });
    void stage.offsetWidth; // the hidden state applies at once (is-out has no transition)
    return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
      for (const el of shown) el.classList.remove('is-out');
      done();
    })));
  };
  stage.querySelector('[data-rvl-replay]')?.addEventListener('click', replay);
  return { play: replay };
}

const demo = (cls) => ({ setup: (stage, kit) => reveals(stage, cls, kit) });

export default {
  'h-reveal-fade': demo('rvl-fade'),
  'h-reveal-rise-8': demo('rvl-rise8'),
  'h-reveal-rise-20': demo('rvl-rise20'),
  'h-reveal-stagger': demo('rvl-stagger'),
  'h-reveal-settle': demo('rvl-settle'),
  'new-reveal-scale-in': demo('rvl-scale'),
  'new-reveal-blur-in': demo('rvl-blur'),
  'new-reveal-spring-pop': demo('rvl-pop'),
  'new-reveal-tilt-up': demo('rvl-tilt'),
  'new-reveal-line-draw': demo('rvl-line'),
  'new-reveal-highlight': demo('rvl-mark'),
};
