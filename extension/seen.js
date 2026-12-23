/* Tags the jobs in a list that you've already come across, so a new search or filter doesn't mean
   sifting the same ones again: Seen, Opened, or where the job is on your board. A job counts as
   seen once at least half of it has stayed on screen for a moment; scrolling quickly past doesn't.

   It only looks at links to job postings. background.js keeps the history: see "jobs you've seen". */
(function () {
  "use strict";
  function alive() { try { return !!chrome.runtime.id; } catch (e) { return false; } }
  if (window.__callbackSeen && window.__callbackSeen()) return;
  window.__callbackSeen = alive;

  var DWELL = 800, LOOKUP_DELAY = 120, RECORD_DELAY = 600;
  var MIN_ALIKE = 3;  // a kind of link must lead to this many different jobs before it counts as a list
  var MAX_CLIMB = 8;
  var MARK = "data-callback-seen";
  var ROW = 'li,tr,article,[role="listitem"],[role="row"]';
  var HEADING = 'h1,h2,h3,h4,h5,h6,[role="heading"]';
  var NOT_A_TITLE = /^(apply|view|see|learn|read|save|share|details|more)\b/i;

  // LinkedIn signed in: rows carry the job's id but often no link to it, and are emptied and refilled
  // as you scroll. Clicking one opens it beside the list instead of on its own page.
  var onLinkedIn = Jobs.isLinkedIn(location.hostname);
  var CARDS = 'li[data-occludable-job-id],.job-card-container[data-job-id],[componentkey^="job-card-component-ref-"],a[href*="currentJobId="]:has(img)';
  function cardKey(card) {
    var id = card.dataset.occludableJobId || card.dataset.jobId || (card.getAttribute("componentkey") || "").replace("job-card-component-ref-", "");
    var key = Jobs.linkedInKey(id);
    return key || (card.href && (Jobs.match(card.href) || {}).key) || null;
  }

  var on = false, fade = false;
  var tiles = new Set();        // rows being watched
  var byKey = new Map();        // key -> its rows
  var info = new WeakMap();     // row -> { key, badge, timer, counted }
  var looked = new WeakMap();   // link -> the address it had when last looked at
  var parsed = new Map();       // address -> what Jobs made of it
  var alike = new Map();        // kind of link -> the different jobs found that way
  var waiting = new Map();      // links whose kind hasn't covered enough jobs yet
  var known = new Map();        // key -> what was stored before this page, or null
  var firstRow = new Map();     // key -> the row it was first seen in, on this page
  var toLookup = new Set(), toRecord = new Set(), toOpen = new Set();
  var lookupTimer = 0, recordTimer = 0, scanTimer = 0;
  var pageHref = "", pageKey = null, pickedKey = null, openNoted = false;

  function tell(message) {
    return new Promise(function (ok) {
      if (!alive()) return ok(null);
      try { chrome.runtime.sendMessage(message, function (r) { void chrome.runtime.lastError; ok(r || null); }); } catch (e) { ok(null); }
    });
  }

  // ---------- finding the rows ----------
  function parse(href) {
    if (!parsed.has(href)) {
      if (parsed.size > 5000) parsed.clear();
      parsed.set(href, Jobs.listing(href, location.href));
    }
    return parsed.get(href);
  }
  // The largest box around a link that's still only about this job
  function boxFor(link, key) {
    var box = link;
    for (var el = link.parentElement, n = 0; el && el !== document.body && n < MAX_CLIMB; n++, el = el.parentElement) {
      var other = Array.prototype.some.call(el.querySelectorAll("a[href]"), function (a) {
        var job = a !== link && parse(a.href);
        return job && job.key !== key;
      });
      if (other) break;
      box = el;
    }
    return box;
  }
  // The list row, or failing that the smallest box holding this job's links, so a department
  // heading above a lone job isn't swept in
  function rowFor(link, key) {
    var box = boxFor(link, key), row = link.closest(ROW);
    if (row && box.contains(row)) return row;
    var links = Array.prototype.filter.call(box.querySelectorAll("a[href]"), function (a) { return (parse(a.href) || {}).key === key; });
    var el = link;
    while (el !== box && !links.every(function (a) { return el.contains(a); })) el = el.parentElement;
    return el;
  }
  // The first visible text of the job's title. The tag goes in front of it: at the end it would be cut
  // off wherever long titles are.
  function titleText(row) {
    var links = row.matches("a[href]") ? [row] : Array.from(row.querySelectorAll("a[href]"));
    var spots = Array.from(row.querySelectorAll(HEADING)).concat(links.filter(function (a) { return !NOT_A_TITLE.test(a.textContent.trim()); }), row);
    for (var i = 0; i < spots.length; i++) {
      var walk = document.createTreeWalker(spots[i], NodeFilter.SHOW_TEXT);
      for (var node = walk.nextNode(); node; node = walk.nextNode()) {
        if (!node.data.trim() || node.parentElement.closest("svg,style,script,button")) continue;
        var r = node.parentElement.getBoundingClientRect();
        if (r.width > 2 && r.height > 2) return node; // not a copy for screen readers only
      }
    }
    return null;
  }

  function track(row, key, ready) {
    var had = info.get(row);
    if (had && had.key === key) return;
    if (had) untrack(row); // the site reused this row for another job
    // One row per job: if a box around or inside this one is already watched, keep the tighter
    var same = Array.from(byKey.get(key) || []);
    if (same.some(function (t) { return row.contains(t); })) return;
    same.forEach(function (t) {
      if (!t.contains(row)) return;
      if (firstRow.get(key) === t) firstRow.set(key, row);
      untrack(t);
    });
    info.set(row, { key: key, badge: null, before: null, timer: 0, counted: false });
    tiles.add(row);
    if (!byKey.has(key)) byKey.set(key, new Set());
    byKey.get(key).add(row);
    onScreen.observe(row);
    if (known.has(key)) ready.push(row); else toLookup.add(key);
  }
  function untrack(row) {
    var t = info.get(row);
    if (!t) return;
    clearTimeout(t.timer);
    if (t.badge) t.badge.remove();
    row.removeAttribute(MARK);
    onScreen.unobserve(row);
    info.delete(row);
    tiles.delete(row);
    var same = byKey.get(t.key);
    if (same) { same.delete(row); if (!same.size) byKey.delete(t.key); }
  }

  function scan() {
    if (!on || !alive()) return;
    if (location.href !== pageHref) pageChanged();
    var ready = [], found = [];
    if (onLinkedIn) document.querySelectorAll(CARDS).forEach(function (card) {
      var key = cardKey(card);
      if (key && (info.get(card) || {}).key !== key && titleText(card)) track(card, key, ready);
    });
    document.querySelectorAll("a[href]").forEach(function (link) {
      if (looked.get(link) === link.href) return;
      looked.set(link, link.href);
      waiting.delete(link);
      if (onLinkedIn && link.closest(CARDS)) return; // watched as a whole
      var job = parse(link.href);
      if (!job || job.key === pageKey || job.key === pickedKey) return;
      if (!alike.has(job.kind)) alike.set(job.kind, new Set());
      alike.get(job.kind).add(job.key);
      found.push([link, job]);
    });
    waiting.forEach(function (job, link) { if (link.isConnected) found.push([link, job]); });
    waiting.clear();
    found.forEach(function (f) {
      var link = f[0], job = f[1];
      if (alike.get(job.kind).size < MIN_ALIKE) { waiting.set(link, job); return; }
      var row = rowFor(link, job.key);
      if (titleText(row)) track(row, job.key, ready);
      else looked.delete(link); // in a closed menu, or not laid out yet
    });
    tiles.forEach(function (row) {
      var badge = info.get(row).badge;
      if (!row.isConnected) untrack(row);
      else if (badge && !badge.isConnected) ready.push(row); // the site redrew it
    });
    paintAll(ready);
    if (toLookup.size) { clearTimeout(lookupTimer); lookupTimer = setTimeout(lookup, LOOKUP_DELAY); }
  }
  function soon(ms) { clearTimeout(scanTimer); scanTimer = setTimeout(scan, ms); }

  // ---------- seeing ----------
  var onScreen = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var row = e.target, t = info.get(row);
      if (!t || t.counted) return;
      var box = e.boundingClientRect, shown = e.intersectionRect;
      var visible = e.isIntersecting && shown.height >= 0.5 * Math.min(box.height, innerHeight) && shown.width >= 0.5 * Math.min(box.width, innerWidth);
      if (!visible) { clearTimeout(t.timer); t.timer = 0; return; }
      if (t.timer) return;
      t.timer = setTimeout(function () {
        t.timer = 0;
        if (document.visibilityState !== "visible") return;
        t.counted = true;
        onScreen.unobserve(row);
        if (!firstRow.has(t.key)) firstRow.set(t.key, row);
        toRecord.add(t.key);
        record();
      }, DWELL);
    });
  }, { threshold: [0, 0.25, 0.5, 0.75, 1] });

  function record() { clearTimeout(recordTimer); recordTimer = setTimeout(flush, RECORD_DELAY); }
  function flush() {
    clearTimeout(recordTimer);
    if (!toRecord.size && !toOpen.size) return;
    tell({ type: "seen-record", keys: Array.from(toRecord), opened: Array.from(toOpen) });
    toRecord.clear();
    toOpen.clear();
  }
  function lookup() {
    var keys = Array.from(toLookup).slice(0, 1000);
    keys.forEach(function (k) { toLookup.delete(k); });
    if (toLookup.size) lookupTimer = setTimeout(lookup, LOOKUP_DELAY);
    return tell({ type: "seen-lookup", keys: keys }).then(function (r) {
      if (!r || !r.found) return;
      keys.forEach(function (k) { known.set(k, r.found[k] || null); });
      var asked = new Set(keys);
      paintAll(Array.from(tiles).filter(function (row) { return asked.has(info.get(row).key); }));
    });
  }

  // ---------- the tags ----------
  var ICONS = {
    seen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/></svg>',
    opened: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4.5h5.5V10M19.5 4.5 11 13M10 6H6a1.5 1.5 0 0 0-1.5 1.5v10.5A1.5 1.5 0 0 0 6 19.5h10.5A1.5 1.5 0 0 0 18 18v-4"/></svg>',
    board: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
  };
  var badgeSheet = new CSSStyleSheet();
  // The gap is on the pill, since a site's own reset can override the outer element
  badgeSheet.replaceSync(":host{all:initial;display:inline-block;vertical-align:middle;cursor:pointer}" +
    ".p{display:inline-flex;align-items:center;gap:4px;margin-right:7px;padding:3px 7px 3px 6px;border-radius:999px;font:600 11px/1.25 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;white-space:nowrap;color:#fffdf8;background:#5f605a}" +
    ".opened{background:#1d1e1b}.board{background:#1d6a50}" +
    "svg{width:12px;height:12px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}");
  var fadeSheet = new CSSStyleSheet();
  fadeSheet.replaceSync("[" + MARK + '="faded"]{opacity:.35!important;transition:opacity .18s ease!important}[' + MARK + '="faded"]:hover,[' + MARK + '="faded"]:focus-within{opacity:1!important}');

  function times(n) { return n > 1 ? " " + n + "×" : ""; }
  function when(t) {
    var day = function (x) { return new Date(x).setHours(0, 0, 0, 0); };
    var days = Math.round((day(Date.now()) - day(t || Date.now())) / 864e5);
    return days <= 0 ? "today" : days === 1 ? "yesterday" : days + " days ago";
  }
  function stateOf(row, key) {
    var k = known.get(key);
    if (k && k.stage) return { kind: "board", text: k.stage, title: "On your Callback board, under " + k.stage };
    if (k && k.opens) return { kind: "opened", text: "Opened" + times(k.opens), title: "You opened this " + when(k.lastOpened) };
    if (k && k.count) return { kind: "seen", text: "Seen" + times(k.count), title: "You last saw this " + when(k.last) };
    var first = firstRow.get(key); // came round again on this page
    return first && first !== row ? { kind: "seen", text: "Seen", title: "You already saw this on this page" } : null;
  }
  // Find where every tag goes before adding any, so the page is only laid out once
  function paintAll(rows) {
    rows = rows.filter(function (row) { return info.has(row); });
    rows.forEach(function (row) {
      var t = info.get(row);
      t.before = t.badge && t.badge.isConnected ? null : titleText(row);
    });
    rows.forEach(paint);
  }
  function paint(row) {
    var t = info.get(row), state = on ? stateOf(row, t.key) : null;
    if (!state) {
      if (t.badge) t.badge.remove();
      t.badge = null;
      row.removeAttribute(MARK);
      return;
    }
    if (!t.badge) {
      t.badge = document.createElement("callback-seen");
      var root = t.badge.attachShadow({ mode: "open" });
      root.adoptedStyleSheets = [badgeSheet];
      root.append(document.createElement("span"));
    }
    if (!t.badge.isConnected && t.before && t.before.isConnected) t.before.before(t.badge);
    t.before = null;
    var pill = t.badge.shadowRoot.querySelector("span");
    pill.className = "p " + state.kind;
    pill.innerHTML = ICONS[state.kind]; // only ever a constant from this file
    pill.append(state.text);
    t.badge.title = state.title;
    t.badge.setAttribute("aria-label", state.text);
    var faded = fade && state.kind !== "board";
    row.setAttribute(MARK, faded ? "faded" : "marked");
    if (faded && document.adoptedStyleSheets.indexOf(fadeSheet) < 0) document.adoptedStyleSheets = Array.from(document.adoptedStyleSheets).concat(fadeSheet);
  }

  // ---------- opening ----------
  function opened(key) {
    toOpen.add(key);
    record();
    // Show it straight away on lists that stay on screen while a job is open
    var k = known.get(key) || {};
    known.set(key, Object.assign({}, k, { opens: k.opens || 1, lastOpened: Date.now() }));
    paintAll(Array.from(byKey.get(key) || []));
  }
  function noteOpened() {
    if (!on || !pageKey || openNoted || document.visibilityState !== "visible") return;
    openNoted = true;
    opened(pageKey);
  }
  // Careers sites and LinkedIn move between jobs without loading a new page
  function pageChanged() {
    pageHref = location.href;
    var job = Jobs.match(pageHref);
    pickedKey = job && job.kind === "selected" ? job.key : null;
    var next = job && !pickedKey ? job.key : null;
    if (next === pageKey) return;
    pageKey = next;
    openNoted = false;
    looked = new WeakMap(); // links to the job just left were skipped while it was open
    if (pageKey) setTimeout(noteOpened, 1500);
  }
  // LinkedIn opens the first result by itself, so only a click counts as opening one
  if (onLinkedIn) document.addEventListener("click", function (e) {
    if (!on || !e.isTrusted || !e.target.closest) return;
    var card = e.target.closest(CARDS), button = e.target.closest('button,[role="button"]');
    if (!card || (button && button !== card && card.contains(button))) return; // dismiss, save…
    var key = cardKey(card);
    if (key) opened(key);
  }, true);

  // ---------- on and off ----------
  var changes = new MutationObserver(function () { soon(250); });
  function configure() {
    return tell({ type: "seen-settings" }).then(function (r) {
      if (!r) return;
      fade = r.fade;
      if (r.on && !on) {
        on = true;
        pageHref = "";
        pageKey = null;
        looked = new WeakMap();
        scan();
        // The document rather than the body: some sites replace the whole body once they've loaded
        changes.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["href"] });
      } else if (!r.on && on) {
        on = false;
        changes.disconnect();
        clearTimeout(scanTimer);
        Array.from(tiles).forEach(untrack);
        waiting.clear();
        known.clear();
      }
    });
  }
  chrome.runtime.onMessage.addListener(function (m) {
    if (!m || m.type !== "seen-refresh") return;
    configure().then(function () {
      if (!on) return;
      tiles.forEach(function (row) { toLookup.add(info.get(row).key); });
      if (toLookup.size) lookup();
    });
  });
  addEventListener("scroll", function () { if (on) soon(400); }, { passive: true });
  addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush();
    else setTimeout(noteOpened, 1500); // opened in a background tab, and looked at now
  });
  configure();
})();
