// The planted card's demo (test/catalogue-planted.test.mjs). The planted fault: its Play reads only
// prefers-reduced-motion, so under html[data-motion="reduce"] the nudge still runs.
export default {
  'planted-script-motion': {
    setup(stage) {
      const card = stage.querySelector('.plx-card');
      return {
        play: () => {
          if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
          card.animate([{ transform: 'none' }, { transform: 'translateY(-4px)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
        },
      };
    },
  },
};
