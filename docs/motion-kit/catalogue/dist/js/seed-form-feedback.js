// Demos for the form-feedback seed options.
export default {
  'kit-checkmark-draw': {
    setup(stage, kit) {
      const marks = [...stage.querySelectorAll('[data-checks] > li')].map((li) => {
        const mark = kit.checkmark();
        li.prepend(mark);
        return mark;
      });
      const run = () => {
        marks.forEach((m) => m.classList.remove('is-drawn'));
        marks.forEach((m, i) => setTimeout(() => kit.drawCheck(m), 180 * i));
        return new Promise((done) => setTimeout(done, 180 * marks.length + 40));
      };
      stage.querySelector('button').addEventListener('click', run);
      return { play: run };
    },
  },
};
