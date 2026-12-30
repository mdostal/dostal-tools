// Demos for the form-feedback options of story motion-catalogue-new-a2. MIT, (c) 2026 Mathew Dostal.
//
// State is set with attributes (aria-invalid, data-*), never by swapping class names. Play types a value
// or submits the form the way a person would; under reduced motion (kit.reducedMotion()) it goes straight
// to the end state. Nothing here touches the DOM when the module is imported.

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const fire = (input) => input.dispatchEvent(new Event('input', { bubbles: true }));

/** Type `text` into `input` a character at a time (all at once under reduced motion). A new call stops the last. */
function typer(kit) {
  let run = 0;
  return (input, text, every = 45) => {
    const me = ++run;
    input.value = '';
    fire(input);
    if (kit.reducedMotion()) {
      input.value = text;
      fire(input);
      return Promise.resolve();
    }
    return new Promise((done) => {
      let i = 0;
      const step = () => {
        if (me !== run) return done();
        input.value = text.slice(0, ++i);
        fire(input);
        if (i < text.length) setTimeout(step, every);
        else done();
      };
      setTimeout(step, every);
    });
  };
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

/** A field that fails on submit: aria-invalid, its message, and focus on the field (Vercel: focus the first error). */
function failOnSubmit(form, input, msg, { check, onFail } = {}) {
  const ok = () => (check ? check(input.value) : input.checkValidity());
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (ok()) return;
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', msg.id);
    onFail?.();
    input.focus();
  });
  input.addEventListener('input', () => {
    if (input.getAttribute('aria-invalid') === 'true' && ok()) {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
  });
}

