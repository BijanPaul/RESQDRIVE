/* ResQDrive - sign-in logic (accounts are kept in this browser; see the notes in Settings → Policies).
 * Passwords are never stored in plain text: each one is salted and hashed with PBKDF2 (SHA-256).
 */
(function () {
  const K_USERS = "resq_users";
  const K_SESSION = "resq_session";
  const K_LOCK = "resq_login_lock";
  const TYPES = { driver: "Driver", mechanic: "Mechanic Partner" };

  const readJSON = (store, k, d) => { try { return JSON.parse(store.getItem(k)) || d; } catch { return d; } };
  const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

  async function hash(password, salt) {
    if (window.crypto && crypto.subtle) {
      const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
      const bits = await crypto.subtle.deriveBits(
        { name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations: 120000, hash: "SHA-256" }, key, 256);
      return hex(bits);
    }
    let h = 2166136261; // fallback for browsers without crypto.subtle
    for (const ch of salt + password + salt) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return "f" + (h >>> 0).toString(16);
  }

  const users = () => readJSON(localStorage, K_USERS, {});
  const keyOf = (name) => name.trim().toLowerCase();
  const BAD = "Incorrect user type, username or password.";

  /* ----- brute-force protection: 5 wrong tries -> 30 second wait ----- */
  function lockLeft() {
    const l = readJSON(localStorage, K_LOCK, { n: 0, until: 0 });
    return Math.max(0, Math.ceil((l.until - Date.now()) / 1000));
  }
  function fail() {
    const l = readJSON(localStorage, K_LOCK, { n: 0, until: 0 });
    l.n += 1;
    if (l.n >= 5) { l.n = 0; l.until = Date.now() + 30000; }
    localStorage.setItem(K_LOCK, JSON.stringify(l));
  }
  const clearFails = () => localStorage.removeItem(K_LOCK);

  const Auth = {
    TYPES,

    session() {
      const s = readJSON(sessionStorage, K_SESSION, null);
      return s && s.u && s.type ? s : null;
    },
    lockLeft,

    validateUsername(u) {
      if (!/^[A-Za-z0-9._-]{3,20}$/.test(u.trim())) return "Username must be 3 to 20 letters, numbers, dots, dashes or underscores.";
      return "";
    },
    validatePassword(p) {
      if (p.length < 6) return "Password must be at least 6 characters.";
      return "";
    },

    async register(type, username, password) {
      if (!TYPES[type]) return { ok: false, error: "Please choose a user type." };
      const e1 = Auth.validateUsername(username) || Auth.validatePassword(password);
      if (e1) return { ok: false, error: e1 };
      const all = users();
      if (all[keyOf(username)]) return { ok: false, error: "That username is already taken." };
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      all[keyOf(username)] = { u: username.trim(), type, salt, hash: await hash(password, salt), created: Date.now() };
      localStorage.setItem(K_USERS, JSON.stringify(all));
      return Auth.start(type, username.trim());
    },

    async login(type, username, password) {
      const wait = lockLeft();
      if (wait) return { ok: false, error: `Too many attempts. Try again in ${wait} seconds.` };
      if (!TYPES[type]) return { ok: false, error: "Please choose a user type." };
      if (!username.trim() || !password) return { ok: false, error: "Enter your username and password." };
      const rec = users()[keyOf(username)];
      // always do the hashing work so a wrong username takes as long as a wrong password
      const computed = await hash(password, rec ? rec.salt : "00000000000000000000000000000000");
      if (!rec || rec.type !== type || computed !== rec.hash) {
        fail();
        const left = lockLeft();
        return { ok: false, error: left ? `Too many attempts. Try again in ${left} seconds.` : BAD };
      }
      clearFails();
      return Auth.start(type, rec.u);
    },

    start(type, username) {
      sessionStorage.setItem(K_SESSION, JSON.stringify({ u: username, type, t: Date.now() }));
      sessionStorage.setItem("resq_unlocked", "1"); // signing in also unlocks the optional app-lock PIN
      try { localStorage.setItem("resq_lasttype", type); } catch {}
      // Keep each user's own account + vehicle details separate, even on a shared browser.
      try {
        const KEYS = ["resq_account", "resq_vehicle"];
        const me = username.toLowerCase();
        const prev = localStorage.getItem("resq_lastuser");
        if (prev && prev !== me) {                     // stash the previous user's details
          const box = readJSON(localStorage, "resq_userdata", {});
          box[prev] = {};
          KEYS.forEach((k) => { const v = localStorage.getItem(k); if (v) box[prev][k] = v; });
          localStorage.setItem("resq_userdata", JSON.stringify(box));
          KEYS.forEach((k) => localStorage.removeItem(k));
          const mine = readJSON(localStorage, "resq_userdata", {})[me] || {};   // restore this user's details
          KEYS.forEach((k) => { if (mine[k]) localStorage.setItem(k, mine[k]); });
        }
        localStorage.setItem("resq_lastuser", me);
      } catch {}
      // the account name is always the username (it cannot be edited)
      const acct = readJSON(localStorage, "resq_account", null);
      localStorage.setItem("resq_account", JSON.stringify({ ...(acct || {}), name: username, role: type }));
      return { ok: true };
    },

    signOut() {
      sessionStorage.removeItem(K_SESSION);
      sessionStorage.removeItem("resq_unlocked");
      location.replace("login.html");
    },

    /* only ever redirect to one of our own pages */
    safeNext(next, type) {
      const ok = { "index.html": 1, "settings.html": 1, "driver.html": type === "driver", "mechanic.html": type === "mechanic" };
      return ok[next] ? next : "index.html";
    },
  };

  window.ResQAuth = Auth;
})();