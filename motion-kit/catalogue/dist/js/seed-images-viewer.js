// Demos for the images-viewer seed options.
export default {
  'kit-image-viewer': {
    setup(stage, kit) {
      const viewer = kit.imageViewer(stage);
      return { play: () => viewer.open(0) };
    },
  },
};
