// Demos for the toasts-notices options made for the catalogue (story motion-catalogue-new-b2). MIT.
// Nothing here touches the page when it is imported. The demos' notices stay until dismissed, except the
// undo notice, whose timer is the point of it.
const NOTES = ['Draft saved', 'Report shared with the team', 'Export is ready', 'Two new comments', 'Backup finished', 'Settings updated'];
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce';
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const make = (tag, text = '', attrs = {}) => {
  const el = document.createElement(tag);
  el.textContent = text;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

/** A notice: its text and a dismiss button, plus any extra controls before the dismiss button. */
function notice(text, extra = []) {
  const li = make('li');
  li.append(make('p', text), ...extra, make('button', '×', { type: 'button', 'aria-label': `Dismiss: ${text}` }));
  return li;
}

/**
 * A list of notices. push() enters a notice from its .is-entering state; dismiss() leaves through
 * .is-leaving and moves focus on if it was inside; past `max` the oldest leaves.
 */
function notices(list, { max = 3, leaveMs = 200, home, build = notice, onEnter, onChange } = {}) {
  const shown = () => [...list.children].filter((li) => !li.classList.contains('is-leaving'));
  function dismiss(li) {
    if (!li.isConnected || li.classList.contains('is-leaving')) return;
    const hadFocus = li.contains(document.activeElement);
    li.classList.add('is-leaving');
    li.inert = true;
    if (hadFocus) (shown().at(-1)?.querySelector('button[aria-label^="Dismiss"]') ?? home)?.focus();
    if (still()) li.remove();
    else setTimeout(() => li.remove(), leaveMs);
    onChange?.(shown().length);
  }
  function push(text, { quiet = false } = {}) {
    const li = build(text);
    li.querySelector('button[aria-label^="Dismiss"]').addEventListener('click', () => dismiss(li));
    li.classList.add('is-entering');
    list.append(li);
    void li.offsetWidth;
    li.classList.remove('is-entering');
    if (!quiet) onEnter?.(li);
    const now = shown();
    if (now.length > max) dismiss(now[0]);
    onChange?.(shown().length);
    return li;
  }
  return { push, dismiss, shown };
}

/** The usual demo: a list with two notices at rest, and a button that sends the next one. */
function stackDemo(stage, opts = {}) {
  const home = stage.querySelector('[data-cat-target]');
  const n = notices(stage.querySelector('ul'), { home, ...opts });
  let k = 0;
  const send = () => n.push(NOTES[k++ % NOTES.length]);
  n.push(NOTES[k++], { quiet: true });
  n.push(NOTES[k++], { quiet: true });
  home.addEventListener('click', send);
  return { n, play: send };
}

/** Swipe a notice to the right to dismiss it; a short swipe springs back. */
function swipeAway(li, dismiss) {
  let x0 = null;
  let dx = 0;
  li.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    x0 = e.clientX;
    dx = 0;
    li.setPointerCapture(e.pointerId);
    li.classList.add('is-dragging');
  });
  li.addEventListener('pointermove', (e) => {
    if (x0 === null) return;
    dx = Math.max(0, e.clientX - x0);
    li.style.transform = `translateX(${dx}px)`;
  });
  const end = () => {
    if (x0 === null) return;
    x0 = null;
    li.classList.remove('is-dragging');
    li.style.transform = '';
    if (dx > li.offsetWidth / 3) dismiss(li);
  };
  li.addEventListener('pointerup', end);
  li.addEventListener('pointercancel', end);
}

const replay = (el, cls) => {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
};

