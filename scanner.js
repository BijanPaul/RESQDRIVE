// SPDX-License-Identifier: MIT
// ResQDrive + Doctor Driver scanner: warning light photo, severity rating & OBD-II diagnostics.
// To connect your AI/backend, define before this script runs (or anytime):
//   window.analyzeScan = async (file) => "result text";
//     // or: async (file) => ({ severity: "critical" | "warning" | "caution" | "normal", text: "..." });
//   window.analyzeSensors = async (data) => "result text";
//     // or: async (data) => ({ severity: "...", text: "..." });

(() => {
  const SEVERITY = {
    info: {
      rank: -1,
      bars: 0,
      label: "Check details",
      action: "Review the guidance below carefully or consult a mechanic.",
      color: "#020d2d",
      bg: "#58b551",
      border: "#93c5fd"
    },
    normal: {
      rank: 0,
      bars: 0,
      label: "Normal — Low risk",
      action: "No urgent fault detected. Keep monitoring; this does not rule out all issues.",
      color: "#15803d",
      bg: "#f0fdf4",
      border: "#86efac"
    },
    caution: {
      rank: 1,
      bars: 1,
      label: "Caution — Minor",
      action: "Low immediate risk. Check when safe or book an inspection soon.",
      color: "#a16207",
      bg: "#fefce8",
      border: "#fde047"
    },
    warning: {
      rank: 2,
      bars: 2,
      label: "Warning — Moderate to high",
      action: "Drive gently, reduce load, and have a mechanic inspect it soon.",
      color: "#c2410c",
      bg: "#fff7ed",
      border: "#fdba74"
    },
    critical: {
      rank: 3,
      bars: 3,
      label: "Critical — Stop now",
      action: "Stop safely immediately, switch off the engine, and call a mechanic.",
      color: "#b91c1c",
      bg: "#fef2f2",
      border: "#fca5a5"
    }
  };

  const maxSeverity = (a, b) => (SEVERITY[b].rank > SEVERITY[a].rank ? b : a);

  function inferSeverity(text) {
    const s = String(text || "");
    if (/\b(critical|severe|do not drive|don't drive|switch off now|stop safely and switch off|overheating|flashing|brake failure|oil pressure)\b/i.test(s)) {
      return "critical";
    }
    if (/\b(warning|high risk|misfire|alternator|may stall|weak battery|low voltage|get it checked soon|too lean)\b/i.test(s)) {
      return "warning";
    }
    if (/\b(caution|minor|low risk|tyre|tire|monitor|thermostat|catalytic|not in this app)\b/i.test(s)) {
      return "caution";
    }
    return "info";
  }

  function normalizeAiResult(res) {
    if (res && typeof res === "object") {
      const level = SEVERITY[res.severity] ? res.severity : inferSeverity(res.text);
      return { severity: level, text: String(res.text || "") };
    }
    const text = String(res || "");
    return { severity: inferSeverity(text), text };
  }

  function injectStyles() {
    if (document.getElementById("rq-severity-styles")) return;
    const style = document.createElement("style");
    style.id = "rq-severity-styles";
    style.textContent = `
      #scanner-root:not(.app-card) {
        margin: 2rem auto;
        padding: 1.5rem;
        border-radius: 14px;
        background: #0f172a;
        color: #f8fafc;
        border: 1px solid #1e293b;
        box-shadow: 0 10px 30px rgba(2, 6, 23, 0.35);
      }
      #scanner-root h2 {
        margin: 1.25rem 0 0.5rem;
      }
      #scanner-root h2:first-child {
        margin-top: 0;
      }
      #scanner-root label {
        font-weight: 600;
      }
      #scanner-root input,
      #scanner-root select {
        background: #1e293b;
        color: #f8fafc;
        border: 1px solid #334155;
        border-radius: 8px;
      }
      #scanner-root input::placeholder {
        color: #94a3b8;
      }
      #scanner-root button {
        margin: 0.25rem 0.5rem 0.25rem 0;
        padding: 0.55rem 0.95rem;
        border: 1px solid #3b82f6;
        border-radius: 8px;
        background: #2563eb;
        color: #ffffff;
        cursor: pointer;
        font-weight: 600;
      }
      #scanner-root button:hover:not(:disabled) {
        background: #1d4ed8;
      }
      #scanner-root button:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
      .rq-sev-card {
        margin: 0.75rem 0;
        padding: 0.75rem 0.9rem;
        border: 1px solid var(--rq-border, #cbd5e1);
        border-left: 5px solid var(--rq-color, #334155);
        border-radius: 8px;
        background: var(--rq-bg, #f8fafc);
        color: #0f172a;
      }
      .rq-sev-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        flex-wrap: wrap;
        font-weight: 700;
        color: var(--rq-color, #0f172a);
      }
      .rq-sev-meter {
        display: inline-flex;
        gap: 4px;
        align-items: center;
      }
      .rq-sev-bar {
        width: 18px;
        height: 8px;
        border-radius: 3px;
        background: #cbd5e1;
      }
      .rq-sev-bar.active {
        background: var(--rq-color, #334155);
      }
      .rq-sev-action {
        margin: 0.35rem 0 0;
        font-size: 0.95rem;
      }
    `;
    document.head.appendChild(style);
  }

  function createSeverityCard(id) {
    const el = document.createElement("div");
    el.id = id;
    el.className = "rq-sev-card";
    el.hidden = true;
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");

    const header = document.createElement("div");
    header.className = "rq-sev-header";

    const labelEl = document.createElement("span");
    const meter = document.createElement("span");
    meter.className = "rq-sev-meter";
    meter.setAttribute("aria-hidden", "true");
    const bars = [0, 1, 2].map(() => {
      const b = document.createElement("span");
      b.className = "rq-sev-bar";
      meter.appendChild(b);
      return b;
    });

    header.append(labelEl, meter);

    const actionEl = document.createElement("p");
    actionEl.className = "rq-sev-action";

    el.append(header, actionEl);

    return {
      el,
      hide() {
        el.hidden = true;
      },
      show(levelKey, customAction) {
        const meta = SEVERITY[levelKey] || SEVERITY.info;
        el.style.setProperty("--rq-color", meta.color);
        el.style.setProperty("--rq-bg", meta.bg);
        el.style.setProperty("--rq-border", meta.border);
        labelEl.textContent = `Severity: ${meta.label}`;
        actionEl.textContent = customAction || meta.action;
        meter.hidden = levelKey === "info";
        bars.forEach((b, i) => b.classList.toggle("active", i < meta.bars));
        el.hidden = false;
      }
    };
  }

  window.__ResQDriveSev = { SEVERITY, maxSeverity, normalizeAiResult, createSeverityCard };
  injectStyles();
})();

// Dashboard warning light scanner + quick guidance + severity assessment.
(() => {
  const root = document.getElementById("scanner-root");
  if (!root) return;
  const { createSeverityCard, normalizeAiResult } = window.__ResQDriveSev;

  const LIGHTS = {
    "Engine temperature": {
      severity: "critical",
      guidance: "Stop safely and switch off the engine. Never open a hot radiator cap. Request a mechanic."
    },
    "Oil pressure": {
      severity: "critical",
      guidance: "Stop safely and switch off now. Driving on can destroy the engine."
    },
    "Brake warning": {
      severity: "critical",
      guidance: "Check the handbrake is released. If the light stays on or the pedal feels soft, do not drive."
    },
    "Battery / charging": {
      severity: "warning",
      guidance: "The car may stall soon. Turn off extras and get help nearby."
    },
    "Check engine": {
      severity: "warning",
      note: "Critical if the light is flashing — stop safely and call a mechanic. Steady: drive gently and get it checked soon.",
      guidance: "Flashing: stop and request a mechanic. Steady: drive gently and get it checked soon."
    },
    "Tyre pressure": {
      severity: "caution",
      guidance: "Slow down, stop safely and check the tyres."
    }
  };

  root.innerHTML = `
    <h2>Scan a warning light</h2>
    <p>Park safely first, then take a photo of your dashboard.</p>
    <label for="scan-file">Take or choose a photo</label>
    <input id="scan-file" type="file" accept="image/*" capture="environment" style="display:block;max-width:100%;margin:.5rem 0">
    <img id="scan-preview" alt="Your dashboard photo" hidden style="max-width:100%;max-height:240px;border-radius:8px">
    <label for="scan-light" style="display:block;margin-top:1rem">Or pick the light you see</label>
    <select id="scan-light" style="max-width:100%;padding:.5rem;margin-top:.25rem">
      <option value="">Select a warning light</option>
    </select>
    <p id="scan-result" role="status" aria-live="polite"></p>`;

  const $ = (id) => document.getElementById(id);
  const result = $("scan-result"), preview = $("scan-preview"), select = $("scan-light");
  const sevCard = createSeverityCard("scan-severity");
  root.insertBefore(sevCard.el, result);

  const hidePhotoIfDisconnected = () => {
    if (typeof window.analyzeScan === "function") return;
    $("scan-file").hidden = true;
    $("scan-file").style.display = "none";
    root.querySelector('label[for="scan-file"]').hidden = true;
    root.querySelector("p").textContent = "Park safely first, then pick the warning light you see.";
    root.querySelector('label[for="scan-light"]').textContent = "Warning light";
  };
  if (document.readyState === "complete") hidePhotoIfDisconnected();
  else window.addEventListener("load", hidePhotoIfDisconnected);

  Object.keys(LIGHTS).forEach((name) => select.add(new Option(name, name)));

  select.addEventListener("change", () => {
    const info = LIGHTS[select.value];
    if (!info) {
      sevCard.hide();
      result.textContent = "";
      return;
    }
    sevCard.show(info.severity, info.note);
    result.textContent = info.guidance;
  });

  let latest = 0;
  $("scan-file").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    const run = ++latest;
    if (preview.src) URL.revokeObjectURL(preview.src);
    preview.hidden = !file;
    sevCard.hide();
    if (!file) {
      result.textContent = "";
      return;
    }
    preview.src = URL.createObjectURL(file);
    select.value = "";

    if (typeof window.analyzeScan !== "function") {
      result.textContent = "Automatic scanning isn't connected yet. Pick the light from the list below.";
      return;
    }
    result.textContent = "Scanning…";
    try {
      const parsed = normalizeAiResult(await window.analyzeScan(file));
      if (run === latest) {
        sevCard.show(parsed.severity);
        result.textContent = parsed.text;
      }
    } catch {
      if (run === latest) {
        sevCard.hide();
        result.textContent = "Scan failed. Try another photo or pick the light from the list.";
      }
    }
  });
})();

