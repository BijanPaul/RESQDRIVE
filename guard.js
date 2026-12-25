/* ResQDrive - page guard. Loaded in <head> of every page that needs a signed-in user.
 * No session -> go to login.html. Wrong user type for the page -> go to Home.
 * (The home page handles this itself, so the opening logo screen can show first.)
 */
(function () {
  var session = null;
  try { session = JSON.parse(sessionStorage.getItem("resq_session")); } catch (e) {}

  var file = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  var needsRole = { "driver.html": "driver", "mechanic.html": "mechanic" };

  if (!session || !session.u || !session.type) {
    document.documentElement.style.visibility = "hidden";
    location.replace("login.html?next=" + encodeURIComponent(file));
    return;
  }
  if (needsRole[file] && needsRole[file] !== session.type) {
    document.documentElement.style.visibility = "hidden";
    location.replace("index.html?nosplash");
  }
})();