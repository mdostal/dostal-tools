// Demos for the harvested card options that follow the pointer (story motion-catalogue-harvest-a).
// Both run only where a fine pointer can hover and motion is not reduced; touch and keyboard get the CSS
// twin. Nothing here touches the DOM when the module is imported.

const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce';

/** Lean a card toward the pointer, at most `max` degrees, with a glare where the pointer is. */
function tilt(card, max = 6) {
  const props = ['--hc-tilt-x', '--hc-tilt-y', '--hc-glare-x', '--hc-glare-y'];
  const move = (e) => {
    if (!fine() || reduced()) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    card.classList.add('hc-is-tilting');
    card.style.setProperty('--hc-tilt-y', `${(x * 2 * max).toFixed(2)}deg`);
    card.style.setProperty('--hc-tilt-x', `${(-y * 2 * max).toFixed(2)}deg`);
    card.style.setProperty('--hc-glare-x', `${((x + 0.5) * 100).toFixed(1)}%`);
    card.style.setProperty('--hc-glare-y', `${((y + 0.5) * 100).toFixed(1)}%`);
  };
  const leave = () => {
    card.classList.remove('hc-is-tilting');
    for (const p of props) card.style.removeProperty(p);
  };
  card.addEventListener('pointermove', move);
  card.addEventListener('pointerleave', leave);
}

/** Draw a card up to `max` px toward the pointer; its shadow falls the other way. */
function magnet(card, max = 4) {
  const move = (e) => {
    if (!fine() || reduced()) return;
    const r = card.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
    const y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
    const dx = Math.round(x * max * 10) / 10;
    const dy = Math.round(y * max * 10) / 10;
    card.style.transform = `translate(${dx}px, ${dy}px)`;
    card.style.boxShadow = `${-dx * 2}px ${10 - dy * 2}px 22px -12px rgb(0 0 0 / 0.35)`;
  };
  const leave = () => {
    card.style.removeProperty('transform');
    card.style.removeProperty('box-shadow');
  };
  card.addEventListener('pointermove', move);
  card.addEventListener('pointerleave', leave);
}

export default {
  'h-cards-tilt': {
    setup(stage) {
      tilt(stage.querySelector('.hc-tilt'));
    },
  },
  'h-cards-magnetic': {
    setup(stage) {
      magnet(stage.querySelector('.hc-magnet'));
    },
  },
};
