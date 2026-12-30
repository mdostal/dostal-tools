// Demos for the toggles-switches options made for the catalogue (story motion-catalogue-new-b2). MIT.
// Each demo has two real switches (<button role="switch" aria-checked>); Play flips the first.
function switches(stage) {
  const all = [...stage.querySelectorAll('[role="switch"]')];
  for (const sw of all) sw.addEventListener('click', () => sw.setAttribute('aria-checked', String(sw.getAttribute('aria-checked') !== 'true')));
  return { play: () => all[0].click() };
}

export default {
  'new-toggles-crossfade': { setup: switches },
  'new-toggles-glide': { setup: switches },
  'new-toggles-squish': { setup: switches },
  'new-toggles-fill': { setup: switches },
  'new-toggles-hop': { setup: switches },
};
