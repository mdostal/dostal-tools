// Demos for the new text-link options (story motion-catalogue-new-a1). Nothing here touches the DOM on import.

/** "From the pointer's side": mark the side a mouse pointer comes in and goes out (the option's use.js). */
function pointerSide(link) {
  const side = (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = link.getBoundingClientRect();
    link.dataset.ntlFrom = e.clientX < r.left + r.width / 2 ? 'left' : 'right';
  };
  link.addEventListener('pointerenter', side);
  link.addEventListener('pointerleave', side);
}

export default {
  'new-tl-pointer-side': {
    setup(stage) {
      stage.querySelectorAll('.ntl-side').forEach(pointerSide);
    },
  },
};
