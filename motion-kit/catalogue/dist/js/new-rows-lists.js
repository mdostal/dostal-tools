// Demos for the new rows-lists options (story motion-catalogue-new-b1). MIT.
// Under reduced motion (the setting, or <html data-motion="reduce">) rows are added, removed and moved at
// once, with no glide, and nothing changes after that first frame.

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
// The kit's spring, read from its --mk-spring token (set by the option's CSS) so the two never drift apart.
const spring = () => getComputedStyle(document.documentElement).getPropertyValue('--mk-spring').trim() || 'ease-out';
const DROP = 'linear(0, 0.25 8%, 0.7 19%, 1.06 32%, 1.1 40%, 1.05 52%, 0.99 66%, 1)';

/**
 * FLIP: note where `rows` are, make the change, then play each row from where it was to where it is now.
 * `lead` (optional) gets its own keyframes and timing (the row the person acted on).
 */
function flip(rows, change, { duration, easing, lead = null, leadFrame = (dy) => `translateY(${dy}px)`, leadDuration = duration, leadEasing = easing }) {
  const first = new Map(rows.map((el) => [el, el.getBoundingClientRect().top]));
  change();
  for (const el of rows) {
    if (!el.isConnected) continue;
    const dy = first.get(el) - el.getBoundingClientRect().top;
    if (el === lead) el.animate([{ transform: leadFrame(dy) }, { transform: 'none' }], { duration: leadDuration, easing: leadEasing });
    else if (Math.abs(dy) >= 0.5) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration, easing });
  }
}

