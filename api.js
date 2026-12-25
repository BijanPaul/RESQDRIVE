/* ResQDrive - data layer.
 * Talks to the Node/Express server (server/index.js) when it is running.
 * If the server is not reachable, it falls back to a DEMO MODE that stores
 * everything in localStorage, so you can open index.html in two browser tabs
 * (one Driver, one Mechanic) and the whole flow still works.
 */

const API_BASE = window.RESQ_API || "http://localhost:5000/api";
const DEFAULT_LOCATION = { lat: 23.6739, lng: 86.9524 }; // Asansol, West Bengal

const ISSUES = {
  battery: { label: "Battery Breakdown", rate: { Car: 300, Bike: 150, Truck: 600 } },
  engine: { label: "Engine Overheating", rate: { Car: 400, Bike: 200, Truck: 800 } },
  tyre: { label: "Tyre Puncture", rate: { Car: 250, Bike: 100, Truck: 500 } },
  towing: { label: "Towing", rate: { Car: 1200, Bike: 500, Truck: 3000 } },
  fuel: { label: "Out of Fuel", rate: { Car: 200, Bike: 100, Truck: 400 } },
};

const MECHANICS = [
  { id: "m1", garage: "Maa Tara Auto Garage", owner: "Ramesh Das", phone: "+919000000001", address: "Asansol, West Bengal", lat: 23.6889, lng: 86.9661, verified: true, services: ["battery", "engine", "tyre", "fuel"], earnings: 1250 },
  { id: "m2", garage: "Highway Rescue Motors", owner: "Sk Imran", phone: "+919000000002", address: "Durgapur, West Bengal", lat: 23.5204, lng: 87.3119, verified: true, services: ["battery", "tyre", "towing", "engine"], earnings: 3400 },
  { id: "m3", garage: "Bengal Tyre & Battery Point", owner: "Prasenjit Roy", phone: "+919000000003", address: "Dhanbad, Jharkhand", lat: 23.7957, lng: 86.4304, verified: true, services: ["battery", "tyre", "fuel"], earnings: 820 },
];

/* Shops added by Mechanic Partner users (Settings > Account) live in localStorage "resq_shops",
 * keyed by lower-case username. In demo mode they join the built-in garages above. */
function readShops() { try { return JSON.parse(localStorage.getItem("resq_shops")) || {}; } catch { return {}; } }
function registeredShops() {
  return Object.values(readShops())
    .filter((s) => s && s.garage && typeof s.lat === "number" && typeof s.lng === "number")
    .map((s) => ({ verified: true, services: ["battery", "engine", "tyre", "fuel", "towing"], earnings: 0, ...s }));
}
const allMechanics = () => MECHANICS.concat(registeredShops());
function myShop() {
  try {
    const u = (JSON.parse(sessionStorage.getItem("resq_session")) || {}).u;
    return u ? readShops()[u.toLowerCase()] || null : null;
  } catch { return null; }
}

/* ---------------- helpers ---------------- */

function haversineKm(lat1, lng1, lat2, lng2) {
  const rad = (d) => (d * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}
const round1 = (n) => Math.round(n * 10) / 10;

function getLocation() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({ ...DEFAULT_LOCATION, fallback: true });
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve({ ...DEFAULT_LOCATION, fallback: true }),
      { timeout: 6000 }
    );
  });
}

/* ---------------- server calls ---------------- */

class NetworkError extends Error {}

async function http(path, options = {}) {
  let res;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    res = await fetch(API_BASE + path, {
      headers: { "Content-Type": "application/json" },
      signal: ctrl.signal,
      ...options,
    });
    clearTimeout(t);
  } catch {
    throw new NetworkError("Server unreachable");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed (" + res.status + ")");
  return data;
}

/* ---------------- demo mode (localStorage) ---------------- */

const DB_KEY = "resq_demo_db";

function db() {
  try {
    const d = JSON.parse(localStorage.getItem(DB_KEY));
    if (d) return d;
  } catch {}
  return { requests: [], earnings: Object.fromEntries(MECHANICS.map((m) => [m.id, m.earnings])) };
}
const save = (d) => localStorage.setItem(DB_KEY, JSON.stringify(d));
const mech = (id) => allMechanics().find((m) => m.id === id);

function publicRequest(r) {
  const m = mech(r.mechanicId);
  const c = r.candidates.find((x) => x.id === r.mechanicId);
  return {
    id: r.id, issue: r.issue, issueLabel: r.issueLabel, vehicleType: r.vehicleType,
    rate: r.rate, status: r.status, createdAt: r.createdAt,
    mechanic: m && {
      id: m.id, garage: m.garage, owner: m.owner, phone: m.phone, address: m.address || "", lat: m.lat, lng: m.lng,
      distanceKm: c && c.distanceKm, etaMin: c && Math.max(5, Math.round((c.distanceKm / 30) * 60)),
    },
    nearby: r.candidates.map((cd) => {
      const n = mech(cd.id);
      return n && { id: n.id, garage: n.garage, owner: n.owner, phone: n.phone, address: n.address || "", lat: n.lat, lng: n.lng, distanceKm: cd.distanceKm };
    }).filter(Boolean),
  };
}