// Fault codes: type one, or read from a BLE ELM327 OBD-II adapter, with Doctor Driver severity scoring.
(() => {
  const root = document.getElementById("scanner-root");
  if (!root) return;
  const { SEVERITY, maxSeverity, normalizeAiResult, createSeverityCard } = window.__ResQDriveSev;

  const KNOWN = {
    P0115: { text: "Coolant temperature sensor circuit", severity: "warning" },
    P0128: { text: "Engine not reaching normal temperature (often thermostat)", severity: "caution" },
    P0171: { text: "Fuel mixture too lean", severity: "warning" },
    P0300: { text: "Random misfire (may damage engine/catalyst)", severity: "critical" },
    P0301: { text: "Cylinder 1 misfire", severity: "warning" },
    P0302: { text: "Cylinder 2 misfire", severity: "warning" },
    P0303: { text: "Cylinder 3 misfire", severity: "warning" },
    P0304: { text: "Cylinder 4 misfire", severity: "warning" },
    P0420: { text: "Catalytic converter efficiency low", severity: "caution" },
    P0562: { text: "System voltage low", severity: "warning" }
  };

  const getCodeInfo = (c) => KNOWN[c] || {
    text: "Not in this app's list. Share it with your mechanic.",
    severity: "caution"
  };

  const explain = (c) => {
    const info = getCodeInfo(c);
    return `${c} [${info.severity.toUpperCase()}]: ${info.text}`;
  };

  const box = document.createElement("div");
  box.innerHTML = `
    <h2>Check fault codes</h2>
    <label for="obd-code">Enter a code</label>
    <input id="obd-code" placeholder="P0301" maxlength="5" style="display:block;padding:.5rem;margin:.25rem 0">
    <button type="button" id="obd-check">Check code</button>
    <button type="button" id="obd-read">Read from car</button>
    <p id="obd-result" role="status" aria-live="polite" style="white-space:pre-line"></p>
    <button type="button" id="obd-copy" hidden>Copy report for mechanic</button>`;
  root.appendChild(box);

  const input = box.querySelector("#obd-code");
  const out = box.querySelector("#obd-result");
  const readBtn = box.querySelector("#obd-read");
  const copyBtn = box.querySelector("#obd-copy");

  const sevCard = createSeverityCard("obd-severity");
  box.insertBefore(sevCard.el, out);

  let lastReport = "";
  copyBtn.onclick = async () => {
    try {
      await navigator.clipboard.writeText(lastReport || out.textContent);
      copyBtn.textContent = "Report copied";
    } catch {
      copyBtn.textContent = "Could not copy. Select the text instead.";
    }
  };

  box.querySelector("#obd-check").onclick = () => {
    copyBtn.hidden = true;
    const code = input.value.trim().toUpperCase();
    if (!/^[PCBU][0-3][0-9A-F]{3}$/.test(code)) {
      sevCard.hide();
      lastReport = "";
      out.textContent = "Enter a code like P0301.";
      return;
    }
    const info = getCodeInfo(code);
    sevCard.show(info.severity);
    out.textContent = explain(code);
    lastReport = `Overall severity: ${SEVERITY[info.severity].label}\n${out.textContent}`;
  };

  // Common BLE adapter layouts. If yours differs, add its UUIDs here.
  const PROFILES = [
    { service: 0xfff0, notify: 0xfff1, write: 0xfff2 },
    { service: 0xffe0, notify: 0xffe1, write: 0xffe1 }
  ];

  async function connect() {
    const device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: PROFILES.map((p) => p.service)
    });
    const server = await device.gatt.connect();
    for (const p of PROFILES) {
      let rx, tx;
      try {
        const s = await server.getPrimaryService(p.service);
        rx = await s.getCharacteristic(p.notify);
        tx = await s.getCharacteristic(p.write);
      } catch { continue; }

      let buffer = "", done = null;
      await rx.startNotifications();
      rx.addEventListener("characteristicvaluechanged", (e) => {
        buffer += new TextDecoder().decode(e.target.value);
        if (buffer.includes(">") && done) done(buffer.replace(">", ""));
      });

      const send = (cmd) => new Promise((resolve, reject) => {
        buffer = "";
        const timer = setTimeout(() => reject(new Error("The adapter did not reply.")), 15000);
        done = (text) => { clearTimeout(timer); done = null; resolve(text); };
        const data = new TextEncoder().encode(cmd + "\r");
        const p = tx.properties.writeWithoutResponse
          ? tx.writeValueWithoutResponse(data) : tx.writeValueWithResponse(data);
        p.catch((err) => { clearTimeout(timer); reject(err); });
      });
      return { send, close: () => device.gatt.disconnect() };
    }
    device.gatt.disconnect();
    throw new Error("This adapter is not supported yet.");
  }

  function parseCodes(reply, isCan, head = "43") {
    if (/UNABLE|ERROR|STOPPED|\?/.test(reply)) throw new Error("Could not talk to the car. Turn the ignition on and retry.");
    if (/NO ?DATA/.test(reply)) return [];
    const lines = reply.split(/[\r\n]+/).map((l) => l.trim()).filter(Boolean);
    const frames = lines.filter((l) => /^[0-9A-F]:/.test(l));
    const messages = lines.map((l) => l.replace(/\s/g, "")).filter((l) => l.startsWith(head));
    if (frames.length) messages.push(frames.map((l) => l.slice(2).replace(/\s/g, "")).join(""));
    if (!messages.length) throw new Error("Unexpected reply from the car. Please retry.");

    const codes = new Set();
    for (const m of messages) {
      // CAN cars send a code count after the header; older protocols do not.
      let data = m.slice(isCan ? 4 : 2);
      if (isCan) data = data.slice(0, parseInt(m.slice(2, 4), 16) * 4);
      for (const hex of data.match(/[0-9A-F]{4}/g) || []) {
        if (hex === "0000") continue;
        const first = parseInt(hex[0], 16);
        codes.add("PCBU"[first >> 2] + (first & 3) + hex.slice(1));
      }
    }
    return [...codes];
  }

  readBtn.onclick = async () => {
    if (!navigator.bluetooth) {
      sevCard.hide();
      out.textContent = "Use Chrome on Android (or a desktop with Bluetooth) over HTTPS.";
      return;
    }
    readBtn.disabled = true;
    copyBtn.hidden = true;
    copyBtn.textContent = "Copy report for mechanic";
    sevCard.hide();
    lastReport = "";
    out.textContent = "Connecting…";
    let car;
    try {
      car = await connect();
      for (const cmd of ["ATZ", "ATE0", "ATL0", "ATH0", "ATSP0", "0100"]) await car.send(cmd);
      const isCan = /^A?[6-9ABC]/.test((await car.send("ATDPN")).trim());
      const codes = parseCodes(await car.send("03"), isCan);

      let overall = "normal";
      for (const c of codes) overall = maxSeverity(overall, getCodeInfo(c).severity);

      const report = codes.length
        ? codes.map(explain).join("\n")
        : "No stored engine fault codes. This does not rule out a fault.";
      out.textContent = report;

      // Pending codes: faults seen recently but not yet confirmed.
      let pending = null;
      try { pending = parseCodes(await car.send("07"), isCan, "47"); } catch {}
      if (pending && pending.length) {
        for (const c of pending) {
          const s = getCodeInfo(c).severity;
          // Pending critical faults escalate overall risk at least to warning until confirmed.
          overall = maxSeverity(overall, s === "critical" ? "warning" : s);
        }
      }
      const pendingText = pending === null ? "Pending codes could not be read."
        : pending.length ? `Pending (not yet confirmed):\n${pending.map(explain).join("\n")}`
        : "No pending codes.";

      // Sensor check: live readings, then severity rules or your own AI.
      const ask = async (cmd, re) => ((await car.send(cmd).catch(() => "")).replace(/\s/g, "").match(re) || [])[1];
      const t = await ask("0105", /4105([0-9A-F]{2})/);
      const r = await ask("010C", /410C([0-9A-F]{4})/);
      const v = await ask("ATRV", /(\d+(?:\.\d+)?)V/);
      // Meter readings. Many cars do not share fuel level or odometer.
      const sp = await ask("010D", /410D([0-9A-F]{2})/);
      const fu = await ask("012F", /412F([0-9A-F]{2})/);
      const od = await ask("01A6", /41A6([0-9A-F]{8})/);
      const data = {
        speedKmh: sp ? parseInt(sp, 16) : null,
        fuelPercent: fu ? Math.round(parseInt(fu, 16) * 100 / 255) : null,
        odometerKm: od ? parseInt(od, 16) / 10 : null,
        codes,
        pendingCodes: pending,
        coolantC: t ? parseInt(t, 16) - 40 : null,
        rpm: r ? parseInt(r, 16) / 4 : null,
        volts: v ? Number(v) : null
      };
      const notes = [
        `Speed: ${data.speedKmh ?? "not available"}${sp ? " km/h" : ""}`,
        `Fuel level: ${data.fuelPercent ?? "not available"}${fu ? "%" : ""}`,
        `Odometer: ${data.odometerKm ?? "not available"}${od ? " km" : ""}`,
        `Coolant: ${data.coolantC ?? "not available"}${t ? " °C" : ""}`,
        `Engine speed: ${data.rpm ?? "not available"}${r ? " rpm" : ""}`,
        `Battery: ${data.volts ?? "not available"}${v ? " V" : ""}`
      ];

      if (data.coolantC !== null && data.coolantC > 110) {
        overall = maxSeverity(overall, "critical");
        notes.push("CRITICAL: Engine may be overheating. Stop safely and switch off.");
      } else if (data.coolantC !== null && data.coolantC > 100) {
        overall = maxSeverity(overall, "warning");
        notes.push("WARNING: Coolant is running hot. Drive gently and monitor closely.");
      }

      if (data.volts !== null) {
        if (data.rpm !== null && data.rpm > 400 && data.volts < 11.5) {
          overall = maxSeverity(overall, "critical");
          notes.push("CRITICAL: Very low charging voltage. Engine may stall soon.");
        } else if (data.rpm !== null && data.rpm > 400 && data.volts < 13) {
          overall = maxSeverity(overall, "warning");
          notes.push("WARNING: Charging voltage looks low. Get the alternator checked.");
        } else if ((data.rpm === 0 || data.rpm === null) && data.volts < 12) {
          overall = maxSeverity(overall, "warning");
          notes.push("WARNING: Battery looks weak.");
        }
      }

      let body = `${report}\n\n${pendingText}\n\n${notes.join("\n")}`;

      if (typeof window.analyzeSensors === "function") {
        try {
          const ai = normalizeAiResult(await window.analyzeSensors(data));
          if (ai.severity !== "info") overall = maxSeverity(overall, ai.severity);
          body += `\n\nAI: ${ai.text}`;
        } catch {
          body += "\n\nAI analysis failed.";
        }
      }

      sevCard.show(overall);
      out.textContent = body;
      lastReport = `Overall severity: ${SEVERITY[overall].label}\n${SEVERITY[overall].action}\n\n${body}`;
      copyBtn.hidden = false;
    } catch (err) {
      sevCard.hide();
      out.textContent = err.message;
    } finally {
      car?.close();
      readBtn.disabled = false;
    }
  };
})();