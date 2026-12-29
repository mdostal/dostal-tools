// Demos for the images-viewer harvest options (story motion-catalogue-harvest-b).
// The dialog options share one small viewer: a picture link marked data-imv opens its file in a <dialog> (showModal, then the
// class is-open, so the option's CSS transition runs); Close, Esc or a press on the backdrop closes it and gives
// focus back to the link. The link stays a link: ctrl/cmd-click still opens the file.
// Nothing touches the DOM on import.

/** Wait until the dialog's transitions (and its picture's) have ended, or `ms`, whichever is first. */
const settled = (dlg, ms) => new Promise((done) => {
  const finish = () => {
    clearTimeout(t);
    dlg.removeEventListener('transitionend', end);
    done();
  };
  const end = () => {
    if (!dlg.getAnimations({ subtree: true }).some((a) => a.playState === 'running')) finish();
  };
  const t = setTimeout(finish, ms);
  dlg.addEventListener('transitionend', end);
});

/**
 * A viewer for every picture link in `stage`, built as <dialog class="{cls}">. `ms` is the longest close
 * transition; `before(dlg, link)` runs before it opens (the iris sets its centre there).
 */
function viewer(stage, cls, kit, { ms = 400, before, grip = false } = {}) {
  const links = [...stage.querySelectorAll('a[href][data-imv]')].filter((a) => a.querySelector('img'));
  const dlg = document.createElement('dialog');
  dlg.className = cls;
  dlg.setAttribute('aria-label', 'Image viewer');
  if (grip) dlg.append(Object.assign(document.createElement('span'), { className: `${cls}-grip` }));
  const img = document.createElement('img');
  const close = Object.assign(document.createElement('button'), { type: 'button', className: `${cls}-close`, textContent: '×' });
  close.setAttribute('aria-label', 'Close the viewer');
  dlg.append(img, close);
  document.body.append(dlg);
  let from = null;

  const open = (link) => {
    from = link;
    const pic = link.querySelector('img');
    img.src = link.href;
    img.alt = pic.alt;
    img.width = Number(pic.getAttribute('width')) || pic.naturalWidth;
    img.height = Number(pic.getAttribute('height')) || pic.naturalHeight;
    before?.(dlg, link);
    if (!dlg.open) dlg.showModal(); // reopened while closing: it is still open
    getComputedStyle(dlg).opacity; // the closed look applies first, so the transition runs from it
    dlg.classList.add('is-open');
    close.focus();
  };
  const shut = async () => {
    if (!dlg.open || !dlg.classList.contains('is-open')) return; // closed, or already closing
    dlg.classList.remove('is-open');
    if (!kit.reducedMotion()) await settled(dlg, ms);
    if (dlg.open && !dlg.classList.contains('is-open')) dlg.close(); // unless it was reopened meanwhile
  };
  // However it closes (Close, Esc, the backdrop, or the browser on its own), it ends closed and focus goes back.
  dlg.addEventListener('close', () => {
    dlg.classList.remove('is-open', 'is-dragging');
    dlg.style.transform = '';
    from?.focus();
  });
  for (const link of links) {
    link.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      open(link);
    });
  }
  close.addEventListener('click', shut);
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    shut();
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg && !grip) shut();
  });
  return { dlg, open, shut, play: () => open(links[0]) };
}