const mock = {
  config: () => ({ nhaiHelpline: "1033", smsNumber: "+919999999999" }),
  rates: () => Object.entries(ISSUES).map(([key, v]) => ({ key, label: v.label, rate: v.rate })),
  mechanics: () => allMechanics().filter((m) => m.verified).map(({ id, garage, owner }) => ({ id, garage, owner })),
  mechanic: (id) => {
    const m = mech(id);
    return { id, garage: m.garage, owner: m.owner, phone: m.phone, address: m.address || "", lat: m.lat, lng: m.lng, earnings: db().earnings[id] || 0 };
  },
  createRequest: (b) => {
    const d = db();
    const candidates = allMechanics().filter((m) => m.verified && m.services.includes(b.issue))
      .map((m) => ({ id: m.id, distanceKm: round1(haversineKm(b.lat, b.lng, m.lat, m.lng)) }))
      .sort((a, z) => a.distanceKm - z.distanceKm)
      .slice(0, 3);
    const r = {
      id: "r" + Date.now() + Math.floor(Math.random() * 1000),
      issue: b.issue, issueLabel: ISSUES[b.issue].label, vehicleType: b.vehicleType || "Car",
      lat: b.lat, lng: b.lng, phone: b.phone || "", name: b.name || "", rate: ISSUES[b.issue].rate[b.vehicleType || "Car"],
      status: candidates.length ? "pending" : "unassigned", candidates, rejectedBy: [],
      mechanicId: null, createdAt: new Date().toISOString(),
    };
    d.requests.push(r);
    save(d);
    return publicRequest(r);
  },
  getRequest: (id) => publicRequest(db().requests.find((r) => r.id === id)),
  history: (phone) => db().requests.filter((r) => !phone || r.phone === phone).map(publicRequest).reverse(),
  mechanicRequests: (id) =>
    db().requests
      .filter((r) => r.status === "pending" && r.candidates.some((c) => c.id === id) && !r.rejectedBy.includes(id))
      .map((r) => ({
        id: r.id, issueLabel: r.issueLabel, vehicleType: r.vehicleType, rate: r.rate,
        distanceKm: r.candidates.find((c) => c.id === id).distanceKm,
        customerLat: r.lat, customerLng: r.lng, customerPhone: r.phone, customerName: r.name || "",
      })),
  mechanicActive: (id) =>
    db().requests.filter((r) => r.status === "accepted" && r.mechanicId === id)
      .map((r) => ({ id: r.id, issueLabel: r.issueLabel, vehicleType: r.vehicleType, rate: r.rate, customerLat: r.lat, customerLng: r.lng, customerPhone: r.phone, customerName: r.name || "" })),
  accept: (id, mechanicId) => {
    const d = db();
    const r = d.requests.find((x) => x.id === id);
    if (r.status !== "pending") throw new Error("Request already taken");
    r.status = "accepted";
    r.mechanicId = mechanicId;
    save(d);
    return publicRequest(r);
  },
  reject: (id, mechanicId) => {
    const d = db();
    const r = d.requests.find((x) => x.id === id);
    if (!r.rejectedBy.includes(mechanicId)) r.rejectedBy.push(mechanicId);
    if (r.status === "pending" && r.candidates.every((c) => r.rejectedBy.includes(c.id))) r.status = "unassigned";
    save(d);
    return publicRequest(r);
  },
  complete: (id) => {
    const d = db();
    const r = d.requests.find((x) => x.id === id);
    if (r.status !== "accepted") throw new Error("Not an active job");
    r.status = "completed";
    d.earnings[r.mechanicId] = (d.earnings[r.mechanicId] || 0) + r.rate;
    save(d);
    return publicRequest(r);
  },
};

/* ---------------- public api (server first, demo fallback) ---------------- */

let demoMode = false;
const listeners = [];

async function call(serverFn, mockFn) {
  if (!demoMode) {
    try {
      const out = await serverFn();
      notify();
      return out;
    } catch (e) {
      if (!(e instanceof NetworkError)) throw e;
      demoMode = true;
      notify();
    }
  }
  return mockFn();
}
function notify() { listeners.forEach((f) => f(demoMode)); }

const post = (path, body) => http(path, { method: "POST", body: JSON.stringify(body || {}) });

const api = {
  onMode: (f) => listeners.push(f),
  myShop,
  saveShop: (shop) => call(() => post("/mechanics/register", shop), () => ({ ok: true })),
  config: () => call(() => http("/config"), () => mock.config()),
  rates: () => call(() => http("/rates"), () => mock.rates()),
  mechanics: () => call(() => http("/mechanics"), () => mock.mechanics()),
  mechanic: (id) => call(() => http("/mechanics/" + id), () => mock.mechanic(id)),
  createRequest: (b) => call(() => post("/requests", b), () => mock.createRequest(b)),
  getRequest: (id) => call(() => http("/requests/" + id), () => mock.getRequest(id)),
  history: (phone) => call(() => http("/requests?phone=" + encodeURIComponent(phone || "")), () => mock.history(phone)),
  mechanicRequests: (id) => call(() => http("/mechanics/" + id + "/requests"), () => mock.mechanicRequests(id)),
  mechanicActive: (id) => call(() => http("/mechanics/" + id + "/active"), () => mock.mechanicActive(id)),
  accept: (id, m) => call(() => post("/requests/" + id + "/accept", { mechanicId: m }), () => mock.accept(id, m)),
  reject: (id, m) => call(() => post("/requests/" + id + "/reject", { mechanicId: m }), () => mock.reject(id, m)),
  complete: (id) => call(() => post("/requests/" + id + "/complete"), () => mock.complete(id)),
};