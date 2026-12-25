import express from "express";
import cors from "cors";
import { randomUUID } from "node:crypto";
import { ISSUES, NHAI_HELPLINE, mechanics, requests } from "./data.js";

const app = express();
const PORT = process.env.PORT || 5000;
const SMS_NUMBER = process.env.RESQ_SMS_NUMBER || "+919999999999";
const MAX_CANDIDATES = 3;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true })); // SMS gateways (Twilio etc.) post form data

/* ---------- helpers ---------- */

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

const round1 = (n) => Math.round(n * 10) / 10;

function nearestMechanics(lat, lng, issue, limit = MAX_CANDIDATES) {
  return mechanics
    .filter((m) => m.verified && m.services.includes(issue))
    .map((m) => ({ ...m, distanceKm: round1(haversineKm(lat, lng, m.lat, m.lng)) }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

function rateFor(issue, vehicleType) {
  return ISSUES[issue]?.rate[vehicleType] ?? ISSUES[issue]?.rate.Car ?? 0;
}

function createRequest({ issue, vehicleType = "Car", lat, lng, phone, name = "Customer" }) {
  const candidates = nearestMechanics(lat, lng, issue);
  const request = {
    id: randomUUID(),
    issue,
    issueLabel: ISSUES[issue].label,
    vehicleType,
    lat,
    lng,
    phone,
    name,
    rate: rateFor(issue, vehicleType),
    status: candidates.length ? "pending" : "unassigned",
    candidates: candidates.map((c) => ({ id: c.id, distanceKm: c.distanceKm })),
    rejectedBy: [],
    mechanicId: null,
    createdAt: new Date().toISOString(),
  };
  requests.push(request);
  return request;
}

function publicRequest(r) {
  const mechanic = mechanics.find((m) => m.id === r.mechanicId);
  const cand = r.candidates.find((c) => c.id === r.mechanicId);
  return {
    id: r.id,
    issue: r.issue,
    issueLabel: r.issueLabel,
    vehicleType: r.vehicleType,
    rate: r.rate,
    status: r.status,
    createdAt: r.createdAt,
    mechanic: mechanic
      ? {
          id: mechanic.id,
          garage: mechanic.garage,
          owner: mechanic.owner,
          phone: mechanic.phone,
          address: mechanic.address || "",
          lat: mechanic.lat,
          lng: mechanic.lng,
          distanceKm: cand?.distanceKm,
          etaMin: cand ? Math.max(5, Math.round((cand.distanceKm / 30) * 60)) : null,
        }
      : null,
    nearby: r.candidates
      .map((c) => {
        const n = mechanics.find((m) => m.id === c.id);
        return n && { id: n.id, garage: n.garage, owner: n.owner, phone: n.phone, address: n.address || "", lat: n.lat, lng: n.lng, distanceKm: c.distanceKm };
      })
      .filter(Boolean),
  };
}

/* ---------- meta ---------- */

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.get("/api/config", (_req, res) =>
  res.json({ nhaiHelpline: NHAI_HELPLINE, smsNumber: SMS_NUMBER })
);

app.get("/api/rates", (_req, res) =>
  res.json(
    Object.entries(ISSUES).map(([key, v]) => ({ key, label: v.label, rate: v.rate }))
  )
);

/* ---------- customer ---------- */

// Nearest verified mechanics for a location (optionally filtered by issue)
app.get("/api/mechanics/nearby", (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  const issue = req.query.issue || "battery";
  if (Number.isNaN(lat) || Number.isNaN(lng))
    return res.status(400).json({ error: "lat and lng are required" });
  const list = nearestMechanics(lat, lng, issue, 10).map((m) => ({
    id: m.id,
    garage: m.garage,
    phone: m.phone,
    distanceKm: m.distanceKm,
    verified: m.verified,
  }));
  res.json(list);
});

// Create a rescue request
app.post("/api/requests", (req, res) => {
  const { issue, vehicleType, lat, lng, phone, name } = req.body;
  if (!ISSUES[issue]) return res.status(400).json({ error: "Unknown issue type" });
  if (typeof lat !== "number" || typeof lng !== "number")
    return res.status(400).json({ error: "lat and lng must be numbers" });
  const r = createRequest({ issue, vehicleType, lat, lng, phone, name });
  res.status(201).json(publicRequest(r));
});

// Customer polls request status
app.get("/api/requests/:id", (req, res) => {
  const r = requests.find((x) => x.id === req.params.id);
  if (!r) return res.status(404).json({ error: "Not found" });
  res.json(publicRequest(r));
});

// Customer logbook: history by phone
app.get("/api/requests", (req, res) => {
  const { phone } = req.query;
  const list = requests
    .filter((r) => !phone || r.phone === phone)
    .map(publicRequest)
    .reverse();
  res.json(list);
});

/* ---------- mechanic partner ---------- */

app.get("/api/mechanics", (_req, res) =>
  res.json(mechanics.filter((m) => m.verified).map(({ id, garage, owner }) => ({ id, garage, owner })))
);

// A Mechanic Partner registers / updates their shop (Settings > Account)
app.post("/api/mechanics/register", (req, res) => {
  const { id, garage, owner, phone, address, lat, lng } = req.body || {};
  if (!id || !garage || typeof lat !== "number" || typeof lng !== "number")
    return res.status(400).json({ error: "id, garage, lat and lng are required" });
  const clean = (v, n) => String(v ?? "").slice(0, n);
  const shop = { id: clean(id, 60), garage: clean(garage, 80), owner: clean(owner, 60), phone: clean(phone, 20), address: clean(address, 200), lat, lng };
  const existing = mechanics.find((m) => m.id === shop.id);
  if (existing) Object.assign(existing, shop);
  else mechanics.push({ ...shop, verified: true, services: Object.keys(ISSUES), earnings: 0 });
  res.json({ ok: true });
});

app.get("/api/mechanics/:id", (req, res) => {
  const m = mechanics.find((x) => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: "Not found" });
  res.json({ id: m.id, garage: m.garage, owner: m.owner, phone: m.phone, address: m.address || "", lat: m.lat, lng: m.lng, earnings: m.earnings });
});

// New service requests visible to a mechanic
app.get("/api/mechanics/:id/requests", (req, res) => {
  const id = req.params.id;
  const list = requests
    .filter(
      (r) =>
        r.status === "pending" &&
        r.candidates.some((c) => c.id === id) &&
        !r.rejectedBy.includes(id)
    )
    .map((r) => ({
      id: r.id,
      issueLabel: r.issueLabel,
      vehicleType: r.vehicleType,
      rate: r.rate,
      distanceKm: r.candidates.find((c) => c.id === id).distanceKm,
      customerLat: r.lat,
      customerLng: r.lng,
      customerPhone: r.phone,
      customerName: r.name,
      createdAt: r.createdAt,
    }));
  res.json(list);
});

// Mechanic's active (accepted) jobs
app.get("/api/mechanics/:id/active", (req, res) => {
  const list = requests
    .filter((r) => r.status === "accepted" && r.mechanicId === req.params.id)
    .map((r) => ({
      id: r.id,
      issueLabel: r.issueLabel,
      vehicleType: r.vehicleType,
      rate: r.rate,
      customerLat: r.lat,
      customerLng: r.lng,
      customerPhone: r.phone,
      customerName: r.name,
    }));
  res.json(list);
});

app.post("/api/requests/:id/accept", (req, res) => {
  const { mechanicId } = req.body;
  const r = requests.find((x) => x.id === req.params.id);
  if (!r) return res.status(404).json({ error: "Not found" });
  if (r.status !== "pending")
    return res.status(409).json({ error: "Request already taken" });
  if (!r.candidates.some((c) => c.id === mechanicId))
    return res.status(403).json({ error: "Not a candidate for this request" });
  r.status = "accepted";
  r.mechanicId = mechanicId;
  res.json(publicRequest(r));
});

app.post("/api/requests/:id/reject", (req, res) => {
  const { mechanicId } = req.body;
  const r = requests.find((x) => x.id === req.params.id);
  if (!r) return res.status(404).json({ error: "Not found" });
  if (!r.rejectedBy.includes(mechanicId)) r.rejectedBy.push(mechanicId);
  if (r.status === "pending" && r.candidates.every((c) => r.rejectedBy.includes(c.id)))
    r.status = "unassigned";
  res.json(publicRequest(r));
});

app.post("/api/requests/:id/complete", (req, res) => {
  const r = requests.find((x) => x.id === req.params.id);
  if (!r || r.status !== "accepted") return res.status(409).json({ error: "Not an active job" });
  r.status = "completed";
  const m = mechanics.find((x) => x.id === r.mechanicId);
  if (m) m.earnings += r.rate;
  res.json(publicRequest(r));
});

/* ---------- offline SMS rescue ----------
 * Customer sends:   RESQ <ISSUE> <lat>,<lng>
 * Example:          RESQ BATTERY 23.6889,86.9661
 * Point your SMS gateway's inbound webhook (e.g. Twilio) at POST /api/sms/inbound.
 * We reply with TwiML containing the nearest verified mechanic.
 */
app.post("/api/sms/inbound", (req, res) => {
  const from = req.body.From || req.body.from;
  const body = (req.body.Body || req.body.body || "").trim();
  const match = body.match(/^RESQ\s+(\w+)\s+(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i);
  const reply = (msg) => {
    res.type("text/xml").send(`<?xml version="1.0" encoding="UTF-8"?><Response><Message>${msg}</Message></Response>`);
  };
  if (!match)
    return reply("ResQDrive: send RESQ <BATTERY|ENGINE|TYRE|TOWING|FUEL> <lat>,<lng>. For highways call NHAI 1033.");
  const issue = match[1].toLowerCase();
  if (!ISSUES[issue]) return reply("ResQDrive: unknown issue. Use BATTERY, ENGINE, TYRE, TOWING or FUEL.");
  const r = createRequest({
    issue,
    lat: parseFloat(match[2]),
    lng: parseFloat(match[3]),
    phone: from,
  });
  const best = r.candidates[0] && mechanics.find((m) => m.id === r.candidates[0].id);
  if (!best) return reply("ResQDrive: no verified mechanic nearby. Call NHAI helpline 1033.");
  reply(
    `ResQDrive: request sent. Nearest mechanic ${best.garage} (${r.candidates[0].distanceKm} km), call ${best.phone}. Est. Rs ${r.rate}.`
  );
});

app.listen(PORT, () => console.log(`ResQDrive API running on http://localhost:${PORT}`));