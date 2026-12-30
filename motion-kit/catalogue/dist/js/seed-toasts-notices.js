// Demos for the toasts-notices seed options. The demo's notices stay until dismissed (timeout 0).
const NOTES = ['Crawl finished: 42 screens', 'Contrast: no failures', 'Story published', 'New dead end on /settings'];

export default {
  'kit-toast-stack': {
    setup(stage, kit) {
      const toasts = kit.toastStack(stage.querySelector('[data-toasts]'), { timeout: 0 });
      let k = 0;
      const send = () => toasts.push(NOTES[k++ % NOTES.length], { timeout: 0 });
      send();
      send();
      stage.querySelector('button').addEventListener('click', send);
      return { play: send };
    },
  },
};
