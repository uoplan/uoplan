/**
 * Tells the styles how much of the page a phone's keyboard covers: `--keyboard` is what it
 * hides at the bottom, `--visible` the height that is left. Browsers lay the page out as if
 * there were no keyboard, so without this a sheet at the bottom would be behind it.
 * `data-typing` is there while the keyboard is, and hides the bar at the bottom.
 */
export function watchKeyboard(): void {
  const view = window.visualViewport;
  if (!view) return;
  const { style, dataset } = document.documentElement;
  let tallest = { width: 0, height: 0 };
  // Some browsers make the whole page shorter instead, so this compares with how high it was.
  const isTyping = () => {
    const height = view.height * view.scale;
    if (tallest.width !== innerWidth || height > tallest.height) {
      tallest = { width: innerWidth, height };
    }
    const isField = document.activeElement?.matches("input, textarea") ?? false;
    // More than a browser's own bars take.
    return isField && tallest.height - height > 140;
  };
  const update = () => {
    if (isTyping()) dataset.typing = "";
    else delete dataset.typing;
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
  document.addEventListener("focusin", update);
  document.addEventListener("focusout", update);
  update();
}
