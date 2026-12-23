/* Notices when you've sent an application, so it can go on your board by itself. It never clicks,
   fills or sends anything.

   Pressing Submit isn't enough: a missed field or a captcha can stop it. So it waits for the site to
   say it went through, and if the form goes away without a message it knows, it asks you. */
(function () {
  "use strict";
  function alive() { try { return !!chrome.runtime.id; } catch (e) { return false; } }
  if (window.__callbackSubmit && window.__callbackSubmit()) return;
  window.__callbackSubmit = alive;

  var SEND = /^(submit|send|complete|finish)\b.{0,14}\bapplication\b|^submit( now| form)?\W*$/i;
  var APPLY = /\b(apply|start (your |my )?application|i'?m interested)\b/i;
  var SAID = /thank(s| you)( so much| very much)? for (applying|your application|submitting|completing your application)|(?<!\b(?:every|each|any|all|an|your next) )application (has been |was |is )?(successfully )?(received|submitted successfully|sent!)|(?<!\b(?:every|each|any|all|an|your next) )application (has been|was) (successfully )?(submitted|sent)|(?<!\b(?:every|each|any|all|an|your next) )application submitted|(received|submitted) your application|you(['’]ve| have) (successfully |already )?applied( to\b| for\b|[!.]|\s*$)/gim;
  var DONE_URL = /\/(confirmation|thanks|thank-you|thankyou|submitted|success)\b/i;
  var WATCH = 10 * 60e3, ASK_AFTER = 6000;

  var pending = null; // { before, sure, fresh, mine, at }
  var timer = 0, startedFor = "", lastSent = 0;

  function tell(message) {
    return new Promise(function (ok) {
      if (!alive()) return ok(null);
      try { chrome.runtime.sendMessage(message, function (r) { void chrome.runtime.lastError; ok(r || null); }); } catch (e) { ok(null); }
    });
  }
  function seen(el) { return !!(el.getClientRects().length && getComputedStyle(el).visibility !== "hidden"); }
  function words(el) { return String(el.value && el.tagName === "INPUT" ? el.value : el.innerText || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim(); }
  function said() { return ((document.body && document.body.innerText || "").slice(0, 60000).match(SAID) || []).length; }
  var BUTTONS = 'button,input[type="submit"],input[type="button"],[role="button"],a';
  function sendShown() {
    return Array.prototype.some.call(document.querySelectorAll(BUTTONS), function (b) { return SEND.test(words(b)) && seen(b); });
  }
  // An application form, rather than a search box or a newsletter
  function isForm(box) {
    if (box.querySelector('input[type="file"]')) return true;
    return Array.prototype.filter.call(box.querySelectorAll('input:not([type="hidden"]):not([type="search"]),textarea,select'), function (f) {
      return /^(checkbox|radio)$/.test(f.type) ? f.checked : !!f.value;
    }).length >= 3;
  }

  // ---------- noticing ----------
  function started() {
    if (startedFor === location.href) return;
    startedFor = location.href;
    tell({ type: "apply-started" });
  }
  function sent(sure) {
    if (Date.now() - lastSent < 1500) return;
    lastSent = Date.now();
    pending = { before: said(), sure: sure, fresh: false, mine: true, at: Date.now(), url: location.href };
    tell({ type: "apply-sent", sure: sure }).then(function (r) { if (!r || !r.ok) pending = null; });
    watch();
  }
  document.addEventListener("click", function (e) {
    if (!e.isTrusted || !e.target.closest) return;
    var b = e.target.closest(BUTTONS);
    if (!b || b.disabled || b.getAttribute("aria-disabled") === "true" || b === toastHost) return;
    var text = words(b);
    if (!text || text.length > 60) return;
    var box = b.closest("form") || document.body;
    if (SEND.test(text)) sent(/application/i.test(text) || isForm(box));
    else if (APPLY.test(text)) { if (b.closest("form") && isForm(box)) sent(true); else started(); }
  }, true);
  // Enter in a field
  document.addEventListener("submit", function (e) { if (e.isTrusted && e.target.querySelector && isForm(e.target)) sent(true); }, true);
  document.addEventListener("input", function (e) { if (e.isTrusted) started(); }, true);

  // ---------- did it go through? ----------
  function watch() {
    clearTimeout(timer);
    timer = setTimeout(look, 600);
  }
  function look() {
    if (!pending || !alive()) return;
    var n = said(), age = Date.now() - pending.at, button = sendShown();
    var through = pending.fresh ? !button && (n > 0 || DONE_URL.test(location.pathname))
      : n > pending.before || (location.href !== pending.url && DONE_URL.test(location.pathname));
    if (through) { pending = null; tell({ type: "apply-done" }); return; }
    if (!button && pending.sure && pending.mine && !pending.asked && age > ASK_AFTER && !isForm(document.body)) {
      pending.asked = true;
      tell({ type: "apply-asked" }).then(function (r) { if (r && r.ok && pending) ask(); });
    }
    if (age < WATCH) timer = setTimeout(look, age < 60e3 ? 600 : 3000);
  }
  // The page after the form
  tell({ type: "apply-pending" }).then(function (r) {
    if (!r || !r.pending || pending) return;
    pending = { before: 0, sure: r.sure && !r.asked, fresh: true, mine: r.mine, at: Date.now(), url: location.href };
    look();
  });

  // ---------- the note in the corner ----------
  var toastHost = null, toastTimer = 0;
  function toast(text, buttons, stay) {
    clearTimeout(toastTimer);
    if (toastHost) toastHost.remove();
    if (!text) { toastHost = null; return; }
    toastHost = document.createElement("div");
    toastHost.id = "callback-note";
    toastHost.style.cssText = "all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483647";
    var root = toastHost.attachShadow({ mode: "open" });
    var style = document.createElement("style");
    style.textContent = ".n{width:min(330px,calc(100vw - 32px));box-sizing:border-box;padding:14px;border:1px solid #dcd7c9;border-radius:12px;background:#fffdf8;color:#1d1e1b;box-shadow:0 8px 28px rgba(0,0,0,.18);font:14px/1.4 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}" +
      ".t{overflow-wrap:anywhere}.r{display:flex;gap:6px;margin-top:10px}button{min-height:34px;padding:5px 12px;border:1px solid #dcd7c9;border-radius:8px;background:#fffdf8;color:inherit;font:inherit;font-weight:600;cursor:pointer}button:first-child{background:#1d1e1b;border-color:#1d1e1b;color:#fffdf8}button:focus-visible{outline:2px solid #1d6a50;outline-offset:2px}" +
      "@media (prefers-color-scheme:dark){.n{background:#242522;color:#f0eee7;border-color:#3a3b36}button{background:#242522;border-color:#3a3b36}button:first-child{background:#f0eee7;border-color:#f0eee7;color:#191a18}}";
    var note = document.createElement("div"), line = document.createElement("div"), row = document.createElement("div");
    note.className = "n"; line.className = "t"; row.className = "r";
    note.setAttribute("role", "status");
    line.textContent = text;
    buttons.forEach(function (b) {
      var el = document.createElement("button");
      el.type = "button";
      el.textContent = b[0];
      el.addEventListener("click", function (e) { if (e.isTrusted) b[1](); }); // yours, never the page's
      row.append(el);
    });
    note.append(line, row);
    root.append(style, note);
    document.documentElement.append(toastHost);
    if (!stay) toastTimer = setTimeout(function () { toast(""); }, 15000);
  }
  function openBoard() { tell({ type: "show-board" }); toast(""); }
  function ask() {
    toast("Did your application go through?", [
      ["Yes, save it", function () { pending = null; toast("Saving to your Callback board…", [], true); tell({ type: "apply-done" }); }],
      ["No", function () { pending = null; toast(""); tell({ type: "apply-no" }); }]
    ], true);
  }
  chrome.runtime.onMessage.addListener(function (m, sender, reply) {
    if (!m || m.type !== "callback-saved") return;
    reply({ ok: true });
    var name = [m.company, m.title].filter(Boolean).join(", ") || "This job";
    if (m.outcome === "undone") return toast("Undone. " + name + (m.stage ? " is back under " + m.stage + "." : " is off your board."), [["Open board", openBoard]]);
    if (m.outcome === "failed") return toast("Callback couldn't save this one. Open the side panel and press Save as Applied.", [["OK", function () { toast(""); }]]);
    var buttons = [["Open board", openBoard]];
    if (m.outcome !== "already") buttons.push(["Undo", function () { toast("Undoing…", [], true); tell({ type: "apply-undo" }); }]);
    buttons.push(["OK", function () { toast(""); }]);
    toast(m.outcome === "already" ? name + " is on your Callback board, under " + m.stage + "." : "Saved to your Callback board as Applied: " + name + ".", buttons);
  });
})();
