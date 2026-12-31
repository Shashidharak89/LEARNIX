const navigationKey = "__learnixAdDocument";

export function initialDocumentPath() {
  const entry = window.performance.getEntriesByType("navigation")[0];
  return entry?.name ? new URL(entry.name).pathname : null;
}

export function isolateAdDocument(path) {
  if (window[navigationKey] === path) return;
  window[navigationKey] = path;
  const { history, location } = window;
  const leavesPath = (destination) => destination.origin === location.origin && destination.pathname !== path;

  function leave(destination, replace) {
    // Stop displaying the old document immediately. Removing a third-party
    // script node alone cannot stop code that has already run.
    document.documentElement.style.visibility = "hidden";
    if (replace) location.replace(destination.href);
    else location.assign(destination.href);
  }

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.("a[href]");
    if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
    const destination = new URL(link.href, location.href);
    if (leavesPath(destination)) {
      event.preventDefault();
      leave(destination, false);
    }
  }, true);

  // Next's programmatic navigation commits with the History API. Keep these
  // guards for the document lifetime so unmounting a slot cannot disarm them.
  for (const method of ["pushState", "replaceState"]) {
    const original = history[method];
    history[method] = function (data, unused, url) {
      const destination = new URL(url ?? location.href, location.href);
      if (leavesPath(destination)) {
        leave(destination, method === "replaceState");
        return;
      }
      return original.apply(this, arguments);
    };
  }

  window.addEventListener("popstate", (event) => {
    if (location.pathname !== path) {
      event.stopImmediatePropagation();
      leave(new URL(location.href), true);
    }
  }, true);

  // A previous eligible document may be restored from the back-forward cache.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
  });
}
