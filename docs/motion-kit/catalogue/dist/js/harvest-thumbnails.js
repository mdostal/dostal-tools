// Demo for the harvested loupe (story motion-catalogue-harvest-a). The lens follows a mouse directly;
// keyboard focus, touch and pen show it at the centre. Under reduced motion (either switch) it still follows
// the pointer, jumping there with nothing gliding or easing.
// Nothing here touches the DOM when the module is imported.

const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

/** A round lens that shows the picture under the pointer `zoom` times larger. */
function loupe(link, zoom = 2.2) {
  const img = link.querySelector('img');
  const lens = link.querySelector('.ht-loupe-lens');
  if (!img || !lens) return;
  const place = (x, y) => {
    const r = link.getBoundingClientRect();
    const half = lens.offsetWidth / 2;
    lens.style.backgroundImage = `url(${JSON.stringify(img.currentSrc || img.src)})`;
    lens.style.backgroundSize = `${r.width * zoom}px ${r.height * zoom}px`;
    lens.style.backgroundPosition = `${half - x * zoom}px ${half - y * zoom}px`;
    lens.style.transform = `translate(${Math.round(x - r.width / 2)}px, ${Math.round(y - r.height / 2)}px)`;
  };
  const centre = () => {
    const r = link.getBoundingClientRect();
    place(r.width / 2, r.height / 2);
  };
  link.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !fine()) return;
    const r = link.getBoundingClientRect();
    place(e.clientX - r.left, e.clientY - r.top);
  });
  link.addEventListener('pointerleave', centre);
  link.addEventListener('pointercancel', centre);
  link.addEventListener('focus', centre);
  if (img.complete) centre();
  else img.addEventListener('load', centre, { once: true });
}

export default {
  'h-thumbs-loupe': {
    setup(stage) {
      const link = stage.querySelector('.ht-loupe');
      if (link) loupe(link);
    },
  },
};
