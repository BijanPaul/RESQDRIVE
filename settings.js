/* ResQDrive - Settings page: Appearance (dark mode), Account, Security, Policies */

(function () {
  const root = document.getElementById("settings-root");
  const { read, esc } = ResQSite;
  const SECTIONS = [
    ["appearance", "🎨", "Appearance"],
    ["account", "👤", "Account"],
    ["security", "🔐", "Security"],
    ["policies", "📜", "Policies"],
  ];
  let section = SECTIONS.some(([k]) => k === location.hash.slice(1)) ? location.hash.slice(1) : "appearance";

  const $ = (sel) => root.querySelector(sel);
  const say = (el, text, ok = true) => { el.textContent = text; el.className = "msg " + (ok ? "ok" : "bad"); };

  function render() {
    root.innerHTML = `
      <div class="settings">
        <nav class="side" aria-label="Settings sections">
          ${SECTIONS.map(([k, i, l]) => `<a href="#${k}" data-s="${k}" class="${section === k ? "on" : ""}">${i} ${l}</a>`).join("")}
        </nav>
        <div id="panel"></div>
      </div>`;
    root.querySelectorAll(".side a").forEach((a) =>
      a.addEventListener("click", (e) => { e.preventDefault(); go(a.dataset.s); })
    );
    ({ appearance, account, security, policies })[section]();
  }
  function go(s) { section = s; history.replaceState(null, "", "#" + s); render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
  window.addEventListener("hashchange", () => {
    const s = location.hash.slice(1);
    if (SECTIONS.some(([k]) => k === s) && s !== section) go(s);
  });

  /* ---------------- Appearance ---------------- */
  function appearance() {
    const cur = ResQTheme.get();
    const splashOn = localStorage.getItem("resq_splash") !== "off";
    $("#panel").innerHTML = `
      <div class="set-card">
        <h2>Appearance</h2>
        <p class="sub">Dark mode is applied across the whole website: Home, Driver App, Mechanic Partner, Settings and Policies.</p>
        <div class="themes" role="group" aria-label="Theme">
          ${[["light", "l", "☀️ Light"], ["dark", "d", "🌙 Dark"], ["system", "s", "💻 System"]]
            .map(([k, c, l]) => `<button class="theme-opt" data-theme-opt="${k}" aria-pressed="${cur === k}"><i class="${c}"></i>${l}</button>`).join("")}
        </div>
        <p class="note">“System” follows your device's setting automatically.</p>
        <h3>Opening screen</h3>
        <div class="set-row">
          <div><b>Show logo screen when the site opens</b><small>The ResQDrive logo appears for a moment before the home page.</small></div>
          <label class="switch"><input type="checkbox" id="splash-toggle" ${splashOn ? "checked" : ""} aria-label="Show logo screen" /><span></span></label>
        </div>
      </div>`;
    root.querySelectorAll("[data-theme-opt]").forEach((b) =>
      b.addEventListener("click", () => {
        ResQTheme.set(b.dataset.themeOpt);
        root.querySelectorAll("[data-theme-opt]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      })
    );
    $("#splash-toggle").addEventListener("change", (e) => {
      if (e.target.checked) localStorage.removeItem("resq_splash"); else localStorage.setItem("resq_splash", "off");
    });
  }

  /* ---------------- Account ---------------- */
  function account() {
    const a = read("resq_account", {});
    const sess = ResQAuth.session();
    const uname = sess ? sess.u : a.name || "";          // the name is the username and is locked
    const isMech = !!sess && sess.type === "mechanic";
    const shops = read("resq_shops", {});
    const shop = (sess && shops[sess.u.toLowerCase()]) || {};
    let pos = typeof shop.lat === "number" && typeof shop.lng === "number" ? { lat: shop.lat, lng: shop.lng } : null;

    $("#panel").innerHTML = `
      <div class="set-card">
        <div class="acct-head">
          <div class="avatar" id="av">${esc((uname || "?").trim().charAt(0).toUpperCase())}</div>
          <div><h2>${uname ? esc(uname) : "Your account"}</h2><p class="sub" style="margin:0">${a.email ? esc(a.email) : "Keep your details up to date."}</p></div>
        </div>
        ${sess ? `<p class="whoami" style="margin:-6px 0 18px">Signed in as <b>${esc(sess.u)}</b> · <span class="chip on">${esc(ResQAuth.TYPES[sess.type])}</span></p>` : ""}
        <form id="acct-form" novalidate>
          <div class="form-grid">
            <label class="fld">Name (username)<input id="a-name" class="locked" value="${esc(uname)}" readonly aria-readonly="true" title="Your name is your username and can't be changed" /></label>
            <label class="fld">Email<input id="a-email" type="email" value="${esc(a.email)}" autocomplete="email" /></label>
            <label class="fld">Phone${isMech ? " (shown to drivers)" : ""}<input id="a-phone" inputmode="tel" value="${esc(a.phone)}" autocomplete="tel" placeholder="+91 98765 43210" /></label>
            <label class="fld">City<input id="a-city" value="${esc(a.city)}" autocomplete="address-level2" /></label>
            <label class="fld">Emergency contact name<input id="a-ecn" value="${esc(a.ecName)}" /></label>
            <label class="fld">Emergency contact phone<input id="a-ecp" inputmode="tel" value="${esc(a.ecPhone)}" /></label>
          </div>
          ${isMech ? `
          <h3 class="shop-h">🔧 Your mechanic shop</h3>
          <p class="note" style="margin-top:0">Drivers near you will see your shop name, address and phone, and can navigate to you on the map.</p>
          <div class="form-grid">
            <label class="fld wide">Shop name<input id="s-name" value="${esc(shop.garage)}" placeholder="e.g. Maa Tara Auto Garage" maxlength="80" /></label>
            <label class="fld wide">Shop address<input id="s-addr" value="${esc(shop.address)}" placeholder="Street, town, district, state" maxlength="200" autocomplete="street-address" /></label>
            <div class="fld wide">
              <span class="lbl">Shop location on the map</span>
              <div class="loc-actions">
                <button class="btn outline small" type="button" id="s-gps">📍 Use my current location</button>
                <button class="btn outline small" type="button" id="s-find">🔎 Find from address</button>
              </div>
              <p class="msg loc-status" id="s-loc" role="status"></p>
              <div id="shop-map" class="shop-map" aria-label="Shop location map"></div>
              <small class="muted">Tap the map or drag the pin to place it exactly on your shop.</small>
            </div>
          </div>` : ""}
          <div class="actions">
            <button class="btn save-btn" type="submit" id="a-save">Save account</button>
            <button class="btn outline" type="button" id="signout-session">Sign out</button>
            <p class="msg" id="a-msg" role="status"></p>
          </div>
        </form>
        <p class="note">Your account details are saved on this device only. They are used to pre-fill your phone when you request help.</p>
      </div>`;

    /* ----- shop location picker (Leaflet + OpenStreetMap) ----- */
    if (isMech) {
      const locEl = $("#s-loc");
      const showPos = () => say(locEl, pos ? `Location set: ${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}` : "No location set yet.", !!pos);
      let map = null, marker = null;
      const place = (p, fly) => {
        pos = { lat: p.lat, lng: p.lng };
        showPos();
        if (!map) return;
        if (!marker) {
          marker = L.marker([pos.lat, pos.lng], { draggable: true, icon: L.divIcon({ className: "pin me", html: "<span><i>🔧</i></span>", iconSize: [38, 38], iconAnchor: [19, 36] }) }).addTo(map);
          marker.on("dragend", () => { const q = marker.getLatLng(); pos = { lat: q.lat, lng: q.lng }; showPos(); });
        } else marker.setLatLng([pos.lat, pos.lng]);
        if (fly) map.setView([pos.lat, pos.lng], 16);
      };
      const initMap = () => {
      if (typeof L !== "undefined") {
        map = L.map($("#shop-map")).setView(pos ? [pos.lat, pos.lng] : [23.6739, 86.9524], pos ? 16 : 8);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
        }).addTo(map);
        map.on("click", (e) => place({ lat: e.latlng.lat, lng: e.latlng.lng }, false));
        if (pos) place(pos, false);
        setTimeout(() => map && map.invalidateSize(), 80);
      } else $("#shop-map").outerHTML = `<p class="muted">The map could not load (check your internet connection), but "Use my current location" still works.</p>`;
      };
      ResQSite.loadLeaflet().then(initMap, initMap);
      showPos();

      $("#s-gps").addEventListener("click", () => {
        if (!navigator.geolocation) return say(locEl, "This browser can't share its location.", false);
        say(locEl, "Getting your location…");
        navigator.geolocation.getCurrentPosition(
          (p) => place({ lat: p.coords.latitude, lng: p.coords.longitude }, true),
          () => say(locEl, "Couldn't get your location. Allow location access, or tap the map to place the pin.", false),
          { timeout: 9000, enableHighAccuracy: true }
        );
      });
      $("#s-find").addEventListener("click", async () => {
        const q = [$("#s-addr").value.trim(), $("#a-city").value.trim()].filter(Boolean).join(", ");
        if (!q) return say(locEl, "Type your shop address first.", false);
        say(locEl, "Searching the address…");
        try {
          const r = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + encodeURIComponent(q), { headers: { Accept: "application/json" } });
          const j = await r.json();
          if (!j.length) return say(locEl, "Address not found. Try adding the town and state, or tap the map.", false);
          place({ lat: parseFloat(j[0].lat), lng: parseFloat(j[0].lon) }, true);
        } catch { say(locEl, "Couldn't search right now (needs internet). Tap the map to place the pin.", false); }
      });
    }

    $("#acct-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = {
        name: uname, email: $("#a-email").value.trim(), phone: $("#a-phone").value.trim(),
        city: $("#a-city").value.trim(), role: sess ? sess.type : a.role, ecName: $("#a-ecn").value.trim(), ecPhone: $("#a-ecp").value.trim(),
      };
      const msg = $("#a-msg");
      const phoneOk = (p) => !p || /^[+0-9\s-]{8,16}$/.test(p);
      if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) return say(msg, "That email address doesn't look right.", false);
      if (!phoneOk(v.phone) || !phoneOk(v.ecPhone)) return say(msg, "Phone numbers can only contain digits, +, spaces and dashes.", false);
      let newShop = null;
      if (isMech) {
        const g = $("#s-name").value.trim(), ad = $("#s-addr").value.trim();
        if (g || ad || pos) {
          if (!g) return say(msg, "Please enter your shop name.", false);
          if (!ad) return say(msg, "Please enter your shop address.", false);
          if (!v.phone) return say(msg, "Please add a phone number so drivers can call your shop.", false);
          if (!pos) return say(msg, "Please set your shop location (use my location, find from address, or tap the map).", false);
          newShop = { id: "s_" + sess.u.toLowerCase(), garage: g, owner: sess.u, phone: v.phone, address: ad, lat: pos.lat, lng: pos.lng };
        }
      }
      say(msg, "");
      await ResQSite.spin($("#a-save"), 900);
      localStorage.setItem("resq_account", JSON.stringify(v));
      if (isMech) {
        const all = read("resq_shops", {});
        if (newShop) all[sess.u.toLowerCase()] = newShop; else delete all[sess.u.toLowerCase()];
        localStorage.setItem("resq_shops", JSON.stringify(all));
        if (newShop && window.api) { try { await api.saveShop(newShop); } catch (_) {} }
      }
      // pre-fill the driver's vehicle profile if it's still empty
      const veh = read("resq_vehicle", { type: "Car" });
      localStorage.setItem("resq_vehicle", JSON.stringify({ ...veh, name: uname, phone: veh.phone || v.phone }));
      window.dispatchEvent(new Event("resq-account"));
      say(msg, isMech && newShop ? "Saved ✔ Your shop is now visible to nearby drivers." : "Saved ✔");
    });
    $("#signout-session").addEventListener("click", () => ResQAuth.signOut());
  }

  /* ---------------- Security ---------------- */
  function security() {
    const has = ResQSec.hasPin();
    $("#panel").innerHTML = `
      <div class="set-card">
        <h2>Security</h2>
        <p class="sub">Protect your ResQDrive on this device.</p>
        <div class="set-row">
          <div><b>App lock (PIN)</b><small>Ask for a PIN every time the site is opened in a new tab or browser session.</small></div>
          <span class="chip ${has ? "on" : ""}">${has ? "On" : "Off"}</span>
        </div>
        <form id="pin-form" novalidate>
          <div class="form-grid">
            ${has ? `<label class="fld wide">Current PIN<input id="p-cur" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" /></label>` : ""}
            <label class="fld">${has ? "New PIN" : "Choose a PIN"} (4 to 6 digits)<input id="p-new" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" /></label>
            <label class="fld">Confirm PIN<input id="p-conf" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" /></label>
          </div>
          <div class="actions">
            <button class="btn" type="submit">${has ? "Change PIN" : "Turn on app lock"}</button>
            ${has ? `<button class="btn outline" type="button" id="p-lock">Lock now</button><button class="btn outline" type="button" id="p-off">Turn off</button>` : ""}
            <p class="msg" id="p-msg" role="status"></p>
          </div>
        </form>
        <p class="note">The app lock keeps casual users out on a shared phone or computer. Your PIN is never stored in plain text. It is not a replacement for your device's own screen lock.</p>
      </div>

      <div class="set-card">
        <h2>Your data on this device</h2>
        <p class="sub">ResQDrive keeps your account, vehicle and rescue history in this browser only.</p>
        <div class="actions" style="margin-top:0">
          <button class="btn outline" id="d-export">⬇️ Download my data</button>
          <button class="btn outline" id="d-history">🧹 Clear rescue history</button>
          <p class="msg" id="d-msg" role="status"></p>
        </div>
        <h3>Staying safe on the road</h3>
        <ul class="muted" style="margin:0;padding-left:20px">
          <li>Only accept help from mechanics shown as <b>Verified</b> in the app.</li>
          <li>Never share your PIN, OTP or UPI PIN with anyone, including a mechanic.</li>
          <li>On a highway, stay clear of traffic and call NHAI helpline <b>1033</b> in an emergency.</li>
        </ul>
      </div>

      <div class="set-card danger-zone">
        <h2>Danger zone</h2>
        <p class="sub">Erase your account, PIN, vehicle details and rescue history from this device. This cannot be undone.</p>
        <button class="btn danger" id="d-wipe">Delete account &amp; all data</button>
      </div>`;

    const msg = $("#p-msg");
    $("#pin-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const pin = $("#p-new").value, conf = $("#p-conf").value;
      if (has && !(await ResQSec.verify($("#p-cur").value))) return say(msg, "Current PIN is incorrect.", false);
      if (!/^\d{4,6}$/.test(pin)) return say(msg, "PIN must be 4 to 6 digits.", false);
      if (pin !== conf) return say(msg, "PINs don't match.", false);
      await ResQSec.setPin(pin);
      security();
      say($("#p-msg"), has ? "PIN changed ✔" : "App lock is on ✔");
    });
    if (has) {
      $("#p-lock").addEventListener("click", () => ResQSec.lockNow());
      $("#p-off").addEventListener("click", async () => {
        const cur = $("#p-cur").value;
        if (!(await ResQSec.verify(cur))) return say(msg, "Enter your current PIN to turn it off.", false);
        ResQSec.removePin(); security(); say($("#p-msg"), "App lock turned off.");
      });
    }

    const dmsg = $("#d-msg");
    $("#d-export").addEventListener("click", () => {
      const data = {};
      Object.keys(localStorage).filter((k) => k.startsWith("resq_") && k !== "resq_pin").forEach((k) => {
        try { data[k] = JSON.parse(localStorage.getItem(k)); } catch { data[k] = localStorage.getItem(k); }
      });
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: "resqdrive-my-data.json" });
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
      say(dmsg, "Downloaded ✔");
    });
    $("#d-history").addEventListener("click", () => {
      if (!confirm("Clear your rescue history on this device?")) return;
      localStorage.removeItem("resq_demo_db");
      say(dmsg, "Rescue history cleared ✔");
    });
    $("#d-wipe").addEventListener("click", () => {
      if (!confirm("Delete your account and ALL ResQDrive data from this device?")) return;
      const theme = localStorage.getItem("resq_theme");
      ResQSec.wipeAll();
      if (theme) localStorage.setItem("resq_theme", theme); // keep the appearance choice
      location.replace("login.html");
    });
  }

  /* ---------------- Policies ---------------- */
  function policies() {
    const items = [
      ["privacy", "🔏", "Privacy Policy", "What we collect, why, and your choices."],
      ["terms", "📄", "Terms of Service", "The rules for using ResQDrive."],
      ["safety", "🛡️", "Safety & Verification", "How mechanics are verified and how to stay safe."],
      ["data", "💾", "Data & Local Storage", "What is saved in your browser."],
    ];
    $("#panel").innerHTML = `
      <div class="set-card">
        <h2>Policies</h2>
        <p class="sub">Last updated 21 December 2026.</p>
        <div class="policy-cards">
          ${items.map(([id, i, t, d]) => `<a href="policies.html#${id}"><span style="font-size:26px">${i}</span><b>${t}</b><small>${d}</small></a>`).join("")}
        </div>
        <p class="note">Need help or want to report a mechanic? Call NHAI helpline 1033 for highway emergencies.</p>
      </div>`;
  }

  render();
})();