export default {
  'new-ff-error-calm': {
    setup(stage, kit) {
      const form = stage.querySelector('form');
      const input = form.querySelector('input');
      failOnSubmit(form, input, form.querySelector('.ff-calm-msg'), { check: (v) => EMAIL.test(v) });
      return {
        play() {
          input.value = 'ana@';
          input.removeAttribute('aria-invalid');
          if (!kit.reducedMotion()) input.getBoundingClientRect();
          form.requestSubmit();
          return kit.reducedMotion() ? Promise.resolve() : wait(220);
        },
      };
    },
  },

  'new-ff-valid-check': {
    setup(stage, kit) {
      const input = stage.querySelector('input');
      const status = stage.querySelector('.ff-check-status');
      const type = typer(kit);
      input.addEventListener('input', () => {
        const ok = EMAIL.test(input.value);
        if (ok === input.hasAttribute('data-valid')) return;
        input.toggleAttribute('data-valid', ok);
        status.textContent = ok ? 'The email looks right.' : '';
      });
      return { play: () => type(input, 'ana@example.com').then(() => (kit.reducedMotion() ? undefined : wait(180))) };
    },
  },

  'new-ff-validity-tint': {
    setup(stage, kit) {
      const input = stage.querySelector('input');
      const type = typer(kit);
      const judge = (leaving) => {
        const n = input.value.length;
        const state = n >= 8 ? 'ok' : n && (leaving || input.dataset.state === 'bad') ? 'bad' : '';
        if (state) input.dataset.state = state;
        else delete input.dataset.state;
        if (state === 'bad') input.setAttribute('aria-invalid', 'true');
        else input.removeAttribute('aria-invalid');
      };
      input.addEventListener('input', () => judge(false));
      input.addEventListener('blur', () => judge(true));
      return { play: () => type(input, 'harbour-lights').then(() => (kit.reducedMotion() ? undefined : wait(220))) };
    },
  },

  'new-ff-char-counter': {
    setup(stage, kit) {
      const area = stage.querySelector('textarea');
      const count = stage.querySelector('.ff-count-n');
      const sr = stage.querySelector('.ff-count-sr');
      const max = Number(count.dataset.max);
      const type = typer(kit);
      let said = '';
      const show = () => {
        const left = max - area.value.length;
        const band = left < 0 ? 'over' : left <= 20 ? 'low' : '';
        count.textContent = left < 0 ? `${-left} over the limit` : `${left} left`;
        count.style.backgroundSize = `${Math.min(100, (area.value.length / max) * 100)}% 2px`;
        if (band) count.dataset.left = band;
        else delete count.dataset.left;
        // Announce only when the band changes, not on every key.
        if (band !== said) sr.textContent = band === 'over' ? 'Over the limit.' : band === 'low' ? `${left} characters left.` : '';
        said = band;
      };
      area.addEventListener('input', show);
      show();
      return {
        play: () => type(area, 'Maps every screen a person can reach, flags the dead ends, and shares notes with the team.', 25)
          .then(() => (kit.reducedMotion() ? undefined : wait(180))),
      };
    },
  },

  'new-ff-error-summary': {
    setup(stage, kit) {
      const form = stage.querySelector('form');
      const box = form.querySelector('.ff-sum-box');
      const title = box.querySelector('.ff-sum-title');
      const fields = [...form.querySelectorAll('.ff-sum-row input')];
      const links = [...box.querySelectorAll('a')];
      const clear = (input) => {
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
      };
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const bad = fields.filter((f) => !f.value.trim());
        fields.forEach(clear);
        if (!bad.length) {
          box.removeAttribute('data-show');
          return;
        }
        for (const f of bad) {
          f.setAttribute('aria-invalid', 'true');
          f.setAttribute('aria-describedby', links[fields.indexOf(f)].parentElement.id); // its own line in the summary
        }
        links.forEach((a, i) => { a.parentElement.hidden = !bad.includes(fields[i]); });
        title.textContent = bad.length === 1 ? '1 thing to fix' : `${bad.length} things to fix`;
        box.toggleAttribute('data-show', true);
        box.focus();
      });
      links.forEach((a, i) => a.addEventListener('click', (e) => {
        e.preventDefault();
        fields[i].focus();
      }));
      for (const f of fields) f.addEventListener('input', () => f.value.trim() && clear(f));
      return {
        play() {
          fields.forEach((f) => { f.value = ''; clear(f); });
          box.removeAttribute('data-show');
          if (!kit.reducedMotion()) box.getBoundingClientRect();
          form.requestSubmit();
          return kit.reducedMotion() ? Promise.resolve() : wait(220);
        },
      };
    },
  },

  'new-ff-error-glow': {
    setup(stage, kit) {
      const form = stage.querySelector('form');
      const input = form.querySelector('input');
      let settle = 0;
      failOnSubmit(form, input, form.querySelector('.ff-glow-msg'), {
        check: (v) => /^[A-Za-z0-9]{8}$/.test(v),
        onFail() {
          clearTimeout(settle);
          if (kit.reducedMotion()) return;
          // Flare wide, then settle to a firm outline.
          input.toggleAttribute('data-flare', true);
          settle = setTimeout(() => input.removeAttribute('data-flare'), 120);
        },
      });
      return {
        play() {
          input.value = 'K7Q2';
          input.removeAttribute('aria-invalid');
          input.removeAttribute('data-flare');
          if (!kit.reducedMotion()) input.getBoundingClientRect();
          form.requestSubmit();
          return kit.reducedMotion() ? Promise.resolve() : wait(340);
        },
      };
    },
  },

  'new-ff-confirm-button': {
    setup(stage, kit) {
      const form = stage.querySelector('form');
      const button = form.querySelector('.ff-confirm-btn');
      const status = form.querySelector('.ff-confirm-status');
      const steps = [...button.querySelectorAll('.ff-confirm-label')];
      let timer = 0;
      const to = (state) => {
        if (state) button.dataset.state = state;
        else delete button.dataset.state;
        // Only the label that shows names the button.
        for (const s of steps) s.setAttribute('aria-hidden', String(s.dataset.step !== (state || 'idle')));
        button.setAttribute('aria-disabled', String(state === 'busy'));
        status.textContent = state === 'busy' ? 'Saving.' : state === 'done' ? 'Saved.' : '';
      };
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (button.dataset.state === 'busy') return;
        clearTimeout(timer);
        if (kit.reducedMotion()) return to('done');
        to('busy');
        timer = setTimeout(() => to('done'), 760);
      });
      form.querySelector('input').addEventListener('input', () => button.dataset.state === 'done' && to(''));
      return {
        play() {
          clearTimeout(timer);
          to('');
          if (!kit.reducedMotion()) button.getBoundingClientRect();
          form.requestSubmit();
          return kit.reducedMotion() ? Promise.resolve() : wait(1000);
        },
      };
    },
  },

  'new-ff-strength-meter': {
    setup(stage, kit) {
      const input = stage.querySelector('input');
      const bars = stage.querySelector('.ff-meter-bars');
      const word = stage.querySelector('.ff-meter-word');
      const type = typer(kit);
      const WORDS = ['Type a password', 'Weak', 'Fair', 'Good', 'Strong'];
      input.addEventListener('input', () => {
        const v = input.value;
        const level = v ? [v.length >= 8, /\d/.test(v), /[^A-Za-z0-9]/.test(v) || /[A-Z]/.test(v), v.length >= 14].filter(Boolean).length || 1 : 0;
        bars.dataset.level = String(level);
        [...bars.children].forEach((b, i) => b.toggleAttribute('data-on', i < level));
        word.textContent = WORDS[level];
      });
      return { play: () => type(input, 'harbour-Lights-42', 60).then(() => (kit.reducedMotion() ? undefined : wait(500))) };
    },
  },

  'new-ff-success-burst': {
    setup(stage, kit) {
      const form = stage.querySelector('form');
      const input = form.querySelector('input');
      const badge = form.querySelector('.ff-burst-badge');
      const status = form.querySelector('.ff-burst-status');
      // A bad email gets the same visible message and red outline as the calm error; no burst.
      failOnSubmit(form, input, form.querySelector('.ff-burst-msg'), { check: (v) => EMAIL.test(v) });
      const clear = () => {
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
      };
      form.addEventListener('submit', () => {
        if (!EMAIL.test(input.value)) return;
        clear(); // a success leaves no error behind
        status.textContent = 'Subscribed.';
        if (kit.reducedMotion()) {
          badge.dataset.phase = 'done';
          return;
        }
        // The dots show at the centre, then fly out and fade as the tick springs in.
        badge.dataset.phase = 'fly';
        badge.getBoundingClientRect();
        badge.dataset.phase = 'done';
      });
      input.addEventListener('input', () => {
        delete badge.dataset.phase;
        status.textContent = '';
      });
      return {
        play() {
          delete badge.dataset.phase;
          status.textContent = '';
          clear();
          input.value = 'ana@example.com';
          if (!kit.reducedMotion()) badge.getBoundingClientRect();
          form.requestSubmit();
          return kit.reducedMotion() ? Promise.resolve() : wait(560);
        },
      };
    },
  },
};
