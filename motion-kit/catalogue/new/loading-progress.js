// Demos for the new loading-progress options (story motion-catalogue-new-b1). MIT.
// Each demo makes up a load (timers stand in for the network). Nothing moves until it is started; under
// reduced motion (the setting, or <html data-motion="reduce">) the made-up wait is skipped and the demo
// goes straight to its end state, so nothing changes after the first frame.

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** A run counter: starting again cancels the run before it. */
function runs() {
  let n = 0;
  return { next: () => ++n, live: (k) => k === n };
}

/** Put `el` back to its start with no transition (add `cls`, set, force a style read, remove `cls`). */
function snap(el, cls, set) {
  el.classList.add(cls);
  set();
  void el.offsetWidth;
  el.classList.remove(cls);
}

export default {
  'new-loading-stepped-bar': {
    setup(stage, kit) {
      const track = stage.querySelector('.nlp-meter-track');
      const pct = stage.querySelector('.nlp-meter-pct');
      const note = stage.querySelector('.nlp-meter-note');
      const r = runs();
      const set = (p) => {
        track.style.backgroundSize = `${p}% 100%`;
        track.setAttribute('aria-valuenow', String(p));
        pct.textContent = `${p}%`;
      };
      const play = async () => {
        const k = r.next();
        snap(track, 'is-reset', () => set(0));
        if (kit.reducedMotion()) {
          set(100);
          note.textContent = 'Uploaded.';
          return;
        }
        note.textContent = 'Uploading…';
        for (const p of [12, 37, 58, 81, 100]) {
          await wait(300);
          if (!r.live(k)) return;
          set(p);
        }
        await wait(260);
        if (r.live(k)) note.textContent = 'Uploaded.';
      };
      stage.querySelector('button').addEventListener('click', play);
      return { play };
    },
  },

  'new-loading-skeleton-handoff': {
    setup(stage, kit) {
      const box = stage.querySelector('.nlp-still');
      const real = box.querySelector('.nlp-still-real');
      const say = box.querySelector('[data-say]');
      const r = runs();
      // At rest the bones show and the box is not busy; it is aria-busy only while the made-up load runs.
      const show = (loaded) => {
        box.dataset.state = loaded ? 'loaded' : 'loading';
        box.setAttribute('aria-busy', String(!loaded));
        real.inert = !loaded;
        say.textContent = loaded ? 'Loaded' : 'Loading…';
      };
      const play = async () => {
        const k = r.next();
        snap(box, 'is-reset', () => show(false));
        if (kit.reducedMotion()) return show(true);
        await wait(900);
        if (r.live(k)) show(true);
      };
      stage.querySelector('button').addEventListener('click', play);
      return { play };
    },
  },

  'new-loading-shimmer-capped': {
    setup(stage, kit) {
      const box = stage.querySelector('.nlp-sheen');
      const real = box.querySelector('.nlp-sheen-real');
      const say = box.querySelector('[data-say]');
      const r = runs();
      // At rest (idle) the box is not busy; it is aria-busy only while the made-up load runs.
      const show = (loaded) => {
        box.dataset.state = loaded ? 'loaded' : kit.reducedMotion() ? 'idle' : 'loading';
        box.setAttribute('aria-busy', String(!loaded));
        real.inert = !loaded;
        say.textContent = loaded ? 'Loaded' : 'Loading…';
      };
      const play = async () => {
        const k = r.next();
        box.dataset.state = 'idle';
        void box.offsetWidth; // so a second start runs the sheen from the beginning
        snap(box, 'is-reset', () => show(false));
        if (kit.reducedMotion()) return show(true);
        await wait(2400);
        if (r.live(k)) show(true);
      };
      stage.querySelector('button').addEventListener('click', play);
      return { play };
    },
  },

  'new-loading-breathing-status': {
    setup(stage, kit) {
      const box = stage.querySelector('.nlp-breath');
      const say = stage.querySelector('[data-say]');
      const r = runs();
      const play = async () => {
        const k = r.next();
        box.classList.remove('is-dim');
        if (kit.reducedMotion()) {
          box.dataset.state = 'saved';
          say.textContent = 'Saved';
          return;
        }
        box.dataset.state = 'saving';
        say.textContent = 'Saving…';
        // Five breaths (1.7 s), then the save ends; the breath never outlasts the save.
        for (let i = 0; i < 5; i++) {
          await wait(340);
          if (!r.live(k)) return;
          box.classList.toggle('is-dim');
        }
        box.classList.remove('is-dim');
        box.dataset.state = 'saved';
        say.textContent = 'Saved';
      };
      stage.querySelector('button').addEventListener('click', play);
      return { play };
    },
  },

  'new-loading-button-progress': {
    setup(stage, kit) {
      const btn = stage.querySelector('.nlp-btnbar');
      const say = stage.querySelector('[data-say]');
      const r = runs();
      const set = (p, label) => {
        btn.style.backgroundSize = `${p}% 100%`;
        btn.textContent = label;
      };
      const play = async () => {
        const k = r.next();
        snap(btn, 'is-reset', () => set(0, 'Exporting… 0%'));
        btn.setAttribute('aria-disabled', 'true');
        if (kit.reducedMotion()) {
          set(100, 'Exported ✓');
          btn.removeAttribute('aria-disabled');
          say.textContent = 'Export finished';
          return;
        }
        say.textContent = 'Exporting';
        for (const p of [8, 21, 34, 50, 63, 77, 90, 100]) {
          await wait(250);
          if (!r.live(k)) return;
          set(p, `Exporting… ${p}%`);
        }
        await wait(260);
        if (!r.live(k)) return;
        set(100, 'Exported ✓');
        btn.removeAttribute('aria-disabled');
        say.textContent = 'Export finished';
      };
      btn.addEventListener('click', () => {
        if (btn.getAttribute('aria-disabled') !== 'true') play();
      });
      return { play };
    },
  },

  'new-loading-panel-line': {
    setup(stage, kit) {
      const panel = stage.querySelector('.nlp-pline');
      const bar = panel.querySelector('.nlp-pline-bar');
      const meta = panel.querySelector('.nlp-pline-meta');
      const r = runs();
      const fill = (p) => {
        bar.style.backgroundSize = `${p}% 100%`;
      };
      const play = async () => {
        const k = r.next();
        snap(bar, 'is-reset', () => {
          bar.classList.remove('is-on');
          fill(0);
        });
        if (kit.reducedMotion()) {
          panel.classList.remove('is-stale');
          panel.setAttribute('aria-busy', 'false');
          meta.textContent = 'Updated just now';
          return;
        }
        panel.classList.add('is-stale');
        panel.setAttribute('aria-busy', 'true');
        await wait(150); // a load faster than this shows no line at all
        if (!r.live(k)) return;
        bar.classList.add('is-on');
        // Trickle: big steps first, smaller ones as it nears the end, never reaching it on its own.
        for (const p of [28, 52, 68, 79, 86, 90]) {
          fill(p);
          await wait(240);
          if (!r.live(k)) return;
        }
        fill(100);
        panel.classList.remove('is-stale');
        panel.setAttribute('aria-busy', 'false');
        meta.textContent = 'Updated just now';
        await wait(260);
        if (r.live(k)) bar.classList.remove('is-on');
      };
      panel.querySelector('button').addEventListener('click', play);
      return { play };
    },
  },

  'new-loading-hop-dots': {
    setup(stage, kit) {
      const box = stage.querySelector('.nlp-hop');
      const text = box.querySelector('.nlp-hop-text');
      const r = runs();
      const play = async () => {
        const k = r.next();
        box.classList.remove('is-thinking');
        if (kit.reducedMotion()) {
          box.setAttribute('aria-busy', 'false');
          text.textContent = 'Three pages got faster and one form lost its label.';
          return;
        }
        void box.offsetWidth; // restart the hop if it was already on
        box.classList.add('is-thinking');
        box.setAttribute('aria-busy', 'true');
        await wait(2100);
        if (!r.live(k)) return;
        box.classList.remove('is-thinking');
        box.setAttribute('aria-busy', 'false');
      };
      box.querySelector('.nlp-hop-ask').addEventListener('click', play);
      return { play };
    },
  },

  'new-loading-spinner-tick': {
    setup(stage, kit) {
      const box = stage.querySelector('.nlp-orbit');
      const say = box.querySelector('.nlp-orbit-say');
      const r = runs();
      const play = async () => {
        const k = r.next();
        snap(box, 'is-reset', () => { box.dataset.state = 'idle'; });
        if (kit.reducedMotion()) {
          box.dataset.state = 'done';
          say.textContent = 'Payment sent.';
          return;
        }
        box.dataset.state = 'busy';
        say.textContent = 'Sending…';
        await wait(1600);
        if (!r.live(k)) return;
        box.dataset.state = 'done';
        say.textContent = 'Payment sent.';
      };
      box.querySelector('button').addEventListener('click', play);
      return { play };
    },
  },

  'new-loading-steps-line': {
    setup(stage, kit) {
      const list = stage.querySelector('.nlp-steps');
      const steps = [...list.querySelectorAll('.nlp-step')];
      const say = stage.querySelector('[data-say]');
      const r = runs();
      const reach = (i) => {
        steps[i].dataset.reached = '';
        steps.forEach((s, j) => (j === i ? s.setAttribute('aria-current', 'step') : s.removeAttribute('aria-current')));
      };
      const done = (i) => { steps[i].dataset.done = ''; };
      const play = async () => {
        const k = r.next();
        snap(list, 'is-reset', () => steps.forEach((s) => {
          delete s.dataset.reached;
          delete s.dataset.done;
          s.removeAttribute('aria-current');
        }));
        if (kit.reducedMotion()) {
          steps.forEach((_, i) => { reach(i); done(i); });
          say.textContent = 'Published';
          return;
        }
        for (let i = 0; i < steps.length; i++) {
          reach(i);
          say.textContent = `Step ${i + 1} of ${steps.length}: ${steps[i].textContent.trim()}`;
          await wait(i === 0 ? 120 : 420);
          if (!r.live(k)) return;
          done(i);
          await wait(160);
          if (!r.live(k)) return;
        }
        say.textContent = 'Published';
      };
      stage.querySelector('button').addEventListener('click', play);
      return { play };
    },
  },

  'new-loading-ink-word': {
    setup(stage, kit) {
      const box = stage.querySelector('.nlp-ink');
      const word = box.querySelector('.nlp-ink-word');
      const fill = box.querySelector('.nlp-ink-fill');
      const note = box.querySelector('.nlp-ink-note');
      const r = runs();
      const set = (p) => {
        fill.style.backgroundSize = `${p}% 100%`;
        word.setAttribute('aria-valuenow', String(p));
      };
      const play = async () => {
        const k = r.next();
        snap(box, 'is-reset', () => {
          box.classList.remove('is-full');
          set(0);
        });
        if (kit.reducedMotion()) {
          set(100);
          note.textContent = 'Published to three channels.';
          return;
        }
        note.textContent = 'Publishing…';
        for (const p of [6, 15, 27, 41, 55, 66, 78, 89, 100]) {
          await wait(220);
          if (!r.live(k)) return;
          set(p);
        }
        await wait(240);
        if (!r.live(k)) return;
        box.classList.add('is-full'); // a small pop when the word is full
        note.textContent = 'Published to three channels.';
        await wait(180);
        if (r.live(k)) box.classList.remove('is-full');
      };
      box.querySelector('button').addEventListener('click', play);
      return { play };
    },
  },
};
