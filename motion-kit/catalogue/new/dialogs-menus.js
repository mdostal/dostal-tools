// Demos for the dialogs-menus options of story motion-catalogue-new-a2. MIT, (c) 2026 Mathew Dostal.
//
// Every demo keeps focus right: focus moves into the dialog, menu or popover when it opens, Escape closes
// it, and focus goes back (a dialog to whatever opened it, the page's Play button included; a menu or a
// popover to its own button). Under reduced motion (kit.reducedMotion()) every state is set at once.
// Nothing here touches the DOM when the module is imported.

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** A native <dialog> opened with showModal(); `data-open` runs the motion, close() waits for it. */
function dialogDemo(stage, kit, { openMs, closeMs, fromOpener = false }) {
  const opener = stage.querySelector('[data-dm-open]');
  const dialog = stage.querySelector('dialog[data-dm-surface]');
  let back = null;
  let closing = 0;
  const open = () => {
    closing++; // a close still waiting for its motion is cancelled
    if (!dialog.open) {
      const was = document.activeElement;
      back = was && was !== document.body ? was : opener;
      dialog.showModal(); // focus moves to the [autofocus] control inside
      if (fromOpener) {
        // Grow out of the button that opened it: put the transform origin on the button's centre.
        // Clear the last origin first, so the dialog is measured as laid out and not as it was last grown.
        dialog.style.transformOrigin = '';
        const d = dialog.getBoundingClientRect();
        const b = opener.getBoundingClientRect();
        const x = Math.round(b.left + b.width / 2 - (d.left + d.width / 2));
        const y = Math.round(b.top + b.height / 2 - (d.top + d.height / 2));
        dialog.style.transformOrigin = `calc(50% + ${x}px) calc(50% + ${y}px)`;
      }
      if (!kit.reducedMotion()) dialog.getBoundingClientRect(); // start from the closed style
    }
    dialog.toggleAttribute('data-open', true);
    return kit.reducedMotion() ? Promise.resolve() : wait(openMs);
  };
  const close = () => {
    if (!dialog.open || !dialog.hasAttribute('data-open')) return;
    dialog.removeAttribute('data-open');
    if (kit.reducedMotion()) return dialog.close();
    const n = ++closing;
    setTimeout(() => n === closing && dialog.close(), closeMs);
  };
  opener.addEventListener('click', open);
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault(); // Escape: run the closing motion first
    close();
  });
  dialog.addEventListener('close', () => {
    dialog.removeAttribute('data-open');
    (back?.isConnected ? back : opener).focus();
    back = null;
  });
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return; // a click on the scrim closes it
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  });
  for (const b of dialog.querySelectorAll('[data-dm-close]')) b.addEventListener('click', close);
  return { play: open };
}

/**
 * A menu (role="menu", arrow keys move between items) or a popover (its controls in Tab order), anchored
 * to its button. `data-shown` makes it visible and focusable; `data-open` runs the motion (attributes, not classes, so
 * the elements' class names stay what the page styles them by). On close the
 * motion runs first and visibility goes after it, so the fade shows and nothing hidden stays in Tab order.
 */
