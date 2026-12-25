/* ResQDrive - Driver (customer) screens */

const Customer = (() => {
  const ISSUE_UI = {
    battery: { label: "Battery Breakdown", icon: "🔋" },
    engine: { label: "Engine Overheating", icon: "🌡️" },
    tyre: { label: "Tyre Puncture", icon: "🛞" },
  };

  let root, tab = "rescue", issue = "battery", loc = null, job = null, timer = null;
  let config = { nhaiHelpline: "1033", smsNumber: "" };

  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (sel) => root.querySelector(sel);
  // the driver's name always comes from the signed-in account and cannot be edited
  const myName = (v) => { const s = window.ResQAuth && ResQAuth.session(); return (s && s.u) || v.name || ""; };

  function mount(el) {
    root = el;
    render();
    api.config().then((c) => { config = c; if (tab === "rescue") renderTab(); });
    getLocation().then((l) => { loc = l; if (tab === "rescue") renderTab(); });
  }
  function unmount() { clearInterval(timer); }

  function render() {
    root.innerHTML = `
      <div class="screen">
        <nav class="tabs">
          ${[["rescue", "🏠", "Rescue"], ["rates", "🏷️", "Rates"], ["vehicle", "🚗", "Vehicle"], ["logbook", "📖", "Logbook"]]
            .map(([k, i, l]) => `<button data-tab="${k}" class="${tab === k ? "on" : ""}"><span>${i}</span>${l}</button>`).join("")}
        </nav>
        <main id="view"></main>
      </div>`;
    root.querySelectorAll(".tabs button").forEach((b) =>
      b.addEventListener("click", () => { tab = b.dataset.tab; render(); })
    );
    renderTab();
  }

  function renderTab() {
    ({ rescue: renderRescue, rates: renderRates, vehicle: renderVehicle, logbook: renderLogbook })[tab]();
  }

  /* ---------- Rescue ---------- */
  function renderRescue() {
    const smsHref = loc
      ? `sms:${config.smsNumber}?body=${encodeURIComponent(`RESQ ${issue.toUpperCase()} ${loc.lat.toFixed(5)},${loc.lng.toFixed(5)}`)}`
      : "#";
    const locText = loc ? `${loc.lat.toFixed(3)}, ${loc.lng.toFixed(3)}${loc.fallback ? " (default)" : ""}` : "Getting location…";

    $("#view").innerHTML = `
      <button class="alert-card" id="issue-main">
        <span class="warn">⚠️</span>
        <div><strong>${ISSUE_UI[issue].label}</strong><small>${locText}</small></div>
        <span class="chev">›</span>
      </button>
      <div class="grid">
        <button class="tile ${issue === "engine" ? "sel" : ""}" data-issue="engine"><span>${ISSUE_UI.engine.icon}</span>Engine Overheating</button>
        <button class="tile ${issue === "tyre" ? "sel" : ""}" data-issue="tyre"><span>${ISSUE_UI.tyre.icon}</span>Tyre Puncture</button>
        <a class="tile" href="tel:${esc(config.nhaiHelpline)}"><span>📞</span>Call NHAI</a>
        <a class="tile" href="${smsHref}"><span>💬</span>Offline SMS Rescue</a>
      </div>
      <button class="primary" id="find">📍 Nearest Verified Mechanic ›</button>
      <p class="error" id="err"></p>
      <div id="status"></div>`;

    $("#issue-main").onclick = () => { issue = "battery"; renderRescue(); };
    root.querySelectorAll("[data-issue]").forEach((b) => (b.onclick = () => { issue = b.dataset.issue; renderRescue(); }));
    $("#find").onclick = requestMechanic;
    renderStatus();
  }

  async function requestMechanic() {
    const v = load("resq_vehicle", { type: "Car", phone: "", name: "" });
    $("#err").textContent = "";
    try {
      const l = loc || (await getLocation());
      job = await api.createRequest({ issue, vehicleType: v.type, lat: l.lat, lng: l.lng, phone: v.phone, name: myName(v) });
      renderStatus();
      clearInterval(timer);
      timer = setInterval(async () => {
        try {
          job = await api.getRequest(job.id);
          if (tab === "rescue") renderStatus();
          if (["completed", "unassigned"].includes(job.status)) clearInterval(timer);
        } catch {}
      }, 3000);
    } catch (e) {
      $("#err").textContent = e.message;
    }
  }

  const shopCard = (m, accepted) => `
    <div class="shop-card ${accepted ? "on" : ""}">
      <strong>🔧 ${esc(m.garage)}</strong>
      ${m.address ? `<p>📍 ${esc(m.address)}</p>` : ""}
      <p>📞 <a href="tel:${esc(m.phone)}">${esc(m.phone)}</a>${m.owner ? ` · ${esc(m.owner)}` : ""}</p>
      ${m.distanceKm != null ? `<p class="muted">${m.distanceKm} km away${m.etaMin ? ` · ETA ~${m.etaMin} min` : ""}</p>` : ""}
      <div class="row">
        <button type="button" class="soft" data-shop-nav data-id="${esc(m.id)}">➤ Navigate</button>
        <a class="soft" href="tel:${esc(m.phone)}">📞 Call</a>
      </div>
    </div>`;

  function openShopMap(m) {
    const v = load("resq_vehicle", {});
    const l = loc || DEFAULT_LOCATION;
    ResQMap.open({
      mode: "shop",
      dest: { lat: m.lat, lng: m.lng, name: m.garage, address: m.address, phone: m.phone },
      start: { lat: l.lat, lng: l.lng, name: "You" + (v.name ? ": " + v.name : "") },
      lang: "en",
    });
  }

  function renderStatus() {
    const box = $("#status");
    if (!box || !job) return;
    const busy = ["pending", "accepted"].includes(job.status);
    $("#find").disabled = busy;
    let html = "";
    if (job.status === "pending")
      html = `<p>🔎 Request sent to the nearest verified mechanics… Estimated charge ₹${job.rate}</p>
              ${(job.nearby || []).map((m) => shopCard(m, false)).join("")}`;
    if (job.status === "unassigned")
      html = `<p>😔 No mechanic accepted. Call NHAI at <a href="tel:${esc(config.nhaiHelpline)}">${esc(config.nhaiHelpline)}</a>.</p>`;
    if (job.status === "accepted" && job.mechanic)
      html = `<p>✅ <strong>${esc(job.mechanic.garage)}</strong> accepted your request. Estimated charge ₹${job.rate}</p>
              ${shopCard(job.mechanic, true)}`;
    if (job.status === "completed") html = `<p>🎉 Service complete. Drive safe!</p>`;
    box.innerHTML = `<div class="status-card">${html}</div>`;
    box.querySelectorAll("[data-shop-nav]").forEach((b) => {
      b.onclick = () => {
        const m = job.mechanic && job.mechanic.id === b.dataset.id ? job.mechanic : (job.nearby || []).find((x) => x.id === b.dataset.id);
        if (m) openShopMap(m);
      };
    });
  }

  /* ---------- Rates ---------- */
  async function renderRates() {
    $("#view").innerHTML = `<div class="panel"><h2>Local Service Rates (₹)</h2><p class="muted">Loading…</p></div>`;
    const rates = await api.rates();
    $("#view").innerHTML = `
      <div class="panel"><h2>Local Service Rates (₹)</h2>
        <table>
          <thead><tr><th>Service</th><th>Bike</th><th>Car</th><th>Truck</th></tr></thead>
          <tbody>${rates.map((r) => `<tr><td>${esc(r.label)}</td><td>${r.rate.Bike}</td><td>${r.rate.Car}</td><td>${r.rate.Truck}</td></tr>`).join("")}</tbody>
        </table>
      </div>`;
  }

  /* ---------- Vehicle ---------- */
  function renderVehicle() {
    const v = load("resq_vehicle", { type: "Car", plate: "", model: "", phone: "", name: "" });
    $("#view").innerHTML = `
      <div class="panel"><h2>My Vehicle</h2>
        <label>Your name<input id="v-name" value="${esc(myName(v))}" readonly aria-readonly="true" title="Your name comes from your account and can't be changed" class="locked" /></label>
        <label>Phone<input id="v-phone" inputmode="tel" value="${esc(v.phone)}" /></label>
        <label>Vehicle type
          <select id="v-type">${["Bike", "Car", "Truck"].map((t) => `<option ${v.type === t ? "selected" : ""}>${t}</option>`).join("")}</select>
        </label>
        <label>Model<input id="v-model" value="${esc(v.model)}" /></label>
        <label>Number plate<input id="v-plate" value="${esc(v.plate)}" /></label>
        <button class="primary" id="v-save">Save</button>
        <p class="ok" id="v-ok"></p>
      </div>`;
    $("#v-save").onclick = async () => {
      const btn = $("#v-save");
      $("#v-ok").textContent = "";
      localStorage.setItem("resq_vehicle", JSON.stringify({
        name: $("#v-name").value, phone: $("#v-phone").value, type: $("#v-type").value,
        model: $("#v-model").value, plate: $("#v-plate").value,
      }));
      await ResQSite.spin(btn, 900);
      $("#v-ok").textContent = "Saved ✔";
    };
  }

  /* ---------- Logbook ---------- */
  async function renderLogbook() {
    $("#view").innerHTML = `<div class="panel"><h2>Logbook</h2><p class="muted">Loading…</p></div>`;
    const items = await api.history(load("resq_vehicle", {}).phone);
    $("#view").innerHTML = `
      <div class="panel"><h2>Logbook</h2>
        ${items.length === 0 ? `<p class="muted">No rescues yet.</p>` : ""}
        ${items.map((r) => `
          <div class="log"><strong>${esc(r.issueLabel)}</strong>
            <span class="pill ${r.status}">${r.status}</span>
            <small>${new Date(r.createdAt).toLocaleString()} · ₹${r.rate}${r.mechanic ? " · " + esc(r.mechanic.garage) : ""}</small>
          </div>`).join("")}
      </div>`;
  }

  return { mount, unmount };
})();