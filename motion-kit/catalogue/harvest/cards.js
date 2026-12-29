// Demos for the harvested card options that follow the pointer (story motion-catalogue-harvest-a).
// Both run only for a mouse, where a fine pointer can hover and motion is not reduced; touch, pen and
// keyboard get the CSS twin. Nothing here touches the DOM when the module is imported.

const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce';

/** Lean a card toward the pointer, at most `max` degrees, with a glare where the pointer is. */
function tilt(card, max = 6) {
  const props = ['--hc-tilt-x', '--hc-tilt-y', '--hc-glare-x', '--hc-glare-y'];
  const leave = () => {
    delete card.dataset.hcTilting;
    for (const p of props) card.style.removeProperty(p);
  };
  const move = (e) => {
    if (e.pointerType !== 'mouse') return;
    if (!fine() || reduced()) return leave();
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    card.dataset.hcTilting = '';
    card.style.setProperty('--hc-tilt-y', `${(x * 2 * max).toFixed(2)}deg`);
    card.style.setProperty('--hc-tilt-x', `${(-y * 2 * max).toFixed(2)}deg`);
    card.style.setProperty('--hc-glare-x', `${((x + 0.5) * 100).toFixed(1)}%`);
    card.style.setProperty('--hc-glare-y', `${((y + 0.5) * 100).toFixed(1)}%`);
  };
  card.addEventListener('pointermove', move);
  card.addEventListener('pointerleave', leave);
  card.addEventListener('pointercancel', leave);
}

/** Draw a card up to `max` px (in any direction) toward the pointer; its shadow falls the other way. */
function magnet(card, max = 4) {
  const leave = () => {
    card.style.removeProperty('transform');
    card.style.removeProperty('box-shadow');
  };
  const move = (e) => {
    if (e.pointerType !== 'mouse') return;
    if (!fine() || reduced()) return leave();
    const r = card.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    let y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    const dx = Math.trunc(x * max * 10) / 10;
    const dy = Math.trunc(y * max * 10) / 10;
    card.style.transform = `translate(${dx}px, ${dy}px)`;
    card.style.boxShadow = `${-dx * 2}px ${10 - dy * 2}px 22px -12px rgb(0 0 0 / 0.35)`;
  };
  card.addEventListener('pointermove', move);
  card.addEventListener('pointerleave', leave);
  card.addEventListener('pointercancel', leave);
}

export default {
  'h-cards-tilt': {
    setup(stage) {
      const card = stage.querySelector('.hc-tilt');
      if (card) tilt(card);
    },
  },
  'h-cards-magnetic': {
    setup(stage) {
      const card = stage.querySelector('.hc-magnet');
      if (card) magnet(card);
    },
  },
};
