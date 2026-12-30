// Demos for the counters seed options.
const VALUES = [2048, 977, 31415, 1284];
const format = (v) => v.toLocaleString('en-US');

export default {
  'kit-odometer': {
    setup(stage, kit) {
      const out = stage.querySelector('[data-odo]');
      let k = 0;
      kit.odometer(out, 1284, { format });
      const next = () => kit.odometer(out, VALUES[k++ % VALUES.length], { format });
      stage.querySelector('button').addEventListener('click', next);
      return { play: next };
    },
  },
};
