// Demos for the carousels seed options.
export default {
  'kit-carousel-depth': {
    setup(stage, kit) {
      const track = kit.carouselDepth(stage.querySelector('[data-depth]'));
      stage.querySelector('[data-next]').addEventListener('click', track.next);
      stage.querySelector('[data-prev]').addEventListener('click', track.prev);
      return { play: () => track.next() };
    },
  },
};
