/* ResQDrive - in-page navigation map (Leaflet + OpenStreetMap + OSRM routing).
 * Free and needs no API key. The map tiles and the road route need internet;
 * without it you still get the pins, a straight line and the distance.
 */
const ResQMap = (() => {
  const TXT = {
    en: { title: "Navigate to customer", dist: "Distance", eta: "ETA", me: "📍 Use my location", garage: "🔧 From my garage", gm: "Open in Google Maps", close: "Close", you: "You", cust: "Customer", route: "Finding the best road route…", straight: "Straight-line distance (road route unavailable)", offline: "Map tiles need internet. The pins and distance are still shown.", gps: "Couldn't get your location. Allow location access in the browser." },
    bn: { title: "গ্রাহকের কাছে নেভিগেট", dist: "দূরত্ব", eta: "আনুমানিক সময়", me: "📍 আমার লোকেশন", garage: "🔧 আমার গ্যারেজ থেকে", gm: "Google Maps-এ খুলুন", close: "বন্ধ", you: "আপনি", cust: "গ্রাহক", route: "সেরা রাস্তা খোঁজা হচ্ছে…", straight: "সরলরেখার দূরত্ব (রাস্তার রুট পাওয়া যায়নি)", offline: "ম্যাপ দেখতে ইন্টারনেট লাগবে।", gps: "আপনার লোকেশন পাওয়া যায়নি।" },
    hi: { title: "ग्राहक तक नेविगेट", dist: "दूरी", eta: "अनुमानित समय", me: "📍 मेरी लोकेशन", garage: "🔧 मेरे गैरेज से", gm: "Google Maps में खोलें", close: "बंद करें", you: "आप", cust: "ग्राहक", route: "सबसे अच्छा रास्ता खोज रहे हैं…", straight: "सीधी दूरी (सड़क रूट उपलब्ध नहीं)", offline: "मैप देखने के लिए इंटरनेट चाहिए।", gps: "आपकी लोकेशन नहीं मिली।" },
  };
  TXT.en.titleShop = "Navigate to mechanic shop"; TXT.en.shop = "Mechanic shop"; TXT.en.youAre = "You";
  TXT.bn.titleShop = "মেকানিকের দোকানে নেভিগেট"; TXT.bn.shop = "মেকানিক শপ"; TXT.bn.youAre = "আপনি";
  TXT.hi.titleShop = "मैकेनिक की दुकान तक नेविगेट"; TXT.hi.shop = "मैकेनिक की दुकान"; TXT.hi.youAre = "आप";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const km = (m) => (m / 1000).toFixed(m < 10000 ? 1 : 0) + " km";
  const mins = (s) => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + (m % 60) + " min"; };
  const haversine = (a, b) => {
    const r = (d) => (d * Math.PI) / 180, R = 6371000;
    const x = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  };

  let overlay = null, map = null, onKey = null;

  function close() {
    if (map) { map.remove(); map = null; }
    if (overlay) { overlay.remove(); overlay = null; }
    if (onKey) { document.removeEventListener("keydown", onKey); onKey = null; }
    document.body.style.overflow = "";
  }

  /* opts: { dest:{lat,lng}, garage:{lat,lng,name}, label, lang }
   * Mechanic -> customer: dest = customer, garage = the mechanic's shop (start).
   * Driver -> shop: mode "shop", dest = shop {name, address, phone}, start = driver {lat,lng,name}. */
  function open(opts) {
    if (window.ResQSite && ResQSite.loadLeaflet) ResQSite.loadLeaflet().then(() => openNow(opts), () => openNow(opts));
    else openNow(opts);
  }

  function openNow(opts) {
    close();
    const t = { ...TXT.en, ...(TXT[opts.lang] || {}) };
    const dest = opts.dest;
    const toShop = opts.mode === "shop";
    let start = opts.start ? { lat: opts.start.lat, lng: opts.start.lng } : opts.garage ? { lat: opts.garage.lat, lng: opts.garage.lng } : null;
    let startName = opts.start ? opts.start.name || t.you : opts.garage ? opts.garage.name : t.you;
    let startMode = opts.start ? "me" : "garage";
    let routeLayer = null, startMarker = null, seq = 0;

    overlay = document.createElement("div");
    overlay.className = "map-modal";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.innerHTML = `
      <div class="map-box">
        <div class="map-top">
          <b>🧭 ${esc(toShop ? t.titleShop : t.title)}</b>
          <button class="map-x" aria-label="${esc(t.close)}">✕</button>
        </div>
        <div class="map-view" id="map-view"></div>
        <div class="map-info">
          <div class="map-stats"><span>${esc(t.dist)}: <b id="m-dist">…</b></span><span>${esc(t.eta)}: <b id="m-eta">…</b></span></div>
          <p class="map-note" id="m-note">${esc(t.route)}</p>
          <div class="map-actions">
            ${opts.garage ? `<button class="soft" id="m-garage">${esc(t.garage)}</button>` : ""}
            <button class="soft" id="m-me">${esc(t.me)}</button>
            <a class="soft" id="m-gm" target="_blank" rel="noreferrer">↗ ${esc(t.gm)}</a>
          </div>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    document.body.style.overflow = "hidden";
    const $ = (s) => overlay.querySelector(s);
    $(".map-x").onclick = close;
    overlay.addEventListener("mousedown", (e) => { if (e.target === overlay) close(); });
    onKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);

    if (typeof L === "undefined") {
      $("#map-view").innerHTML = `<p class="map-fallback">The map library (leaflet.js) did not load. Make sure leaflet.js and leaflet.css are in the same folder as the website.</p>`;
      $("#m-gm").href = gmapsUrl();
      return;
    }

    const icon = (emoji, cls) => L.divIcon({ className: "pin " + cls, html: `<span><i>${emoji}</i></span>`, iconSize: [38, 38], iconAnchor: [19, 36], popupAnchor: [0, -32] });
    map = L.map($("#map-view"), { zoomControl: true }).setView([dest.lat, dest.lng], 13);
    const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);
    let tileErr = 0;
    tiles.on("tileerror", () => { if (++tileErr === 3) $("#m-note").textContent = t.offline; });

    const destTitle = toShop ? (opts.dest.name || t.shop) : t.cust + (opts.custName ? ": " + opts.custName : "");
    const destSub = toShop ? [opts.dest.address, opts.dest.phone].filter(Boolean).join("<br>") : esc(opts.label || "");
    const destPopup = `<b>${esc(destTitle)}</b>` + (destSub ? "<br>" + (toShop ? [opts.dest.address, opts.dest.phone].filter(Boolean).map(esc).join("<br>") : destSub) : "");
    L.marker([dest.lat, dest.lng], { icon: icon(toShop ? "🔧" : "🚗", toShop ? "me" : "cust") }).addTo(map)
      .bindPopup(destPopup).bindTooltip(esc(toShop ? (opts.dest.name || t.shop) : t.cust + (opts.custName ? ": " + opts.custName : "")), { permanent: true, direction: "top", offset: [0, -34], className: "pin-tip" });
    setTimeout(() => map && map.invalidateSize(), 60);

    function gmapsUrl() {
      const o = start ? `&origin=${start.lat},${start.lng}` : "";
      return `https://www.google.com/maps/dir/?api=1${o}&destination=${dest.lat},${dest.lng}&travelmode=driving`;
    }

    async function draw() {
      if (!map) return;
      const my = ++seq;
      if (routeLayer) { map.removeLayer(routeLayer); routeLayer = null; }
      if (startMarker) { map.removeLayer(startMarker); startMarker = null; }
      $("#m-gm").href = gmapsUrl();
      if (!start) { $("#m-dist").textContent = "–"; $("#m-eta").textContent = "–"; $("#m-note").textContent = ""; map.setView([dest.lat, dest.lng], 14); return; }
      startMarker = L.marker([start.lat, start.lng], { icon: icon(startMode === "garage" ? "🔧" : toShop ? "🚗" : "📍", startMode === "garage" || !toShop ? "me" : "cust") }).addTo(map).bindPopup(`<b>${esc(startName)}</b>`)
        .bindTooltip(esc(startMode === "garage" ? (t.shop + ": " + startName) : startName), { permanent: true, direction: "top", offset: [0, -34], className: "pin-tip" });
      const bounds = L.latLngBounds([[start.lat, start.lng], [dest.lat, dest.lng]]);
      map.fitBounds(bounds, { padding: [50, 50] });
      $("#m-note").textContent = t.route;
      $("#m-dist").textContent = "…"; $("#m-eta").textContent = "…";
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 7000);
        const url = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${dest.lng},${dest.lat}?overview=full&geometries=geojson`;
        const res = await fetch(url, { signal: ctrl.signal });
        clearTimeout(timer);
        const data = await res.json();
        if (my !== seq || !map) return;
        if (data.code !== "Ok" || !data.routes.length) throw new Error("no route");
        const r = data.routes[0];
        routeLayer = L.geoJSON(r.geometry, { style: { color: "#FF6A00", weight: 6, opacity: 0.9 } }).addTo(map);
        map.fitBounds(routeLayer.getBounds(), { padding: [50, 50] });
        $("#m-dist").textContent = km(r.distance);
        $("#m-eta").textContent = mins(r.duration);
        $("#m-note").textContent = "";
      } catch {
        if (my !== seq || !map) return;
        const d = haversine(start, dest);
        routeLayer = L.polyline([[start.lat, start.lng], [dest.lat, dest.lng]], { color: "#FF6A00", weight: 5, dashArray: "10 10" }).addTo(map);
        $("#m-dist").textContent = "≈ " + km(d);
        $("#m-eta").textContent = "≈ " + mins((d / 1000 / 30) * 3600);
        $("#m-note").textContent = t.straight;
      }
    }

    const g = $("#m-garage");
    if (g) g.onclick = () => { start = { lat: opts.garage.lat, lng: opts.garage.lng }; startName = opts.garage.name; startMode = "garage"; draw(); };
    $("#m-me").onclick = () => {
      if (!navigator.geolocation) { $("#m-note").textContent = t.gps; return; }
      $("#m-note").textContent = "…";
      navigator.geolocation.getCurrentPosition(
        (p) => { start = { lat: p.coords.latitude, lng: p.coords.longitude }; startName = opts.start ? opts.start.name || t.you : t.you; startMode = "me"; draw(); },
        () => { $("#m-note").textContent = t.gps; },
        { timeout: 8000, enableHighAccuracy: true }
      );
    };
    draw();
  }

  return { open, close };
})();