/** The sheet: drag it down past 80 px (or press the backdrop) to close it. */
function sheet(stage, kit) {
  const v = viewer(stage, 'imv-sheet', kit, { ms: 320, grip: true });
  const { dlg } = v;
  let y0 = null;
  let dy = 0;
  dlg.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    y0 = e.clientY;
    dy = 0;
    dlg.setPointerCapture(e.pointerId);
  });
  dlg.addEventListener('pointermove', (e) => {
    if (y0 === null) return;
    dy = Math.max(0, e.clientY - y0);
    if (dy > 2) {
      dlg.classList.add('is-dragging');
      dlg.style.transform = `translateY(${dy}px)`;
    }
  });
  const drop = () => {
    if (y0 === null) return;
    y0 = null;
    dlg.classList.remove('is-dragging');
    dlg.style.transform = '';
    if (dy > 80) v.shut();
  };
  dlg.addEventListener('pointerup', drop);
  dlg.addEventListener('pointercancel', drop);
  // A press on the backdrop: the dialog's own box is the sheet, so check where the press landed.
  dlg.addEventListener('click', (e) => {
    const r = dlg.getBoundingClientRect();
    if (e.clientY < r.top) v.shut();
  });
  return v;
}

/** The iris opens from the middle of the thumbnail. */
const irisFrom = (dlg, link) => {
  const r = link.getBoundingClientRect();
  dlg.style.setProperty('--imv-x', `${Math.round(r.left + r.width / 2)}px`);
  dlg.style.setProperty('--imv-y', `${Math.round(r.top + r.height / 2)}px`);
};

/** The inline gallery: previous and next step through the pictures; play() steps forward. */
function stepper(stage) {
  const pics = [...stage.querySelectorAll('.imv-step-frame > img')];
  const status = stage.querySelector('[data-imv-count]');
  let at = 0;
  const show = (to) => {
    const n = pics.length;
    const next = ((to % n) + n) % n;
    if (next === at) return;
    // The picture leaving goes the way of the step: left ("before") going forward, right ("after") going
    // back. The state is an attribute, not a class: the layout stays the same.
    const forward = to > at;
    // The new picture starts on the side it comes from (the right going forward), placed there at once.
    const pic = pics[next];
    pic.style.transition = 'none';
    pic.dataset.imvStep = forward ? 'after' : 'before';
    pic.offsetWidth;
    pic.style.transition = '';
    pics[at].dataset.imvStep = forward ? 'before' : 'after';
    pic.dataset.imvStep = 'current';
    pics.forEach((p, i) => p.toggleAttribute('aria-hidden', i !== next));
    at = next;
    if (status) status.textContent = `Picture ${at + 1} of ${n}`;
  };
  stage.querySelector('[data-imv-prev]').addEventListener('click', () => show(at - 1));
  stage.querySelector('[data-imv-next]').addEventListener('click', () => show(at + 1));
  return { play: () => show(at + 1) };
}

/** The inline expand: the picture grows to the figure's width and back. */
function expander(stage) {
  const fig = stage.querySelector('.imv-expand');
  const link = fig.querySelector('.imv-expand-thumb');
  fig.id ||= `${stage.id}-figure`;
  link.setAttribute('aria-controls', fig.id);
  const toggle = () => {
    const open = fig.classList.toggle('is-open');
    link.setAttribute('aria-expanded', String(open));
  };
  link.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    toggle();
  });
  return { play: toggle };
}

export default {
  'h-viewer-settle': { setup: (stage, kit) => viewer(stage, 'imv-settle', kit, { ms: 260 }) },
  'h-viewer-sheet': { setup: (stage, kit) => sheet(stage, kit) },
  'h-viewer-iris': { setup: (stage, kit) => viewer(stage, 'imv-iris', kit, { ms: 400, before: irisFrom }) },
  'new-viewer-dim-first': { setup: (stage, kit) => viewer(stage, 'imv-dim', kit, { ms: 340 }) },
  'new-viewer-blur-up': { setup: (stage, kit) => viewer(stage, 'imv-blur', kit, { ms: 420 }) },
  'new-viewer-pop': { setup: (stage, kit) => viewer(stage, 'imv-pop', kit, { ms: 480 }) },
  'new-viewer-flip': { setup: (stage, kit) => viewer(stage, 'imv-flip', kit, { ms: 480 }) },
  'new-viewer-step': { setup: (stage) => stepper(stage) },
  'new-viewer-expand': { setup: (stage) => expander(stage) },
};
