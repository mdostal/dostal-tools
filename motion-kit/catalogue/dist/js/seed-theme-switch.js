// Demos for the theme-switch seed options. The page calls setup(stage, kit) with the option's demo
// element and the motion-kit module; play() runs the option once.
export default {
  'kit-theme-wipe': {
    setup(stage, kit) {
      const button = stage.querySelector('button');
      const flip = (from) => kit.themeWipe(() => {
        const dark = stage.dataset.catTheme !== 'dark';
        stage.dataset.catTheme = dark ? 'dark' : 'light';
        button.setAttribute('aria-pressed', String(dark));
        button.textContent = dark ? 'Light theme' : 'Dark theme';
      }, { from });
      button.addEventListener('click', (e) => flip(e));
      return { play: () => flip(button) };
    },
  },
};
