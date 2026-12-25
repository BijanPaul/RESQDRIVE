/* ResQDrive - Mechanic Partner screen */

const Mechanic = (() => {
  const T = {
    en: { title: "Mechanic Partner", newReq: "New Service Requests", distance: "Customer Distance", vehicle: "Vehicle Type", rate: "Local Service Rate", accept: "Accept", reject: "Reject", navigate: "Navigate", sms: "SMS Location", earnings: "Total Earnings", active: "Active Jobs", done: "Mark Complete", none: "No new requests right now." },
    bn: { title: "মেকানিক পার্টনার", newReq: "নতুন সার্ভিস অনুরোধ", distance: "গ্রাহকের দূরত্ব", vehicle: "গাড়ির ধরন", rate: "স্থানীয় সার্ভিস রেট", accept: "গ্রহণ", reject: "বাতিল", navigate: "নেভিগেট", sms: "লোকেশন SMS", earnings: "মোট আয়", active: "চলমান কাজ", done: "সম্পন্ন করুন", none: "এখন কোনো নতুন অনুরোধ নেই।" },
    hi: { title: "मैकेनिक पार्टनर", newReq: "नए सर्विस अनुरोध", distance: "ग्राहक की दूरी", vehicle: "वाहन का प्रकार", rate: "स्थानीय सर्विस रेट", accept: "स्वीकार", reject: "अस्वीकार", navigate: "नेविगेट", sms: "लोकेशन SMS", earnings: "कुल कमाई", active: "चल रहे काम", done: "पूरा करें", none: "अभी कोई नया अनुरोध नहीं।" },
  };

  let root, mechId = "m1", lang = "en", mechanics = [], timer = null, home = null, shop = null;
  const $ = (s) => root.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  async function mount(el) {
    root = el;
    mechanics = await api.mechanics().catch(() => []);
    const s = api.myShop();
    shop = s && s.garage && typeof s.lat === "number" && typeof s.lng === "number" ? s : null;
    if (shop) mechId = shop.id;
    render(s);
    refresh();
    timer = setInterval(refresh, 3000);
  }
  function unmount() { clearInterval(timer); if (window.ResQMap) ResQMap.close(); }

  function render(saved) {
    const t = T[lang];
    if (saved !== undefined) render.saved = saved;
    const hasPartial = render.saved && !shop;
    root.innerHTML = `
      <div class="screen mech">
        <header class="mech-head"><span class="hat">👷</span><h1>${t.title}</h1></header>
        ${shop ? `
        <div class="shop-head">
          <strong>🔧 ${esc(shop.garage)}</strong>
          <small>${shop.address ? "📍 " + esc(shop.address) + " · " : ""}📞 ${esc(shop.phone || "")}</small>
        </div>` : `
        <div class="shop-note">
          <b>Add your shop to get real requests.</b>
          <span>${hasPartial ? "Your shop needs a location on the map. " : ""}Open <a href="settings.html#account">Settings → Account</a> and fill in your shop name, address and location. Until then you can try a demo garage below.</span>
        </div>`}
        <div class="row">
          ${shop ? "" : `<select id="garage" class="garage" aria-label="Demo garage">
            ${mechanics.map((m) => `<option value="${m.id}" ${m.id === mechId ? "selected" : ""}>${esc(m.garage)}</option>`).join("")}
          </select>`}
          <select id="lang">
            <option value="en" ${lang === "en" ? "selected" : ""}>English</option>
            <option value="bn" ${lang === "bn" ? "selected" : ""}>বাংলা</option>
            <option value="hi" ${lang === "hi" ? "selected" : ""}>हिन्दी</option>
          </select>
        </div>
        <div id="lists"></div>
        <div class="earnings">📈 ${t.earnings}<b id="earn">₹—</b></div>
      </div>`;
    if ($("#garage")) $("#garage").onchange = (e) => { mechId = e.target.value; refresh(); };
    $("#lang").onchange = (e) => { lang = e.target.value; render(); refresh(); };
  }

  async function refresh() {
    if (!root || !$("#lists")) return;
    try {
      const [info, reqs, active] = await Promise.all([api.mechanic(mechId), api.mechanicRequests(mechId), api.mechanicActive(mechId)]);
      home = info.lat != null ? { lat: info.lat, lng: info.lng, name: info.garage } : null;
      $("#earn").textContent = "₹" + info.earnings;
      renderLists(reqs, active);
    } catch {}
  }

  function renderLists(reqs, active) {
    const t = T[lang];
    $("#lists").innerHTML = `
      <div class="banner">⚒ ${t.newReq} <span class="badge">${reqs.length}</span></div>
      ${reqs.length === 0 ? `<p class="muted">${t.none}</p>` : ""}
      ${reqs.map((r) => `
        <div class="req">
          <strong>${esc(r.issueLabel)}</strong>
          <p>📍 ${t.distance}: <b>${r.distanceKm} km</b></p>
          <p>🚗 ${t.vehicle}: <b>${esc(r.vehicleType)}</b></p>
          <p>₹ ${t.rate}: <b>₹${r.rate}</b></p>
          <div class="row">
            <button class="accept" data-act="accept" data-id="${r.id}">✔ ${t.accept}</button>
            <button class="reject" data-act="reject" data-id="${r.id}">✖ ${t.reject}</button>
          </div>
        </div>`).join("")}
      ${active.length ? `<div class="banner">${t.active}</div>` : ""}
      ${active.map((r) => {
        const body = `ResQDrive mechanic on the way. Location: https://maps.google.com/?q=${r.customerLat},${r.customerLng}`;
        const sms = `sms:${r.customerPhone || ""}?body=${encodeURIComponent(body)}`;
        return `
        <div class="req">
          <strong>${esc(r.issueLabel)}</strong> · ${esc(r.vehicleType)} · ₹${r.rate}
          <div class="row">
            <button type="button" class="soft" data-nav data-lat="${r.customerLat}" data-lng="${r.customerLng}" data-label="${esc(r.issueLabel)} · ${esc(r.vehicleType)}" data-cust="${esc(r.customerName || "")}">➤ ${t.navigate}</button>
            <a class="soft" href="${sms}">💬 ${t.sms}</a>
          </div>
          <button class="accept full" data-act="complete" data-id="${r.id}">${t.done}</button>
        </div>`;
      }).join("")}`;

    $("#lists").querySelectorAll("[data-nav]").forEach((b) => {
      b.onclick = () => ResQMap.open({
        dest: { lat: parseFloat(b.dataset.lat), lng: parseFloat(b.dataset.lng) },
        garage: home, label: b.dataset.label, custName: b.dataset.cust, lang,
      });
    });

    $("#lists").querySelectorAll("[data-act]").forEach((b) => {
      b.onclick = async () => {
        const { act, id } = b.dataset;
        try {
          if (act === "accept") await api.accept(id, mechId);
          if (act === "reject") await api.reject(id, mechId);
          if (act === "complete") await api.complete(id);
        } catch (e) { alert(e.message); }
        refresh();
      };
    });
  }

  return { mount, unmount };
})();