/* ResQDrive - shared site shell: navigation, footer, dark-mode button, account avatar and PIN lock.
 * Every page includes this file so the header and footer stay identical everywhere.
 */
(function () {
  const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="ResQDrive icon"><title>ResQDrive</title><rect width="512" height="512" rx="116" fill="#0A1020"/><g transform="translate(256,256) scale(1.28) translate(-235,-395)"><path d="M207.0,290.7 L210.7,257.1 L259.3,257.1 L263.0,290.7 A108,108 0 0 1 289.0,301.5 L315.3,280.3 L349.7,314.7 L328.5,341.0 A108,108 0 0 1 339.3,367.0 L372.9,370.7 L372.9,419.3 L339.3,423.0 A108,108 0 0 1 328.5,449.0 L349.7,475.3 L315.3,509.7 L289.0,488.5 A108,108 0 0 1 263.0,499.3 L259.3,532.9 L210.7,532.9 L207.0,499.3 A108,108 0 0 1 181.0,488.5 L154.7,509.7 L120.3,475.3 L141.5,449.0 A108,108 0 0 1 130.7,423.0 L97.1,419.3 L97.1,370.7 L130.7,367.0 A108,108 0 0 1 141.5,341.0 L120.3,314.7 L154.7,280.3 L181.0,301.5 A108,108 0 0 1 207.0,290.7 Z M165,395 a70,70 0 1 0 140,0 a70,70 0 1 0 -140,0 Z" fill="#E4E8F0" fill-rule="evenodd" stroke="#E4E8F0" stroke-width="5" stroke-linejoin="round"/><g transform="translate(235,395) rotate(-38)"><g style="filter:none">
    <mask id="wmidarko"><rect x="-200" y="-100" width="400" height="200" fill="#fff"/>
      <path d="M104,-15 L170,-27 L170,27 L104,15 Z" fill="#000"/>
      <circle cx="-110" cy="0" r="10" fill="#000"/></mask>
    <g mask="url(#wmidarko)" transform="scale(1.07)">
      <circle cx="108" cy="0" r="46" fill="#0A1020"/>
      <rect x="-124" y="-17" width="232" height="34" rx="17" fill="#0A1020"/>
      <circle cx="-110" cy="0" r="27" fill="#0A1020"/>
    </g></g>
    <mask id="wmidark"><rect x="-200" y="-100" width="400" height="200" fill="#fff"/>
      <path d="M104,-15 L170,-27 L170,27 L104,15 Z" fill="#000"/>
      <circle cx="-110" cy="0" r="10" fill="#000"/></mask>
    <g mask="url(#wmidark)" transform="scale(1.0)">
      <circle cx="108" cy="0" r="46" fill="#FF7A00"/>
      <rect x="-124" y="-17" width="232" height="34" rx="17" fill="#FF7A00"/>
      <circle cx="-110" cy="0" r="27" fill="#FF7A00"/>
    </g></g></g></svg>`;
  const page = document.body.dataset.page || "";

  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));


  /* ---------- navigation ---------- */
  const sess = window.ResQAuth ? ResQAuth.session() : null;
  const LINKS = [["home", "Home", "index.html?nosplash"]];
  if (sess && sess.type === "driver") LINKS.push(["driver", "Driver App", "driver.html"]);
  if (sess && sess.type === "mechanic") LINKS.push(["mechanic", "Mechanic Partner", "mechanic.html"]);
  if (sess) LINKS.push(["settings", "Settings", "settings.html"]);
  const CTA = !sess ? ["Sign in", "login.html"]
    : sess.type === "mechanic" ? ["Open Requests", "mechanic.html"] : ["Get Help Now", "driver.html"];

  const navHost = document.getElementById("site-nav");
  if (navHost) {
    navHost.innerHTML = `
      <header class="site-nav">
        <div class="wrap nav-in">
          <a class="brand-link" href="index.html?nosplash" aria-label="ResQDrive home">
            <span class="nav-icon"><img src="data:image/png;base64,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" alt="" /></span>
            <span class="brand-text">Res<b>Q</b>Drive</span>
          </a>
          <nav class="nav-links" id="nav-links">
            ${LINKS.map(([k, label, href]) => `<a href="${href}" class="${page === k ? "active" : ""}">${label}</a>`).join("")}
          </nav>
          <a class="avatar" id="nav-avatar" href="settings.html#account" title="Your account" hidden></a>
          <a class="btn small nav-cta" href="${CTA[1]}">${CTA[0]}</a>
          <button class="icon-btn burger" id="burger" aria-label="Menu">☰</button>
        </div>
      </header>`;

    document.getElementById("burger").addEventListener("click", () =>
      document.getElementById("nav-links").classList.toggle("open")
    );

    const paintAvatar = () => {
      const acct = read("resq_account", null);
      const av = document.getElementById("nav-avatar");
      const nm = (sess && sess.u) || (acct && acct.name) || "";
      if (nm && sess) { av.textContent = nm.trim().charAt(0).toUpperCase(); av.hidden = false; }
      else av.hidden = true;
    };
    window.addEventListener("resq-account", paintAvatar);
    paintAvatar();
  }

  /* ---------- footer ---------- */
  const footHost = document.getElementById("site-footer");
  if (footHost) {
    footHost.innerHTML = `
      <footer class="site-footer">
        <div class="wrap foot-in">
          <span class="brand-text">Res<b>Q</b>Drive</span>
          <span><a href="policies.html#privacy">Privacy</a> · <a href="policies.html#terms">Terms</a> · <a href="policies.html#safety">Safety</a> · <a href="settings.html">Settings</a></span>
          <span>Highway emergency? Call NHAI helpline <a href="tel:1033">1033</a></span>
          <span>© ${new Date().getFullYear()} ResQDrive. Every breakdown has a way out.</span>
        </div>
      </footer>`;
  }

  /* ---------- PIN lock (stored on this device only) ---------- */
  const K_PIN = "resq_pin";
  const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

  async function hashPin(pin, salt) {
    if (window.crypto && crypto.subtle) {
      const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
      const bits = await crypto.subtle.deriveBits(
        { name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations: 100000, hash: "SHA-256" }, key, 256);
      return hex(bits);
    }
    let h = 2166136261; // fallback for browsers without crypto.subtle
    for (const ch of salt + pin + salt) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return String(h >>> 0);
  }

  const Sec = {
    hasPin: () => !!localStorage.getItem(K_PIN),
    async setPin(pin) {
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      localStorage.setItem(K_PIN, JSON.stringify({ salt, hash: await hashPin(pin, salt) }));
      sessionStorage.setItem("resq_unlocked", "1");
    },
    async verify(pin) {
      const rec = read(K_PIN, null);
      return !!rec && (await hashPin(pin, rec.salt)) === rec.hash;
    },
    removePin() { localStorage.removeItem(K_PIN); },
    lockNow() { sessionStorage.removeItem("resq_unlocked"); showLock(); },
    wipeAll() {
      Object.keys(localStorage).filter((k) => k.startsWith("resq_")).forEach((k) => localStorage.removeItem(k));
      sessionStorage.clear();
    },
  };
  window.ResQSec = Sec;

  let lockEl = null, fails = 0, lockedUntil = 0;
  function showLock() {
    if (lockEl || !Sec.hasPin()) return;
    lockEl = document.createElement("div");
    lockEl.className = "lock";
    lockEl.innerHTML = `
      <div class="lock-card">
        <div class="ico">🔒</div>
        <h2>ResQDrive is locked</h2>
        <p>Enter your PIN to continue.</p>
        <input id="lock-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" aria-label="PIN" />
        <button class="primary" id="lock-go">Unlock</button>
        <p class="error" id="lock-err" style="margin:10px 0 0"></p>
        <button class="link" id="lock-reset">Forgot PIN? Reset the app</button>
      </div>`;
    document.body.appendChild(lockEl);
    const input = lockEl.querySelector("#lock-pin");
    const err = lockEl.querySelector("#lock-err");
    input.focus();
    const tryUnlock = async () => {
      if (Date.now() < lockedUntil) { err.textContent = "Too many attempts. Wait a few seconds."; return; }
      if (await Sec.verify(input.value)) {
        sessionStorage.setItem("resq_unlocked", "1");
        lockEl.remove(); lockEl = null; fails = 0;
      } else {
        fails++; input.value = "";
        if (fails >= 5) { lockedUntil = Date.now() + 30000; fails = 0; err.textContent = "Too many attempts. Try again in 30 seconds."; }
        else err.textContent = "Wrong PIN. Try again.";
      }
    };
    lockEl.querySelector("#lock-go").addEventListener("click", tryUnlock);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") tryUnlock(); });
    lockEl.querySelector("#lock-reset").addEventListener("click", () => {
      if (confirm("This erases your account, PIN, vehicle and rescue history from this device. Continue?")) {
        Sec.wipeAll(); location.reload();
      }
    });
  }
  if (Sec.hasPin() && sessionStorage.getItem("resq_unlocked") !== "1") showLock();

  /* Show a rotating white circle inside a button, then give the label back (like most big sites). */
  function spin(btn, ms) {
    return new Promise((resolve) => {
      btn.classList.add("is-loading");
      btn.setAttribute("aria-busy", "true");
      setTimeout(() => { btn.classList.remove("is-loading"); btn.removeAttribute("aria-busy"); resolve(); }, ms || 900);
    });
  }

/* Make sure the Leaflet map library + its stylesheet are present. Uses the local files first and
   falls back to the public CDN if they are missing from the folder, so the map never breaks. */
  function loadLeaflet() {
    if (loadLeaflet.p) return loadLeaflet.p;
    const add = (tag, attrs) => new Promise((res) => {
      const e = document.createElement(tag);
      Object.assign(e, attrs);
      e.onload = () => res(true);
      e.onerror = () => { e.remove(); res(false); };
      document.head.appendChild(e);
    });
    const cssOk = () => {
      const p = document.createElement("div"); p.className = "leaflet-container"; p.style.cssText = "position:absolute;left:-9999px";
      document.body.appendChild(p); const ok = getComputedStyle(p).overflow === "hidden"; p.remove(); return ok;
    };
    loadLeaflet.p = (async () => {
      if (!window.L) {
        await add("script", { src: "leaflet.js" });
        if (!window.L) await add("script", { src: "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js" });
      }
      if (window.L && !cssOk()) {
        await add("link", { rel: "stylesheet", href: "leaflet.css" });
        if (!cssOk()) await add("link", { rel: "stylesheet", href: "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css" });
      }
      const ok = !!window.L;
      if (!ok) loadLeaflet.p = null;   // allow a retry next time
      return ok;
    })();
    return loadLeaflet.p;
  }

  window.ResQSite = { read, esc, spin, loadLeaflet };
})();