/* ResQDrive - page bootstrap. Each page sets <body data-page="home|driver|mechanic|settings|policies">. */

const PAGE = document.body.dataset.page;

/* ---------- home: opening logo screen ---------- */
function initSplash() {
  const splash = document.getElementById("splash");
  if (!splash) return;
  let off = false;
  try { off = localStorage.getItem("resq_splash") === "off"; } catch {}
  // Skip when disabled in Settings, or when arriving from an in-site "Home" link (?nosplash)
  // Not signed in yet? After the logo screen, go to the login page (never straight into the site).
  const toLogin = () => location.replace("login.html");
  const authed = !!ResQAuth.session();
  if (off || location.search.includes("nosplash")) { splash.remove(); if (!authed) toLogin(); return; }
  const hide = () => {
    if (splash.classList.contains("hide")) return;
    if (!authed) { toLogin(); return; }
    splash.classList.add("hide");
    setTimeout(() => splash.remove(), 900);
  };
  setTimeout(hide, 2800);
  splash.addEventListener("click", hide);
}

/* ---------- driver / mechanic app pages ---------- */
function initApp(view) {
  const root = document.getElementById("app-root");
  const badge = document.getElementById("mode-badge");
  api.onMode((demo) => {
    badge.textContent = demo
      ? "Demo mode: server not running, using browser storage (open the other page in a 2nd tab)"
      : "Connected to ResQDrive server";
    badge.classList.toggle("demo", demo);
  });
  view.mount(root);
}

/* ---------- home: show only what matches the signed-in user type ---------- */
function initHome() {
  const s = ResQAuth.session();
  if (!s) return;
  const hide = s.type === "driver" ? ".for-mechanic" : ".for-driver";
  document.querySelectorAll(hide).forEach((el) => el.remove());
  const eb = document.querySelector(".eyebrow");
  if (eb) eb.textContent = "Welcome, " + s.u + " · " + ResQAuth.TYPES[s.type];
}

if (PAGE === "home") { initHome(); initSplash(); }
if (PAGE === "driver") initApp(Customer);
if (PAGE === "mechanic") initApp(Mechanic);