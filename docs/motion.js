// Site motion, from the motion kit in ./motion-kit/ (the same files the live demo uses):
// - the theme button spreads the new theme from where it was clicked (dark-mode wipe), and
// - the hero's "27 dB removed" figure rolls from 0 to 27 once, when it is on screen.
// Both have a still end state: under prefers-reduced-motion or <html data-motion="reduce"> the theme
// changes at once and the number is simply there. Without this script the page reads the same.
import { themeWipe, odometer, whenVisible, reducedMotion } from './motion-kit/motion-kit.js';

const KEY = 'dostal-tools-theme', root = document.documentElement, order = ['auto', 'light', 'dark'];
const mode = () => root.getAttribute('data-theme') || 'auto';
document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
  const label = (m) => { const l = btn.querySelector('.lbl'); if (l) l.textContent = `Theme: ${m}`; btn.setAttribute('aria-label', `Colour theme: ${m}. Change theme`); };
  label(mode());
  btn.addEventListener('click', (event) => {
    const next = order[(order.indexOf(mode()) + 1) % order.length];
    // apply changes the theme synchronously: the wipe snapshots the page before and after it.
    themeWipe(() => (next === 'auto' ? root.removeAttribute('data-theme') : root.setAttribute('data-theme', next)), { from: event });
    try { next === 'auto' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, next); } catch {}
    label(next);
  });
});

if (!reducedMotion()) {
  document.querySelectorAll('[data-roll-from]').forEach((el) => {
    const to = el.textContent.trim(), from = el.getAttribute('data-roll-from');
    // Show the before value, then roll to the real one when it is on screen. Screen readers get the real one up front.
    odometer(el, from, { from });
    el.querySelector('.mk-sr').textContent = to;
    whenVisible(el, () => odometer(el, to), { threshold: 0.6 });
  });
}
