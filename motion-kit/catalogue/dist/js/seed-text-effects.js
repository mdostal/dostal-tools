// Demos for the text-effects seed options.
export default {
  'kit-text-decode': {
    setup(stage, kit) {
      const line = stage.querySelector('[data-decode]');
      kit.whenVisible(line, () => kit.textDecode(line));
      stage.querySelector('button').addEventListener('click', () => kit.textDecode(line));
      return { play: () => kit.textDecode(line) };
    },
  },
};
