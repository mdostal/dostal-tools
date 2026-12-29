// Demos for the search options made for the catalogue (story motion-catalogue-new-b2). MIT.
// Play types a query ("tow") into the demo's field, the way a person would; the expanding field opens.
const type = (input, text) => {
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
const say = (status, n, query) => {
  status.textContent = query ? `${n} place${n === 1 ? '' : 's'} match "${query}"` : `Type to search ${status.dataset.total} places`;
};

/** Filter the demo's places as the field changes; new matches start from .is-entering, staggered. */
function filter(stage, { clear = false } = {}) {
  const root = stage.firstElementChild;
  const input = root.querySelector('input');
  const rows = [...root.querySelectorAll('li')];
  const status = root.querySelector('[role="status"]');
  status.dataset.total = String(rows.length);
  const button = root.querySelector('[data-clear]');
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    let n = 0;
    let fresh = 0;
    for (const li of rows) {
      const hit = q !== '' && li.textContent.toLowerCase().includes(q);
      if (hit && li.hidden) {
        li.style.transitionDelay = `${Math.min(fresh++, 3) * 40}ms`;
        li.classList.add('is-entering');
      }
      li.hidden = !hit;
      n += hit;
    }
    void root.offsetWidth;
    rows.forEach((li) => li.classList.remove('is-entering'));
    if (clear) {
      root.classList.toggle('has-text', q !== '');
      button.inert = q === '';
    }
    say(status, n, input.value.trim());
  });
  if (clear) {
    button.addEventListener('click', () => {
      type(input, '');
      input.focus();
    });
  }
  return { play: () => type(input, 'tow') };
}

export default {
  'new-search-quiet-focus': {
    setup(stage) {
      const input = stage.querySelector('input');
      return { play: () => input.focus() };
    },
  },

  'new-search-expand': {
    setup(stage) {
      const root = stage.querySelector('.ns-expand');
      const open = root.querySelector('button');
      const input = root.querySelector('input');
      const set = (on) => {
        root.classList.toggle('is-open', on);
        open.setAttribute('aria-expanded', String(on));
        input.tabIndex = on ? 0 : -1;
        if (on) input.focus({ preventScroll: true });
      };
      open.addEventListener('click', () => set(!root.classList.contains('is-open')));
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          set(false);
          open.focus();
        }
      });
      root.addEventListener('focusout', (e) => {
        if (!root.contains(e.relatedTarget) && !input.value) set(false);
      });
      return { play: () => open.click() };
    },
  },

  'new-search-results-rise': { setup: (stage) => filter(stage) },

  'new-search-highlight': {
    setup(stage) {
      const root = stage.firstElementChild;
      const input = root.querySelector('input');
      const rows = [...root.querySelectorAll('li')].map((li) => ({ li, text: li.textContent }));
      const status = root.querySelector('[role="status"]');
      status.dataset.total = String(rows.length);
      input.addEventListener('input', () => {
        const q = input.value.trim().toLowerCase();
        let n = 0;
        for (const { li, text } of rows) {
          const at = q ? text.toLowerCase().indexOf(q) : -1;
          li.classList.toggle('is-miss', q !== '' && at < 0);
          if (at < 0) {
            li.textContent = text;
            continue;
          }
          const mark = document.createElement('mark');
          mark.textContent = text.slice(at, at + q.length);
          li.replaceChildren(text.slice(0, at), mark, text.slice(at + q.length));
          n += 1;
        }
        void root.offsetWidth;
        root.querySelectorAll('mark').forEach((m) => m.classList.add('is-lit'));
        say(status, n, input.value.trim());
      });
      return { play: () => type(input, 'tow') };
    },
  },

  'new-search-pop': { setup: (stage) => filter(stage, { clear: true }) },
};