export default {
  'new-rows-insert-tint': {
    setup(stage, kit) {
      const list = stage.querySelector('.nrl-tint-list');
      let n = 1042;
      const add = () => {
        const reduce = kit.reducedMotion();
        // Under reduced motion the tint does not fade on a timer; it stays until the next row arrives.
        list.querySelectorAll('.is-new').forEach((row) => row.classList.remove('is-new'));
        const row = document.createElement('li');
        row.className = 'nrl-tint-row is-new';
        row.textContent = `Invoice ${n} ${n % 2 ? 'sent' : 'paid'}`;
        n += 1;
        list.prepend(row);
        while (list.children.length > 4) list.lastElementChild.remove();
        if (!reduce) setTimeout(() => row.classList.remove('is-new'), 900);
      };
      stage.querySelector('button').addEventListener('click', add);
      return { play: add };
    },
  },

  'new-rows-insert-glide': {
    setup(stage, kit) {
      const list = stage.querySelector('.nrl-glide-list');
      const tasks = ['Send the invites', 'Print the badges', 'Check the sound', 'Order the coffee'];
      let k = 0;
      const add = () => {
        const reduce = kit.reducedMotion();
        const row = document.createElement('li');
        row.className = reduce ? 'nrl-glide-row' : 'nrl-glide-row is-new';
        row.textContent = tasks[k++ % tasks.length];
        while (list.children.length >= 4) list.lastElementChild.remove();
        if (reduce) return list.prepend(row);
        flip([...list.children], () => list.prepend(row), { duration: 260, easing: spring() });
        setTimeout(() => row.classList.remove('is-new'), 320);
        return undefined;
      };
      stage.querySelector('button').addEventListener('click', add);
      return { play: add };
    },
  },

  'new-rows-undo-strip': {
    setup(stage) {
      const say = stage.querySelector('[data-say]');
      const set = (row, deleted, moveFocus) => {
        const [item, gone] = row.querySelectorAll('.nrl-undo-face');
        row.toggleAttribute('data-deleted', deleted);
        item.inert = deleted;
        gone.inert = !deleted;
        say.textContent = deleted ? `Deleted ${item.querySelector('span').textContent}` : `Restored ${item.querySelector('span').textContent}`;
        if (moveFocus) (deleted ? gone : item).querySelector('button').focus();
      };
      stage.querySelectorAll('.nrl-undo-row').forEach((row) => {
        row.querySelector('.nrl-undo-item button').addEventListener('click', () => set(row, true, true));
        row.querySelector('.nrl-undo-gone button').addEventListener('click', () => set(row, false, true));
      });
      const play = () => {
        const row = stage.querySelector('.nrl-undo-row');
        set(row, !row.hasAttribute('data-deleted'), false);
      };
      return { play };
    },
  },

  'new-rows-swipe-off': {
    setup(stage, kit) {
      const list = stage.querySelector('.nrl-off');
      const say = stage.querySelector('[data-say]');
      const original = [...list.children].map((row) => row.cloneNode(true));
      const leaving = (r) => r.classList.contains('is-leaving');
      const finish = async (row) => {
        if (leaving(row)) return;
        // Focus moves at once to the next row that stays (the one before, at the end; the list once it is empty),
        // so a second quick Done never leaves it on a row that is already going.
        const rows = [...list.children];
        const stay = rows.filter((r) => r !== row && !leaving(r));
        const next = stay.find((r) => rows.indexOf(r) > rows.indexOf(row)) ?? stay.at(-1);
        if (row.contains(document.activeElement)) (next?.querySelector('button') ?? list).focus();
        row.classList.add('is-leaving');
        row.inert = true;
        say.textContent = `${row.firstElementChild.textContent}: done`;
        if (kit.reducedMotion()) return row.remove();
        await wait(220);
        flip([...list.children].filter((r) => !leaving(r) || r === row), () => row.remove(), { duration: 240, easing: EASE });
        return undefined;
      };
      list.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (btn) finish(btn.closest('li'));
      });
      // The swipe: the row follows the pointer; let go past a third of its width (or flick) and it leaves, short
      // of that it glides back. A drag that starts on Done is left to the button.
      list.addEventListener('pointerdown', (e) => {
        const row = e.target.closest('li');
        if (!row || !e.isPrimary || e.button !== 0 || e.target.closest('button') || leaving(row)) return;
        if (e.pointerType === 'mouse') e.preventDefault();
        const x0 = e.clientX;
        const y0 = e.clientY;
        let dx = 0;
        let v = 0;
        let last = { x: x0, t: e.timeStamp };
        let dragging = false;
        const onMove = (ev) => {
          if (ev.pointerId !== e.pointerId) return;
          const d = ev.clientX - x0;
          if (!dragging) {
            if (Math.abs(d) < 6 || Math.abs(d) < Math.abs(ev.clientY - y0)) return;
            dragging = true;
            row.setPointerCapture(ev.pointerId);
            row.classList.add('is-dragging');
          }
          v = (ev.clientX - last.x) / Math.max(1, ev.timeStamp - last.t);
          last = { x: ev.clientX, t: ev.timeStamp };
          dx = d > 0 ? d : d / 4;
          row.style.transform = `translateX(${dx}px)`;
        };
        const onEnd = (ev) => {
          if (ev.pointerId !== e.pointerId) return;
          removeEventListener('pointermove', onMove);
          removeEventListener('pointerup', onEnd);
          removeEventListener('pointercancel', onEnd);
          if (!dragging) return;
          row.classList.remove('is-dragging');
          row.style.transform = '';
          const flick = v > 0.4 && dx > 24 && ev.timeStamp - last.t < 100; // still moving fast when let go
          if (ev.type === 'pointerup' && (dx > row.offsetWidth / 3 || flick)) finish(row);
        };
        addEventListener('pointermove', onMove); // on the window, so a gesture that ends off the row still ends
        addEventListener('pointerup', onEnd);
        addEventListener('pointercancel', onEnd);
      });
      const play = () => {
        const row = list.querySelector('.nrl-off-row:not(.is-leaving)');
        if (row) return finish(row);
        list.replaceChildren(...original.map((r) => r.cloneNode(true))); // all done: put the rows back, without motion
        say.textContent = '';
        return undefined;
      };
      return { play };
    },
  },

  'new-rows-move-buttons': {
    setup(stage, kit) {
      const list = stage.querySelector('.nrl-move');
      const say = stage.querySelector('[data-say]');
      const move = (row, dir) => {
        const other = dir < 0 ? row.previousElementSibling : row.nextElementSibling;
        if (!other) return;
        // Move the neighbour, not the row: the button the person pressed keeps its focus.
        const change = () => (dir < 0 ? row.after(other) : row.before(other));
        if (kit.reducedMotion()) change();
        else flip([...list.children], change, { duration: 200, easing: EASE });
        const at = [...list.children].indexOf(row) + 1;
        say.textContent = `${row.querySelector('.nrl-move-name').textContent} moved to ${at} of ${list.children.length}`;
      };
      list.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (btn) move(btn.closest('li'), btn.hasAttribute('data-up') ? -1 : 1);
      });
      return { play: () => move(list.firstElementChild, 1) };
    },
  },

  'new-rows-first-stagger': {
    setup(stage) {
      // The stagger is CSS (@starting-style): it runs when the rows are first drawn. To show it again the
      // demo draws a fresh copy of the list; an app gets it on first paint and never on later updates.
      const settle = (list) => requestAnimationFrame(() => setTimeout(() => { list.dataset.settled = ''; }, 400));
      const play = () => {
        const old = stage.querySelector('.nrl-first-list');
        const list = old.cloneNode(true);
        delete list.dataset.settled;
        old.replaceWith(list);
        settle(list);
      };
      settle(stage.querySelector('.nrl-first-list'));
      stage.querySelector('button').addEventListener('click', play);
      return { play };
    },
  },

  'new-rows-select-glide': {
    setup(stage) {
      const box = stage.querySelector('.nrl-pick');
      const mark = box.querySelector('.nrl-pick-mark');
      const opts = [...box.querySelectorAll('[role="option"]')];
      const place = () => {
        const sel = opts.find((o) => o.getAttribute('aria-selected') === 'true');
        mark.style.setProperty('--nrl-pick-h', `${sel.offsetHeight}px`);
        mark.style.setProperty('--nrl-pick-y', `${sel.offsetTop}px`);
      };
      const select = (i, focus) => {
        opts.forEach((o, j) => {
          o.setAttribute('aria-selected', String(j === i));
          o.tabIndex = j === i ? 0 : -1;
        });
        place();
        if (focus) opts[i].focus();
      };
      place();
      box.addEventListener('click', (e) => {
        const o = e.target.closest('[role="option"]');
        if (o) select(opts.indexOf(o), true);
      });
      box.addEventListener('keydown', (e) => {
        const at = opts.findIndex((o) => o.getAttribute('aria-selected') === 'true');
        const to = { ArrowDown: Math.min(at + 1, opts.length - 1), ArrowUp: Math.max(at - 1, 0), Home: 0, End: opts.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        select(to, true);
      });
      const play = () => {
        const at = opts.findIndex((o) => o.getAttribute('aria-selected') === 'true');
        select((at + 1) % opts.length, false);
      };
      return { play };
    },
  },

  'new-rows-done-drop': {
    setup(stage, kit) {
      const list = stage.querySelector('.nrl-done');
      const say = stage.querySelector('[data-say]');
      const original = [...list.children];
      const done = (row) => row.querySelector('input').checked;
      const turns = new WeakMap(); // the latest toggle of each row wins
      // Checked rows sink below the open ones; unchecked rows rise to the end of the open ones. The other rows
      // move in the DOM, so the checkbox the person used keeps its focus. Read the list when the move happens,
      // so a second toggle during the pop never works from an old order.
      const change = (row) => () => {
        const rows = [...list.children];
        const at = rows.indexOf(row);
        if (done(row)) row.before(...rows.filter((r, i) => r !== row && i > at && !done(r)));
        else row.after(...rows.filter((r, i) => r !== row && i < at && done(r)));
      };
      const settle = async (row) => {
        const turn = (turns.get(row) ?? 0) + 1;
        turns.set(row, turn);
        const checked = done(row);
        const name = row.querySelector('.nrl-done-text').textContent;
        say.textContent = checked ? `${name}: done, moved below the open tasks` : `${name}: open again`;
        if (!checked) {
          row.classList.remove('is-lifted');
          if (kit.reducedMotion()) return change(row)();
          flip([...list.children], change(row), { duration: 260, easing: EASE });
          return undefined;
        }
        if (kit.reducedMotion()) return change(row)();
        row.classList.add('is-lifted');
        await wait(240); // the strike draws, the row pops
        if (turns.get(row) !== turn) return undefined; // toggled again during the pop: the newer turn finishes it
        row.classList.remove('is-lifted');
        flip([...list.children], change(row), { duration: 300, easing: EASE, lead: row, leadFrame: (dy) => `translateY(${dy}px) scale(1.03)`, leadDuration: 420, leadEasing: DROP });
        return undefined;
      };
      list.addEventListener('change', (e) => settle(e.target.closest('li')));
      const play = () => {
        const box = [...list.querySelectorAll('input')].find((b) => !b.checked);
        if (box) {
          box.checked = true;
          return settle(box.closest('li'));
        }
        // All done: open them again in their first order, without motion.
        original.forEach((row) => {
          row.querySelector('input').checked = false;
          list.append(row);
        });
        say.textContent = '';
        return undefined;
      };
      return { play };
    },
  },
};
