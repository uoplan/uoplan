/**
 * Tells the styles how much of the page a phone's keyboard covers: `--keyboard` is what it
 * hides at the bottom, `--visible` the height that is left. Browsers lay the page out as if
 * there were no keyboard, so without this a sheet at the bottom would be behind it.
 */
export function watchKeyboard(): void {
  const view = window.visualViewport;
  if (!view) return;
  const { style } = document.documentElement;
  const update = () => {
    const hidden = innerHeight - view.height;
    // A page zoomed in with two fingers also shows less, and so does a browser bar.
    if (view.scale > 1.01 || hidden < 100) {
      style.removeProperty("--keyboard");
      style.removeProperty("--visible");
      return;
    }
    style.setProperty("--keyboard", `${Math.max(0, hidden - view.offsetTop)}px`);
    style.setProperty("--visible", `${view.height}px`);
  };
  view.addEventListener("resize", update);
  view.addEventListener("scroll", update);
}