function anchoredDemo(stage, kit, { openMs, closeMs, menu = true, onFocusItem, onClose }) {
  const button = stage.querySelector('[data-dm-open]');
  const surface = stage.querySelector('[data-dm-surface]');
  const items = () => [...surface.querySelectorAll(menu ? '[role="menuitem"]' : 'button, a[href], input, select, textarea')];
  const isOpen = () => button.getAttribute('aria-expanded') === 'true';
  let hide = 0;
  const outside = (e) => {
    if (!surface.contains(e.target) && !button.contains(e.target)) close(false);
  };
  function open(at = 0) {
    clearTimeout(hide);
    const was = isOpen();
    if (!was) {
      button.setAttribute('aria-expanded', 'true');
      surface.toggleAttribute('data-shown', true);
      if (!kit.reducedMotion()) surface.getBoundingClientRect();
      surface.toggleAttribute('data-open', true);
      document.addEventListener('pointerdown', outside, true);
    }
    items().at(at)?.focus();
    return was || kit.reducedMotion() ? Promise.resolve() : wait(openMs);
  }
  function close(refocus = true) {
    if (!isOpen()) return;
    button.setAttribute('aria-expanded', 'false');
    surface.removeAttribute('data-open');
    document.removeEventListener('pointerdown', outside, true);
    if (refocus) button.focus();
    onClose?.();
    if (kit.reducedMotion()) surface.removeAttribute('data-shown');
    else hide = setTimeout(() => surface.removeAttribute('data-shown'), closeMs);
  }
  button.addEventListener('click', () => (isOpen() ? close() : open()));
  if (menu) {
    button.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      open(e.key === 'ArrowDown' ? 0 : -1);
    });
  }
  surface.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === 'Tab') {
      if (menu) close(false); // Tab leaves a menu; a popover keeps its controls in Tab order
      return;
    }
    if (!menu) return;
    const all = items();
    const i = all.indexOf(document.activeElement);
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    all[(to + all.length) % all.length].focus();
  });
  surface.addEventListener('focusout', (e) => {
    if (isOpen() && !surface.contains(e.relatedTarget) && e.relatedTarget !== button) close(false);
  });
  for (const item of surface.querySelectorAll('[role="menuitem"], [data-dm-close]')) item.addEventListener('click', () => close());
  if (onFocusItem) {
    surface.addEventListener('focusin', (e) => {
      const item = e.target.closest('[role="menuitem"]');
      if (item) onFocusItem(item);
    });
    // A mouse moving over the menu moves focus with it, so the highlight follows the pointer (not on touch).
    surface.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const item = e.target.closest('[role="menuitem"]');
      if (item && item !== document.activeElement) item.focus();
    });
  }
  return { play: () => open(0) };
}

export default {
  'new-dm-dialog-fade': { setup: (stage, kit) => dialogDemo(stage, kit, { openMs: 200, closeMs: 150 }) },
  'new-dm-dialog-rise': { setup: (stage, kit) => dialogDemo(stage, kit, { openMs: 240, closeMs: 160 }) },
  'new-dm-dialog-zoom': { setup: (stage, kit) => dialogDemo(stage, kit, { openMs: 280, closeMs: 180, fromOpener: true }) },
  'new-dm-drawer-side': { setup: (stage, kit) => dialogDemo(stage, kit, { openMs: 380, closeMs: 220 }) },
  'new-dm-sheet-bottom': { setup: (stage, kit) => dialogDemo(stage, kit, { openMs: 420, closeMs: 240 }) },
  'new-dm-dialog-spring': { setup: (stage, kit) => dialogDemo(stage, kit, { openMs: 480, closeMs: 140 }) },
  'new-dm-menu-origin': { setup: (stage, kit) => anchoredDemo(stage, kit, { openMs: 160, closeMs: 120 }) },
  'new-dm-popover-fade': { setup: (stage, kit) => anchoredDemo(stage, kit, { openMs: 140, closeMs: 100, menu: false }) },
  'new-dm-menu-stagger': { setup: (stage, kit) => anchoredDemo(stage, kit, { openMs: 250, closeMs: 120 }) },
  'new-dm-menu-unfold': { setup: (stage, kit) => anchoredDemo(stage, kit, { openMs: 240, closeMs: 140 }) },
  'new-dm-menu-glide': {
    setup(stage, kit) {
      const pill = stage.querySelector('.dm-glide-pill');
      let placed = false;
      const demo = anchoredDemo(stage, kit, {
        openMs: 160,
        closeMs: 120,
        onFocusItem(item) {
          // The first place after opening is a jump; after that the pill glides from item to item.
          const jump = !placed;
          if (jump) pill.style.transition = 'none';
          pill.style.transform = `translateY(${item.offsetTop}px)`;
          pill.toggleAttribute('data-on', true);
          if (jump) {
            pill.getBoundingClientRect();
            pill.style.transition = '';
          }
          placed = true;
        },
        onClose() {
          placed = false;
        },
      });
      return demo;
    },
  },
  'new-dm-menu-bounce': { setup: (stage, kit) => anchoredDemo(stage, kit, { openMs: 440, closeMs: 140 }) },
};