export default {
  'new-toasts-quiet-fade': {
    setup: (stage) => ({ play: stackDemo(stage, { leaveMs: 160 }).play }),
  },

  'new-toasts-status-roll': {
    setup(stage) {
      const root = stage.querySelector('.nt-roll');
      const [a, b] = root.querySelectorAll('[data-line]');
      let current = a;
      let k = 1;
      const say = (text, quiet = false) => {
        const next = current === a ? b : a;
        next.style.transition = 'none';
        next.dataset.at = 'below';
        void next.offsetWidth;
        next.style.transition = '';
        next.textContent = text;
        next.removeAttribute('aria-hidden');
        current.dataset.at = 'gone';
        current.setAttribute('aria-hidden', 'true');
        next.dataset.at = 'current';
        root.toggleAttribute('data-quiet', quiet);
        current = next;
      };
      root.querySelector('button').addEventListener('click', () => say('All caught up', true));
      const send = () => say(NOTES[k++ % NOTES.length]);
      stage.querySelector('[data-cat-target]').addEventListener('click', send);
      return { play: send };
    },
  },

  'new-toasts-saving-morph': {
    setup(stage) {
      const note = stage.querySelector('.nt-morph');
      const live = stage.querySelector('[role="status"]');
      const home = stage.querySelector('[data-cat-target]');
      let busy = null;
      const save = () => (busy ??= (async () => {
        note.inert = false;
        note.dataset.state = 'saving';
        live.textContent = 'Saving changes…';
        await wait(700); // the save itself, which takes as long with reduced motion
        if (note.dataset.state !== 'idle') note.dataset.state = 'saved'; // dismissed while saving: only announce it
        live.textContent = 'Changes saved';
        busy = null;
      })());
      note.querySelector('button').addEventListener('click', () => {
        const hadFocus = note.contains(document.activeElement);
        note.dataset.state = 'idle';
        note.inert = true;
        live.textContent = '';
        if (hadFocus) home.focus();
      });
      home.addEventListener('click', save);
      return { play: save };
    },
  },

  'new-toasts-dot-pulse': {
    setup(stage) {
      const build = (text) => {
        const li = notice(text);
        li.classList.add('is-ringing');
        return li;
      };
      const { play } = stackDemo(stage, { leaveMs: 160, max: 4, build, onEnter: (li) => li.classList.remove('is-ringing') });
      // The two notices at rest do not ring.
      stage.querySelectorAll('li.is-ringing').forEach((li) => {
        li.style.transition = 'none';
        li.classList.remove('is-ringing');
        void li.offsetWidth;
        li.style.transition = '';
      });
      return { play };
    },
  },

  'new-toasts-undo-timer': {
    setup(stage) {
      const LIFE = 6000;
      const home = stage.querySelector('[data-cat-target]');
      const countEl = stage.querySelector('[data-count]');
      let inbox = 6;
      const show = () => { countEl.textContent = `Inbox: ${inbox} message${inbox === 1 ? '' : 's'}`; };
      const timers = new WeakMap();
      const build = (text) => {
        const undo = make('button', 'Undo', { type: 'button' });
        const li = notice(text, [undo]);
        li.append(make('span', '6 s to undo', { 'data-still': '' }), make('span', '', { 'data-bar': '', 'aria-hidden': 'true' }));
        return li;
      };
      const n = notices(stage.querySelector('ul'), { home, max: 2, leaveMs: 160, build });
      const run = (li) => {
        const t = timers.get(li);
        if (!t || t.done || t.id) return;
        t.start = performance.now();
        t.id = setTimeout(() => n.dismiss(li), t.left);
        const bar = li.querySelector('[data-bar]');
        bar.style.transition = `transform ${t.left}ms linear`;
        bar.style.transform = 'scaleX(0)';
      };
      const hold = (li) => {
        const t = timers.get(li);
        if (!t || !t.id) return;
        clearTimeout(t.id);
        t.id = 0;
        t.left -= performance.now() - t.start;
        const bar = li.querySelector('[data-bar]');
        const now = new DOMMatrix(getComputedStyle(bar).transform).a;
        bar.style.transition = 'none';
        bar.style.transform = `scaleX(${now})`;
      };
      const archive = () => {
        if (inbox === 0) return;
        inbox -= 1;
        show();
        const li = n.push('Message archived.');
        timers.set(li, { left: LIFE, start: 0, id: 0, done: false });
        const [undo] = li.querySelectorAll('button');
        undo.addEventListener('click', () => {
          const t = timers.get(li);
          clearTimeout(t.id);
          t.done = true;
          inbox += 1;
          show();
          n.dismiss(li);
          home.focus();
        });
        li.addEventListener('pointerenter', () => hold(li));
        li.addEventListener('focusin', () => hold(li));
        li.addEventListener('pointerleave', () => li.contains(document.activeElement) || run(li));
        li.addEventListener('focusout', (e) => li.contains(e.relatedTarget) || li.matches(':hover') || run(li));
        run(li);
      };
      home.addEventListener('click', archive);
      return { play: archive };
    },
  },

  'new-toasts-banner-expand': {
    setup(stage) {
      const banner = stage.querySelector('.nt-banner');
      const box = banner.firstElementChild;
      const close = banner.querySelector('button');
      const home = stage.querySelector('[data-cat-target]');
      const SAY = ['New figures are in: the report was updated today.', 'The report was shared with the finance team.'];
      let k = 0;
      const open = () => {
        box.removeAttribute('aria-hidden');
        close.tabIndex = 0;
        banner.querySelector('p').textContent = SAY[k++ % SAY.length];
        banner.classList.add('is-open');
      };
      const shut = () => {
        const hadFocus = banner.contains(document.activeElement);
        banner.classList.remove('is-open');
        box.setAttribute('aria-hidden', 'true');
        close.tabIndex = -1;
        if (hadFocus) home.focus();
      };
      close.addEventListener('click', shut);
      const toggle = () => (banner.classList.contains('is-open') ? shut() : open());
      home.addEventListener('click', toggle);
      return { play: toggle };
    },
  },

  'new-toasts-edge-slide': {
    setup(stage) {
      let api;
      const build = (text) => {
        const li = notice(text);
        swipeAway(li, (el) => api.n.dismiss(el));
        return li;
      };
      api = stackDemo(stage, { leaveMs: 200, build });
      return { play: api.play };
    },
  },

  'new-toasts-soft-focus': {
    setup: (stage) => ({ play: stackDemo(stage, { leaveMs: 180 }).play }),
  },

  'new-toasts-spring-pop': {
    setup: (stage) => ({ play: stackDemo(stage, { leaveMs: 160 }).play }),
  },

  'new-toasts-error-nudge': {
    setup(stage) {
      const region = stage.querySelector('.nt-nudge');
      const home = stage.querySelector('[data-cat-target]');
      const TEXT = "Couldn't save: you're offline.";
      let note = null;
      let tries = 0;
      const fail = () => {
        tries += 1;
        if (!note) {
          const again = make('button', 'Retry', { type: 'button' });
          const close = make('button', '×', { type: 'button', 'aria-label': 'Dismiss the error' });
          note = make('div');
          note.append(make('p'), again, close);
          again.addEventListener('click', fail);
          close.addEventListener('click', () => {
            note.remove();
            note = null;
            tries = 0;
            home.focus();
          });
          note.classList.add('is-entering');
          region.append(note);
          void note.offsetWidth;
          note.classList.remove('is-entering');
        } else {
          replay(note, 'is-nudging');
        }
        note.querySelector('p').textContent = tries > 1 ? `${TEXT} (tried ${tries} times)` : TEXT;
      };
      home.addEventListener('click', fail);
      return { play: fail };
    },
  },

  'new-toasts-bell-ring': {
    setup(stage) {
      const bell = stage.querySelector('.nt-bell');
      const count = bell.querySelector('[data-count]');
      const { play } = stackDemo(stage, {
        leaveMs: 160,
        onEnter: () => {
          replay(bell, 'is-ringing');
          replay(count, 'is-popping');
        },
        onChange: (n) => { count.textContent = String(n); },
      });
      return { play };
    },
  },
};
