/* The side panel's Fit tab: a report card for the job posting you're on, and its lines marked
   on the page. Built-in analysis runs by itself; Claude's runs only when you ask, and is kept
   so the same posting is never paid for twice. */
(function () {
  "use strict";
  var h = Panel.h;
  var S = Panel.state;
  var view = document.getElementById("fitView");
  var F = {
    status: "idle", // reading, none, noaccess, blocked, ready
    tabId: null, url: "", posting: null, frameId: 0, report: null,
    highlights: true, marked: 0, claudeBusy: false, error: "", company: null, lookup: null, lookupBusy: "", lookupError: "", settings: {}, jdPorts: [], autoShown: {}
  };
  var VERDICT = {
    strong: { icon: "✓", word: "Fits", cls: "good" },
    partial: { icon: "~", word: "Partly", cls: "partial" },
    gap: { icon: "✕", word: "Gap", cls: "gap" }
  };
  var STATE = { good: "✓", warn: "~", bad: "✕", unknown: "–" };

  function hash(s) { var x = 0; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return String(x); }
  function money(n, cur) {
    var sym = { USD: "$", CAD: "$", GBP: "£", EUR: "€" }[cur || "USD"] || "";
    return sym + (n >= 1000 ? Math.round(n / 1000) + "k" : Math.round(n));
  }

  // ---------- reading the posting ----------
  async function loadSettings() { F.settings = (await chrome.storage.local.get("settings")).settings || {}; }
  function dropMarks() {
    F.jdPorts.forEach(function (p) { try { p.disconnect(); } catch (e) {} });
    F.jdPorts = [];
    F.marked = 0;
  }
  var retryTimer = 0;
  function later(retry) {
    var url = F.url, tabId = F.tabId;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(function () {
      if (S.tabId === tabId && S.pageUrl === url && F.url === url) read(true, { left: retry.left - 1, before: retry.before });
    }, 1200);
  }
  async function read(force, retry) {
    var tabId = S.tabId;
    if (tabId == null) return;
    if (!force && F.tabId === tabId && F.url === S.pageUrl && F.status !== "idle") return;
    // Sites like LinkedIn swap the job without loading a new page, so the text can arrive after the address
    var before = F.tabId === tabId && F.posting && Match.cleanUrl(F.url) !== Match.cleanUrl(S.pageUrl) ? F.posting.jd : "";
    if (!retry) { retry = { left: 4, before: before }; clearTimeout(retryTimer); }
    F.tabId = tabId; F.url = S.pageUrl; F.error = ""; F.lookupError = "";
    dropMarks();
    if (!/^https?:/i.test(S.pageUrl || "")) { F.status = "blocked"; return render(); }
    if (retry.left === 4) F.status = "reading"; // later tries keep what's showing
    render();
    var results;
    try {
      results = await chrome.scripting.executeScript({ target: { tabId: tabId, allFrames: true }, files: ["extract.js"] });
    } catch (e) {
      if (S.tabId === tabId) { F.status = "noaccess"; render(); }
      return;
    }
    if (S.tabId !== tabId) return;
    if (F.url !== S.pageUrl) return read(true, { left: 4, before: retry.before });
    var best = null;
    (results || []).forEach(function (r) {
      if (r && r.result && (r.result.jd || "").length > ((best && best.result.jd.length) || 0)) best = r;
    });
    if (!best || best.result.jd.length < 200) {
      F.status = "none"; F.posting = null;
      if (retry.left > 0) later(retry);
      return render();
    }
    // Still the last job's text: wait for this one's
    if (retry.before && best.result.jd === retry.before && retry.left > 0) return later(retry);
    F.posting = Object.assign({}, best.result, { url: S.pageUrl });
    Panel.keepPosting(F.posting);
    F.frameId = best.frameId || 0;
    try { await analyze(); } catch (e) {
      console.error("Callback couldn't rate this posting", e);
      F.status = "failed";
      return render();
    }
    F.status = "ready";
    render();
    highlight();
    if (F.report.fit == null && retry.left > 0) later(retry); // perhaps only part of the page is there yet
  }
  function companyKey(name) { return String(name || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(); }
  async function readCompany() {
    var base = Company.read(F.posting), key = companyKey(base.name);
    var kept = key && ((await chrome.storage.local.get("companyCache")).companyCache || {})[key];
    F.company = base;
    F.lookup = kept || null;
  }
  async function runLookup() {
    var co = F.company, key = co && companyKey(co.name), posting = F.posting;
    if (!key || !F.settings.claudeKey || F.lookupBusy) return;
    F.lookupBusy = key; F.lookupError = "";
    render();
    try {
      var found = await Company.lookup(co, posting, F.settings);
      var cache = (await chrome.storage.local.get("companyCache")).companyCache || {};
      cache[key] = found;
      Object.keys(cache).sort(function (a, b) { return cache[b].at - cache[a].at; }).slice(60).forEach(function (k) { delete cache[k]; });
      await chrome.storage.local.set({ companyCache: cache });
      if (F.company && companyKey(F.company.name) === key) F.lookup = found; // you may have moved on to another job
    } catch (e) {
      if (F.company && companyKey(F.company.name) === key) F.lookupError = e.message;
    }
    F.lookupBusy = "";
    render();
  }
  async function analyze() {
    await readCompany();
    var base = Fit.analyze(F.posting, Panel.profile());
    var cache = (await chrome.storage.local.get("fitCache")).fitCache || {};
    var kept = cache[F.posting.url];
    F.report = kept && kept.hash === hash(F.posting.jd) ? Fit.merge(base, kept.ai) : base;
  }
  async function keep(ai) {
    var cache = (await chrome.storage.local.get("fitCache")).fitCache || {};
    cache[F.posting.url] = { hash: hash(F.posting.jd), ai: ai, at: Date.now() };
    var urls = Object.keys(cache).sort(function (a, b) { return cache[b].at - cache[a].at; });
    urls.slice(40).forEach(function (u) { delete cache[u]; }); // the 40 most recent are plenty
    await chrome.storage.local.set({ fitCache: cache });
  }

  // ---------- marks on the page ----------
  async function highlight() {
    if (!F.report) return;
    var target = { tabId: F.tabId, frameIds: [F.frameId] };
    if (!F.highlights) {
      dropMarks();
      render();
      return;
    }
    var lines = F.report.lines.filter(function (l) { return VERDICT[l.verdict]; }).map(function (l) { return { i: l.i, text: l.text, verdict: l.verdict, note: l.note }; });
    try {
      await chrome.scripting.executeScript({ target: target, files: ["jd.js"] });
      var res = await chrome.scripting.executeScript({ target: target, func: function (list) { return window.__callbackJD.mark(list); }, args: [lines] });
      F.marked = (res && res[0] && res[0].result) || 0;
    } catch (e) {
      F.marked = 0;
    }
    render();
  }
  function showLine(i) {
    if (!F.marked) return;
    chrome.scripting.executeScript({ target: { tabId: F.tabId, frameIds: [F.frameId] }, func: function (n) { return window.__callbackJD && window.__callbackJD.show(n); }, args: [i] }).catch(function () {});
  }
  chrome.runtime.onConnect.addListener(function (port) {
    if (port.name !== "callback-jd") return;
    var from = port.sender;
    if (!from || from.id !== chrome.runtime.id || !from.tab || from.tab.id !== F.tabId) { port.disconnect(); return; }
    F.jdPorts.push(port);
    port.onDisconnect.addListener(function () { F.jdPorts = F.jdPorts.filter(function (p) { return p !== port; }); });
  });

  // ---------- Claude ----------
  async function runClaude() {
    if (!F.settings.claudeKey || F.claudeBusy || !F.posting) return;
    F.claudeBusy = true; F.error = "";
    render();
    try {
      var ai = await Fit.askClaude(F.posting, Panel.profile(), F.settings);
      await keep(ai);
      F.report = Fit.merge(Fit.analyze(F.posting, Panel.profile()), ai);
      highlight();
    } catch (e) {
      F.error = e.message;
    }
    F.claudeBusy = false;
    render();
  }

  // ---------- drawing ----------
  function meter(value, cls, label) {
    return h("div", { cls: "meter " + cls, role: "meter", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(value), "aria-label": label },
      h("div", { cls: "meter-fill", style: "width:" + Math.max(2, Math.min(100, value)) + "%" }));
  }
  function verdictLine(state, text) {
    return h("div", { cls: "verdict " + state }, h("span", { cls: "v-icon", "aria-hidden": "true", text: STATE[state] }), h("span", { text: text }));
  }
  function tile(label, value, body, verdict) {
    return h("div", { cls: "tile" }, h("div", { cls: "tile-label", text: label }), value ? h("div", { cls: "tile-value", text: value }) : null, body, verdict);
  }
  function payTile(r) {
    if (!r.pay) return tile("Pay", "Not listed", null, verdictLine("unknown", r.payVerdict.text === "Not listed" ? "The posting doesn't say" : r.payVerdict.text));
    var cur = r.pay.currency;
    var low = r.pay.low, high = r.pay.high, pmin = r.prefs.payMin, pmax = r.prefs.payMax || (pmin ? pmin * 1.3 : 0);
    var from = Math.min(low, pmin || low) * 0.85, to = Math.max(high, pmax || high) * 1.1;
    var x = function (n) { return ((n - from) / (to - from) * 100).toFixed(1) + "%"; };
    var bar = h("div", { cls: "range", title: "This job " + money(low, cur) + "–" + money(high, cur) + (pmin ? "; your range " + money(pmin, cur) + (r.prefs.payMax ? "–" + money(r.prefs.payMax, cur) : "+") : "") });
    if (pmin) bar.append(h("div", { cls: "range-yours", style: "left:" + x(pmin) + ";width:calc(" + x(pmax) + " - " + x(pmin) + ")" }));
    bar.append(h("div", { cls: "range-job", style: "left:" + x(low) + ";width:calc(" + x(high) + " - " + x(low) + ")" }));
    var key = h("div", { cls: "range-key" }, h("span", {}, h("i", { cls: "k-job" }), "This job"), pmin ? h("span", {}, h("i", { cls: "k-yours" }), "Your range") : null);
    var verdictState = { good: "good", warn: "warn", bad: "bad", unknown: "unknown" }[r.payVerdict.state];
    return tile("Pay", money(low, cur) + "–" + money(high, cur) + (r.pay.hourly ? " (from hourly)" : ""), h("div", {}, bar, key), verdictLine(verdictState, r.payVerdict.text));
  }
  function levelTile(r) {
    var scale = h("div", { cls: "scale", role: "img", "aria-label": "This job: " + Fit.LEVELS[r.level.job - 1] + ". You: " + Fit.LEVELS[r.level.you - 1] });
    Fit.LEVELS.forEach(function (name, i) {
      var n = i + 1;
      scale.append(h("div", { cls: "step" + (n === r.level.job ? " job" : "") + (n === r.level.you ? " you" : ""), title: name },
        h("span", { cls: "step-bar" }), h("span", { cls: "step-you", text: n === r.level.you ? "You" : "" })));
    });
    var gap = r.level.gap;
    var verdict = gap >= 2 ? verdictLine("bad", "A big stretch from where you are") : gap === 1 ? verdictLine("warn", "A step up") : gap === 0 ? verdictLine("good", "Your level") : verdictLine("warn", "Below your level");
    return tile("Level", Fit.LEVELS[r.level.job - 1], scale, r.years.asked ? h("div", {}, verdict, h("div", { cls: "tile-note", text: "Asks " + r.years.asked + "+ years; you have about " + r.years.yours + "." })) : verdict);
  }
  function techTile(r) {
    return tile("How technical", Fit.technicalLabel(r.technical), meter(r.technical, "neutral", "How technical: " + r.technical + " of 100"), h("div", { cls: "tile-note", text: r.technical + " of 100" }));
  }
  function placeTile(r) {
    return tile("Location", r.place.label, null, verdictLine(r.place.state, r.place.text));
  }
  function lineRow(l) {
    var v = VERDICT[l.verdict];
    return h("button", { cls: "line " + v.cls, type: "button", onclick: function () { showLine(l.i); }, title: F.marked ? "Show it on the page" : "" },
      h("span", { cls: "v-icon", "aria-label": v.word, text: v.icon }),
      h("span", { cls: "line-body" }, h("span", { cls: "line-text", text: l.text.replace(/^[•\-–*\s]+/, "") }), l.note ? h("span", { cls: "line-note", text: l.note }) : null,
        l.evidence ? h("span", { cls: "line-note line-proof" }, "“" + l.evidence.text + "” ", h("span", { cls: "line-from", text: l.evidence.from })) : null));
  }
  function group(title, list, open, id) {
    if (!list.length) return null;
    var d = h("details", { cls: "lines-group", id: id }, h("summary", { text: title + " (" + list.length + ")" }), h("div", { cls: "lines" }, ...list.map(lineRow)));
    d.open = open;
    return d;
  }
  // Sponsorship, in the posting's own words, above the score so it's the first thing you see
  function sponsorFlag(r) {
    var say = { no: ["bad", "DOES NOT SPONSOR"], citizens: ["bad", "CITIZENSHIP RESTRICTED"], maybe: ["warn", "May not sponsor this role"], some: ["warn", "Sponsors visas, but not every role"], yes: ["good", "Sponsors visas"] };
    if (!r.sponsor) {
      if ((Panel.profile().answers || {}).sponsorship !== "yes") return null;
      return h("div", { id: "sponsorFlag" }, verdictLine("unknown", "The posting doesn't mention visa sponsorship"));
    }
    var s = say[r.sponsor.state];
    return h("div", { cls: "sponsor " + s[0], id: "sponsorFlag" }, h("span", { cls: "v-icon", "aria-hidden": "true", text: STATE[s[0]] }),
      h("div", {}, h("b", { text: s[1] }), h("div", { cls: "small", text: "\u201c" + r.sponsor.quote + "\u201d" })));
  }
  // With no descriptions there's nothing to compare, and everything would look like a gap
  function thinHistory() {
    var bare = Panel.profile().jobs.filter(function (j) { return (j.description || "").trim().length < 40; }).length;
    if (!bare) return null;
    return h("div", { cls: "note warn", id: "thinHistory" }, (bare === 1 ? "One of your jobs says" : bare + " of your jobs say") + " little about what you did there, so this score may be too low.",
      h("div", { cls: "row" }, h("button", { cls: "btn", type: "button", text: "Add what you did", onclick: function () { Setup.open(); } })));
  }
  function report(r) {
    var box = document.createDocumentFragment();
    var fitCls = r.fit == null ? "neutral" : r.fit >= 70 ? "good" : r.fit >= 45 ? "partial" : "gap";
    var counts = { strong: 0, partial: 0, gap: 0 };
    r.lines.forEach(function (l) { if (counts[l.verdict] != null) counts[l.verdict]++; });
    var source = r.source === "claude"
      ? "Claude's reading (" + (Fit.MODELS[r.model] ? Fit.MODELS[r.model].name.replace("Claude ", "") : r.model) + (r.cost ? ", " + Fit.money(r.cost) : "") + ")"
      : "Built-in estimate";

    box.append(h("div", { cls: "card report", id: "reportCard" },
      h("div", { cls: "rp-head" },
        h("div", { cls: "rp-title", text: r.posting.title || "This job" }),
        h("div", { cls: "small muted", text: [r.posting.company, source].filter(Boolean).join(" · ") })),
      sponsorFlag(r),
      h("div", { cls: "rp-hero" },
        h("div", { cls: "hero-wrap" }, h("span", { cls: "hero", id: "fitScore", text: r.fit == null ? "–" : r.fit + "%" }), h("span", { cls: "hero-label", text: "fit" })),
        h("div", { cls: "tile callback" }, h("div", { cls: "tile-label", text: "Callback chance" }),
          h("div", { cls: "tile-value", id: "callbackChance", text: r.callback ? r.callback.charAt(0).toUpperCase() + r.callback.slice(1) : "–" }))),
      r.fit == null ? null : meter(r.fit, fitCls, "Fit: " + r.fit + " of 100"),
      h("p", { cls: "small muted rp-note", text: r.summary || r.callbackWhy || (r.source === "claude" ? "" : "How well your saved experience covers what the job asks, with its main skills and title counting most. The callback chance is a rough guess from fit and level, not a prediction.") }),
      r.source === "claude" && r.summary && r.callbackWhy ? h("p", { cls: "small muted rp-note", text: r.callbackWhy }) : null,
      r.role && r.role.verdict ? h("div", { id: "roleFit" }, verdictLine({ strong: "good", partial: "warn", gap: "bad" }[r.role.verdict], "The role itself: " + r.role.note)) : null,
      thinHistory(),
      h("div", { cls: "rp-grid" }, payTile(r), levelTile(r), techTile(r), placeTile(r))));

    if (F.company) box.append(companyCard());

    var gaps = r.lines.filter(function (l) { return l.verdict === "gap"; });
    var partly = r.lines.filter(function (l) { return l.verdict === "partial"; });
    var fits = r.lines.filter(function (l) { return l.verdict === "strong"; });
    var toggle = h("input", { type: "checkbox", id: "markToggle", onchange: function (e) { F.highlights = e.target.checked; highlight(); } });
    toggle.checked = F.highlights;
    box.append(h("div", { cls: "card", id: "linesCard" },
      h("h2", { text: "Line by line" }),
      h("div", { cls: "legend" },
        h("span", { cls: "chip good" }, h("span", { cls: "v-icon", text: "✓" }), counts.strong + " fit"),
        h("span", { cls: "chip partial" }, h("span", { cls: "v-icon", text: "~" }), counts.partial + " partly"),
        h("span", { cls: "chip gap" }, h("span", { cls: "v-icon", text: "✕" }), counts.gap + (counts.gap === 1 ? " gap" : " gaps"))),
      h("label", { cls: "check small" }, toggle, h("span", { text: F.highlights ? (F.marked ? "Marked " + F.marked + " lines on the page" : "Marking lines on the page…") : "Mark lines on the page" })),
      group("Gaps", gaps, true, "gapLines"), group("Partly there", partly, true, "partialLines"), group("Fits", fits, false, "fitLines"),
      !gaps.length && !partly.length && !fits.length ? h("p", { cls: "none", text: "No requirement lines found. Highlight the description on the page and press Refresh." }) : null));

    box.append(claudeCard(r));
    return box;
  }
  var SUITS = { Strong: "good", Fair: "partial", Weak: "gap" };
  function companyCard() {
    var co = Company.merge(F.company, F.lookup);
    var m = Company.match(co, Panel.profile());
    var fromWeb = co.source === "lookup";
    var card = h("div", { cls: "card", id: "companyCard" },
      h("div", { cls: "co-head" }, h("h2", { text: co.name || "The company" }),
        m.level ? h("span", { cls: "chip " + SUITS[m.level], id: "companyMatch" }, h("span", { cls: "v-icon", "aria-hidden": "true", text: { Strong: "✓", Fair: "~", Weak: "✕" }[m.level] }), m.level + " match") : null),
      h("div", { cls: "small muted", text: fromWeb ? "Looked up by Claude on " + new Date(co.at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) + ", " + Fit.money(co.cost) : "From the posting" }),
      h("p", { cls: "co-summary", id: "companySummary", text: co.summary || "The posting doesn't describe the company." }),
      h("div", { cls: "rp-grid" },
        tile("Category", co.categories.join(", ") || co.industry || "Not clear", co.industry && co.categories.length ? h("div", { cls: "tile-note", text: co.industry }) : null),
        tile("Size", co.size ? co.size.size.name : "Not stated", h("div", { cls: "tile-note", text: co.size ? co.size.text : "Postings rarely say" }))));
    if (co.reviews) card.append(h("p", { cls: "small co-fact", id: "companyReviews" }, h("b", { text: "Employee reviews: " }), co.reviews));
    if (co.facts.length) card.append(h("p", { cls: "small co-fact", id: "companyFacts", text: co.facts.join(" · ") }));
    if (co.recent) card.append(h("p", { cls: "small co-fact" }, h("b", { text: "Recent: " }), co.recent));
    m.checks.forEach(function (c) { card.append(verdictLine(c.state, c.text)); });
    if (m.unset) card.append(h("p", { cls: "small muted co-fact", text: "Pick company sizes and fields under My info → What you're looking for to sharpen the match." }));
    if (fromWeb && co.sources.length) {
      card.append(h("details", { cls: "lines-group", id: "companySources" }, h("summary", { text: "Sources (" + co.sources.length + ")" }),
        h("ul", { cls: "co-sources small" }, ...co.sources.map(function (s) { return h("li", {}, h("a", { href: s.url, target: "_blank", rel: "noopener noreferrer", text: s.title })); }))));
    }
    if (F.lookup && !F.lookup.data.found) card.append(h("div", { cls: "note warn", text: "Claude couldn't find reliable information on this company." }));
    if (F.lookupError) card.append(h("div", { cls: "note warn", role: "status", text: F.lookupError }));
    if (!co.name) return card;
    if (F.lookupBusy) card.append(h("p", { cls: "small muted co-fact", role: "status", text: F.lookupBusy === companyKey(co.name) ? "Claude is looking up the company…" : "Claude is still looking up another company…" }));
    else if (F.settings.claudeKey) {
      var model = Fit.MODELS[F.settings.claudeModel] ? F.settings.claudeModel : Fit.DEFAULT_MODEL;
      card.append(h("div", { cls: "row" }, h("button", { cls: "btn", type: "button", id: "lookupCompany", onclick: runLookup,
        title: "Claude searches the web. Sends the company's name and how the posting describes it, and nothing about you.",
        text: (F.lookup ? "Look it up again" : "Look up size, funding and reviews") + " (about " + Fit.money(Company.estimate(model)) + ")" })));
    } else card.append(h("p", { cls: "small muted co-fact", text: "With a Claude key in My info, this can also look up size, funding, employee reviews and recent news." }));
    return card;
  }
  function claudeCard(r) {
    var card = h("div", { cls: "card", id: "claudeCard" });
    var model = Fit.MODELS[F.settings.claudeModel] ? F.settings.claudeModel : Fit.DEFAULT_MODEL;
    if (F.error) card.append(h("div", { cls: "note warn", role: "status", text: F.error }));
    if (!F.settings.claudeKey) {
      card.append(h("h2", { text: "A closer read" }),
        h("p", { cls: "small muted", text: "The built-in estimate matches skills it knows by name. Claude reads each line for meaning and picks up nuance. It needs your own Claude API key." }),
        h("div", { cls: "row" }, h("button", { cls: "btn", type: "button", id: "addKey", text: "Add a key in My info", onclick: function () { Setup.leave(); Panel.showView("info"); var d = document.querySelector('details[data-part="claude"]'); if (d) { d.open = true; d.scrollIntoView(); } } })));
      return card;
    }
    if (F.claudeBusy) {
      card.append(h("h2", { text: "Claude is reading the posting…" }), h("p", { cls: "small muted", text: "This usually takes under a minute." }));
      return card;
    }
    card.append(h("h2", { text: r.source === "claude" ? "Claude's reading" : "A closer read" }),
      h("p", { cls: "small muted", text: "Sends this description, your work history, education, skills and summary to Anthropic. Never your contact details or self-ID answers." }),
      h("div", { cls: "row" }, h("button", { cls: "btn" + (r.source === "claude" ? "" : " solid"), type: "button", id: "runClaude", onclick: runClaude,
        text: (r.source === "claude" ? "Run it again" : "Analyze with Claude") + " (about " + Fit.money(Fit.estimate(model)) + ")" })));
    return card;
  }
  function render() {
    if (S.view !== "fit") return;
    view.textContent = "";
    var p = Panel.profile();
    if (!p.jobs.length) {
      view.append(h("div", { cls: "card" }, h("h2", { text: "Add your work history first" }),
        h("p", { cls: "muted", text: "Fit compares a posting with your experience. Paste your resume in the setup guide and it fills most of this in." }),
        h("div", { cls: "row" }, h("button", { cls: "btn solid", type: "button", id: "fitSetup", text: "Set up my info", onclick: function () { Setup.open(); } }))));
      return;
    }
    if (F.status === "idle" || F.status === "reading") { view.append(h("p", { cls: "muted", text: "Reading the job description…" })); return; }
    if (F.status === "blocked") { view.append(h("div", { cls: "card" }, h("h2", { text: "Nothing to read here" }), h("p", { cls: "muted", text: "Open a job posting." }))); return; }
    if (F.status === "noaccess") {
      var host = ""; try { host = new URL(S.pageUrl).hostname; } catch (e) {}
      view.append(h("div", { cls: "card", id: "fitNoAccess" }, h("h2", { text: "Callback can't read this page yet" }),
        h("p", { cls: "muted", text: "Click the Callback toolbar icon on this page, or turn it on for the site." }),
        h("div", { cls: "row" }, h("button", { cls: "btn solid", type: "button", text: "Turn on for " + host, onclick: function () { Panel.turnOnSite().then(function () { read(true); }); } }))));
      return;
    }
    if (F.status === "failed") {
      view.append(h("div", { cls: "card", id: "fitFailed" }, h("h2", { text: "Couldn't rate this posting" }),
        h("p", { cls: "muted", text: "Something went wrong in Callback, not on the page." }),
        h("div", { cls: "row" }, h("button", { cls: "btn", type: "button", text: "Try again", onclick: function () { read(true); } }))));
      return;
    }
    if (F.status === "none") {
      view.append(h("div", { cls: "card", id: "noJd" }, h("h2", { text: "No job description found" }),
        h("p", { cls: "muted", text: "Open a posting. If the description is there but missed, highlight it on the page and press Refresh." }),
        h("div", { cls: "row" }, h("button", { cls: "btn", type: "button", text: "Refresh", onclick: function () { read(true); } }))));
      return;
    }
    var saved = Panel.savedNote();
    if (saved) view.append(saved);
    view.append(report(F.report));
    view.append(h("div", { cls: "row fit-foot" }, h("button", { cls: "btn ghost", type: "button", id: "refreshFit", text: "Refresh", onclick: function () { read(true); } }),
      h("span", { cls: "small muted", text: "Highlight part of the page first to judge just that part." })));
    view.append(h("div", { cls: "row fit-foot" }, h("button", { cls: "btn", type: "button", id: "fitSaveApplied", text: "Already applied? Save as Applied", onclick: function () { Panel.saveApplied(); } })));
  }

  // ---------- following the tab ----------
  var timer = 0;
  window.addEventListener("callback-tab", function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (S.view === "fit") return read(false);
      // A posting with no form: open on its report card, once per page. Between the steps of a form
      // there can be no fields for a moment, and that isn't a posting.
      if (S.formKey && S.formKey === Links.keyFor(S.pageUrl)) return;
      if (S.view === "fill" && !S.field && !S.review && Panel.formFields() === 0 && !F.autoShown[S.pageUrl] && Panel.profile().jobs.length) {
        F.autoShown[S.pageUrl] = true;
        read(false).then(function () {
          if (F.status === "ready" && S.view === "fill" && Panel.formFields() === 0 && !S.field) Panel.showView("fit");
        });
      }
    }, 900);
  });
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== "local") return;
    if (changes.settings) { F.settings = changes.settings.newValue || {}; render(); }
    if (changes.profile && F.posting && (F.status === "ready" || F.status === "failed")) analyze().then(function () { F.status = "ready"; render(); highlight(); }, function () { F.status = "failed"; render(); });
  });

  window.FitPanel = {
    state: F,
    render: function () { render(); read(false); },
    refresh: function () { return read(true); }
  };
  loadSettings();
})();
