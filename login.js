/* ResQDrive - login page behaviour */
(function () {
  const A = window.ResQAuth;
  const $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const next = params.get("next") || "index.html";

  // Already signed in (for example the Back button was used)? Go straight on.
  if (A.session()) { go(A.session().type); return; }

  function go(type) {
    const page = A.safeNext(next, type);
    location.replace(page === "index.html" ? "index.html?nosplash" : page);
  }

  const form = $("#login-form"), msg = $("#msg"), btn = $("#submit");
  const user = $("#username"), pass = $("#password"), conf = $("#confirm");
  let mode = "login", timer = null;

  $("#yr").textContent = "© " + new Date().getFullYear() + " ResQDrive";

  // remember the last user type chosen on this device
  try {
    const last = localStorage.getItem("resq_lasttype");
    const r = last && document.querySelector(`input[name="type"][value="${last}"]`);
    if (r) r.checked = true;
  } catch {}

  const typeValue = () => (document.querySelector('input[name="type"]:checked') || {}).value;

  function say(text, ok) {
    msg.textContent = text || "";
    msg.className = "form-msg" + (ok ? " ok" : "");
  }
  function invalid(...els) {
    [user, pass, conf].forEach((e) => e.removeAttribute("aria-invalid"));
    els.forEach((e) => e && e.setAttribute("aria-invalid", "true"));
    if (els[0]) els[0].focus();
    const card = $("#card");
    card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
  }

  function setMode(m) {
    mode = m;
    const reg = m === "register";
    $("#form-title").textContent = reg ? "Create account" : "Sign in";
    $("#form-sub").textContent = reg ? "Choose your user type, a username and a password." : "Enter your details to continue to ResQDrive.";
    $("#confirm-wrap").hidden = !reg;
    $("#pw-hint").hidden = !reg;
    $("#submit").textContent = reg ? "Create account" : "Sign in";
    $("#switch-text").textContent = reg ? "Already have an account?" : "New to ResQDrive?";
    $("#toggle").textContent = reg ? "Sign in" : "Create an account";
    pass.autocomplete = reg ? "new-password" : "current-password";
    pass.value = ""; conf.value = ""; say("");
    [user, pass, conf].forEach((e) => e.removeAttribute("aria-invalid"));
    watchLock();
  }
  $("#toggle").addEventListener("click", () => setMode(mode === "login" ? "register" : "login"));

  // show / hide password
  $("#eye").addEventListener("click", (e) => {
    const show = pass.type === "password";
    pass.type = show ? "text" : "password";
    if (conf) conf.type = pass.type;
    e.currentTarget.textContent = show ? "Hide" : "Show";
    e.currentTarget.setAttribute("aria-pressed", String(show));
    e.currentTarget.setAttribute("aria-label", show ? "Hide password" : "Show password");
  });

  // lock-out countdown after too many wrong passwords
  function watchLock() {
    clearInterval(timer);
    const tick = () => {
      const left = A.lockLeft();
      if (left > 0 && mode === "login") { btn.disabled = true; say(`Too many attempts. Try again in ${left} seconds.`); }
      else { if (btn.disabled && !busy) btn.disabled = false; if (msg.textContent.startsWith("Too many")) say(""); clearInterval(timer); }
    };
    if (A.lockLeft() > 0) { tick(); timer = setInterval(tick, 500); }
  }

  let busy = false;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    const type = typeValue(), u = user.value, p = pass.value;
    say("");
    if (!u.trim()) { say("Enter your username."); return invalid(user); }
    if (!p) { say("Enter your password."); return invalid(pass); }
    if (mode === "register" && p !== conf.value) { say("The two passwords don't match."); return invalid(conf); }

    busy = true; btn.disabled = true;
    const label = btn.textContent; btn.textContent = mode === "register" ? "Creating…" : "Signing in…";
    let res;
    try { res = mode === "register" ? await A.register(type, u, p) : await A.login(type, u, p); }
    catch { res = { ok: false, error: "Something went wrong. Please try again." }; }
    busy = false; btn.textContent = label; btn.disabled = false;

    if (res.ok) { say("Welcome! Taking you in…", true); btn.disabled = true; return go(type); }
    say(res.error);
    if (/username/i.test(res.error) && mode === "register") invalid(user);
    else if (/password/i.test(res.error) && mode === "register") invalid(pass);
    else invalid(pass);
    watchLock();
  });

  [user, pass, conf].forEach((el) => el.addEventListener("input", () => { el.removeAttribute("aria-invalid"); if (!msg.textContent.startsWith("Too many")) say(""); }));
  watchLock();
  user.focus();
})();