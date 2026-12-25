/* ResQDrive - theme (light / dark / system).
 * Loaded in <head> on EVERY page so the right theme is applied before the page paints (no flash).
 */
(function () {
  var KEY = "resq_theme";
  var mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function pref() {
    try { return localStorage.getItem(KEY) || "system"; } catch (e) { return "system"; }
  }
  function isDark() {
    if (window.RESQ_FORCE_LIGHT) return false; // login page is always white
    var p = pref();
    return p === "dark" || (p === "system" && !!mq && mq.matches);
  }
  function apply() {
    document.documentElement.setAttribute("data-theme", isDark() ? "dark" : "light");
  }
  apply();

  if (mq && mq.addEventListener) {
    mq.addEventListener("change", function () {
      if (pref() === "system") { apply(); window.dispatchEvent(new Event("resq-theme")); }
    });
  }
  // keep other open tabs in sync
  window.addEventListener("storage", function (e) {
    if (e.key === KEY) { apply(); window.dispatchEvent(new Event("resq-theme")); }
  });

  window.ResQTheme = {
    get: pref,
    isDark: isDark,
    set: function (p) {
      try { localStorage.setItem(KEY, p); } catch (e) {}
      apply();
      window.dispatchEvent(new Event("resq-theme"));
    },
  };
})();