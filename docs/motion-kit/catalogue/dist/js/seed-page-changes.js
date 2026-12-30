// Demos for the page-changes seed options. head(kit) runs in a render-blocking module in <head> on
// catalogue.html and catalogue-next.html; setup(stage, kit) runs on catalogue.html.
export default {
  'kit-title-morph': {
    head(kit) {
      kit.titleMorph();
    },
  },
  'kit-navigation-line': {
    setup(stage, kit) {
      kit.navProgress();
    },
  },
};
