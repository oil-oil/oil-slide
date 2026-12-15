const owners = new WeakMap<HTMLElement, symbol>();

/** React cleanup can precede resolution of requestFullscreen(), even on unmount. */
export function claimFullscreen(el: HTMLElement) {
  const doc = el.ownerDocument;
  const owner = Symbol();
  owners.set(el, owner);
  const exitIfReleased = () => {
    if (!owners.has(el) && doc.fullscreenElement === el) {
      void doc.exitFullscreen().catch(() => {});
    }
  };
  if (typeof el.requestFullscreen === "function" && !doc.fullscreenElement) {
    void el.requestFullscreen().then(exitIfReleased).catch(() => {});
  }
  return () => {
    if (owners.get(el) !== owner) return;
    owners.delete(el);
    exitIfReleased();
  };
}
