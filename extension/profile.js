/* Your saved info. It lives only in this extension's storage in this browser: it never goes
   to Firebase or the board, and a page sees a value only when you fill it in from the panel. */
(function (root) {
  "use strict";

  var BASICS = ["firstName", "lastName", "preferredName", "pronouns", "email", "phone", "street", "city", "region", "postal", "country", "location", "linkedin", "github", "portfolio", "website"];
  var TEXTS = ["salary", "availability", "yearsExp", "hearAbout", "skills", "summary"];

  function blank() {
    var basics = {};
    BASICS.forEach(function (k) { basics[k] = ""; });
    return { basics: basics, jobs: [], education: [], answers: {}, texts: {}, saved: [], learned: {}, prefs: blankPrefs() };
  }
  // What you're looking for, for the Fit tab
  function blankPrefs() {
    return { payMin: "", payMax: "", currency: "USD", styles: { remote: true, hybrid: true, onsite: true }, places: "", sizes: {}, industries: [] };
  }
  function normalize(p) {
    var out = blank();
    if (!p || typeof p !== "object") return out;
    BASICS.forEach(function (k) { if (p.basics && typeof p.basics[k] === "string") out.basics[k] = p.basics[k]; });
    ["jobs", "education", "saved"].forEach(function (k) { if (Array.isArray(p[k])) out[k] = p[k].filter(function (x) { return x && typeof x === "object"; }); });
    ["answers", "texts", "learned"].forEach(function (k) { if (p[k] && typeof p[k] === "object" && !Array.isArray(p[k])) out[k] = p[k]; });
    if (p.prefs && typeof p.prefs === "object") {
      var pr = p.prefs;
      out.prefs.payMin = pr.payMin == null ? "" : String(pr.payMin);
      out.prefs.payMax = pr.payMax == null ? "" : String(pr.payMax);
      if (/^[A-Z]{3}$/.test(pr.currency || "")) out.prefs.currency = pr.currency;
      if (pr.styles && typeof pr.styles === "object") ["remote", "hybrid", "onsite"].forEach(function (k) { if (typeof pr.styles[k] === "boolean") out.prefs.styles[k] = pr.styles[k]; });
      if (typeof pr.places === "string") out.prefs.places = pr.places;
      // Only the company sizes you've ruled out are kept
      if (pr.sizes && typeof pr.sizes === "object") ["startup", "small", "mid", "large", "enterprise"].forEach(function (k) { if (pr.sizes[k] === false) out.prefs.sizes[k] = false; });
      if (Array.isArray(pr.industries)) out.prefs.industries = pr.industries.filter(function (x) { return typeof x === "string"; });
    }
    return out;
  }
  function load() {
    return chrome.storage.local.get("profile").then(function (r) { return normalize(r.profile); });
  }
  // "writer" lets a panel tell its own saves from another window's
  function save(p, writer) { return chrome.storage.local.set({ profile: Object.assign({}, p, { writer: writer }) }); }
  function isEmpty(p) {
    return !BASICS.some(function (k) { return p.basics[k]; }) && !p.jobs.length && !p.education.length;
  }

  // "Nov 2024" -> "2024-11"; "2019" -> "2019"; anything else, such as "Present", -> ""
  var MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  function parseDate(s) {
    var t = String(s || "").trim().toLowerCase();
    var named = /^([a-z]{3})[a-z]*\.?\s+(\d{4})$/.exec(t);
    if (named && MONTHS.indexOf(named[1]) >= 0) {
      var m = MONTHS.indexOf(named[1]) + 1;
      return named[2] + "-" + (m < 10 ? "0" : "") + m;
    }
    return /^\d{4}(-\d{2})?$/.test(t) ? t : "";
  }

  // A resume pasted as text, read into the same shape as resume.json. It's a best guess for you to
  // check: jobs are found by their dates, and what it can't place is left out rather than misfiled.
  var MONTH = "(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?,?\\s+|\\d{1,2}/)?";
  var DATES = new RegExp("\\(?\\b(" + MONTH + "(?:19|20)\\d{2})\\s*(?:-|–|—|to|until)\\s*(" + MONTH + "(?:19|20)\\d{2}|present|current|now|today|ongoing)\\b\\)?", "i");
  var ONE_DATE = new RegExp("\\(?\\b(" + MONTH + "(?:19|20)\\d{2})\\b\\)?", "i");
  var SECTIONS = [
    ["experience", /^((work|professional|relevant|employment|career)\s+)?(experience|history)$|^employment$|^work experience\b.{0,12}$/],
    ["education", /^education\b.{0,30}$|^academic (background|history)$/],
    ["skills", /^((technical|core|key|professional)\s+)?(skills|competencies|expertise)\b.{0,30}$|^(tools|technologies)( (and|&) \w+)?$/],
    ["summary", /^((professional|executive|career)\s+)?(summary|profile)$|^(about( me)?|objective)$/],
    ["other", /^(\w+\s+)?projects\b.{0,30}$|^(certificat\w+|awards?|honou?rs|publications|volunteer\w*|interests|languages|references|activities|leadership|hobbies|courses|training)\b.{0,30}$/]
  ];
  var BULLET = /^\s*(?:[•●▪◦‣∙·*]|[-–—](?=\s)|o(?=\s+[A-Z]))\s*/;
  var TITLE = /\b(manager|engineer|analyst|developer|director|lead|leader|associate|consultant|specialist|coordinator|designer|architect|scientist|officer|head|president|vp|assistant|intern|administrator|owner|partner|strategist|advisor|adviser|representative|executive|supervisor|nurse|teacher|founder|accountant|researcher|writer|editor|producer|recruiter|planner|technician|principal|fellow|clerk|agent|counsel|attorney)\b/i;
  var PLACE = /^(remote|hybrid|[A-Z][A-Za-z.' ]+,\s*([A-Z]{2}|[A-Z][A-Za-z. ]+)(,\s*[A-Z][A-Za-z. ]+)?)$/;
  var SCHOOL = /\b(university|college|institute|school|academy|polytechnic|université)\b/i;
  var DEGREE = /\b(bachelor|master|doctor|ph\.?d|mba|diploma|associate of|b\.?sc?\b|b\.?a\b|m\.?sc?\b|m\.?a\b|b\.?eng|m\.?eng|certificate|degree)/i;

  function dateOf(s) {
    var n = /^(\d{1,2})\/(\d{4})$/.exec(s.trim());
    if (n && +n[1] >= 1 && +n[1] <= 12) return n[2] + "-" + (n[1].length < 2 ? "0" : "") + n[1];
    return s.replace(/,/g, "").trim();
  }
  function pieces(lines) {
    var out = [];
    lines.forEach(function (l) {
      l.split(/\s*[|•·\t]\s*|\s{3,}|\s+[–—-]\s+|\s+at\s+(?=[A-Z])/).forEach(function (x) {
        x = x.replace(/^[\s,;(]+|[\s,;(]+$/g, "");
        if (!x) return;
        // "Analyst, Initech" is two things; "Toronto, Canada" is one
        var c = x.indexOf(", ");
        if (c > 0 && TITLE.test(x.slice(0, c)) && !TITLE.test(x.slice(c))) out.push(x.slice(0, c), x.slice(c + 2));
        else out.push(x);
      });
    });
    return out;
  }
  function takePiece(list, test) {
    for (var i = 0; i < list.length; i++) if (test(list[i])) return list.splice(i, 1)[0];
    return "";
  }
  // Entries in a section: each is the lines around a date, then what follows until the next one
  function entries(lines) {
    var out = [], cur = null, waiting = [];
    lines.forEach(function (raw, i) {
      var bullet = BULLET.test(raw), text = raw.replace(BULLET, "").trim();
      var when = !bullet && text.length < 160 && DATES.exec(text);
      if (when) {
        cur = { head: waiting.concat(text.replace(DATES, " | ").trim()), start: dateOf(when[1]), end: dateOf(when[2]), points: [] };
        waiting = [];
        out.push(cur);
        return;
      }
      // A short line just above a date belongs to the entry below it
      var soon = lines.slice(i + 1, i + 3).some(function (l, k, two) { return !BULLET.test(l) && DATES.test(l) && !two.slice(0, k).some(function (x) { return BULLET.test(x); }); });
      if (!bullet && soon && text.length < 100 && /^[A-Z0-9]/.test(text) && !/[.;]$/.test(text) && (!cur || cur.points.length)) { waiting.push(text); return; }
      if (!cur) return;
      if (bullet) { cur.points.push(text); cur.bullets = true; }
      else if (!cur.points.length && text.length < 100 && cur.head.length < 4 && !/[.;]$/.test(text)) cur.head.push(text);
      else if (cur.points.length && (cur.bullets || /^[a-z]/.test(text))) cur.points[cur.points.length - 1] += " " + text; // a wrapped line
      else cur.points.push(text);
    });
    return out;
  }
  function fromText(text) {
    var r = { name: "", location: "", email: "", phone: "", links: [], summary: "", experience: [], education: [], skills: [] };
    var by = { top: [], experience: [], education: [], skills: [], summary: [], other: [] }, section = "top";
    String(text || "").replace(/\r/g, "").replace(/\u00a0/g, " ").split("\n").forEach(function (raw) {
      var line = raw.trim();
      if (!line) return;
      var bare = line.replace(/[:\s]+$/, "").toLowerCase();
      var inline = /^((?:technical |core |key )?skills|summary|profile)\s*:\s+(\S.*)$/i.exec(line); // "Skills: SQL, Python"
      if (inline) { section = /skills/i.test(inline[1]) ? "skills" : "summary"; by[section].push(inline[2]); return; }
      var found = bare.length < 45 && !/[:,]/.test(bare) && !BULLET.test(line) && !DATES.test(line) && SECTIONS.filter(function (s) { return s[1].test(bare); })[0];
      if (found) section = found[0]; else by[section].push(raw.replace(/\s+$/, ""));
    });
    var all = String(text || "");
    r.email = (/[\w.+-]+@[\w-]+\.[\w.-]*\w/.exec(all) || [""])[0];
    r.phone = ((/(?:\+\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/.exec(by.top.join("\n")) || [""])[0]).trim();
    [["LinkedIn", /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[\w%-]+/i], ["GitHub", /(?:https?:\/\/)?(?:www\.)?github\.com\/[\w-]+/i]].forEach(function (l) {
      var m = l[1].exec(all);
      if (m) r.links.push({ label: l[0], url: /^http/i.test(m[0]) ? m[0] : "https://" + m[0] });
    });
    by.top.slice(0, 4).some(function (l) {
      var t = l.split(/[|•·,]/)[0].trim();
      if (!/^[\p{L}.'’-]+(\s+[\p{L}.'’-]+){1,3}$/u.test(t) || TITLE.test(t)) return false;
      r.name = t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s'’-])\p{L}/gu, function (c) { return c.toUpperCase(); }) : t;
      return true;
    });
    r.location = by.top.join(" | ").split(/\s*[|•·]\s*/).map(function (x) { return x.trim(); }).filter(function (x) { return PLACE.test(x) && x !== r.name; })[0] || "";
    r.summary = by.summary.map(function (l) { return l.trim(); }).join(" ").slice(0, 3000);
    entries(by.experience).forEach(function (e) {
      var bits = pieces(e.head), where = takePiece(bits, function (x) { return PLACE.test(x) && !TITLE.test(x); }), role = takePiece(bits, function (x) { return TITLE.test(x); });
      var org = bits.shift() || "";
      if (!role && !org) return;
      // Two spells under one title, each with its own dates: the second line has no title of its own
      var above = r.experience[r.experience.length - 1];
      if (!role && above && above.org === org && !above.points.length) role = above.role;
      r.experience.push({ role: role || bits.shift() || "", org: org, where: where, start: e.start, end: e.end.replace(/^(now|today|ongoing)$/i, "Present"), points: e.points });
    });
    // Schools often have one date, or none
    var school = null;
    by.education.forEach(function (raw) {
      var line = raw.replace(BULLET, "").trim(), when = DATES.exec(line), one = !when && ONE_DATE.exec(line);
      // "York University, B.Sc. in Statistics" is two things; "University of Waterloo, Canada" is one
      line = line.replace(/,\s+(?=\S)/g, function (m, at) { return SCHOOL.test(line.slice(0, at)) !== SCHOOL.test(line.slice(at)) && DEGREE.test(line.slice(0, at)) !== DEGREE.test(line.slice(at)) ? " | " : m; });
      pieces([line.replace(DATES, " | ").replace(when ? /$^/ : ONE_DATE, " | ")]).forEach(function (x) {
        var isSchool = SCHOOL.test(x), isDegree = DEGREE.test(x) && !(isSchool && /university|college/i.test(x) && !/ (at|from) /i.test(x));
        if (!isSchool && !isDegree) return;
        if (!school || (isSchool && !isDegree && school.school) || (isDegree && school.degree)) { school = { school: "", degree: "", note: "", start: "", end: "" }; r.education.push(school); }
        if (isDegree) school.degree = x; else school.school = x;
      });
      if (school && when && !school.end) { school.start = dateOf(when[1]); school.end = dateOf(when[2]); }
      else if (school && one && !school.end) school.end = dateOf(one[1]);
    });
    // A list in commas that runs onto the next line is one list; without commas, each line is a skill
    var listed = "";
    by.skills.forEach(function (l, i) {
      var t = l.replace(BULLET, "").replace(/^[^:,]{2,40}:\s*/, "").trim(), before = by.skills[i - 1] || "";
      var runsOn = i && /,/.test(before) && !/^[^:,]{2,40}:/.test(l.trim()) && !BULLET.test(l);
      listed += (i ? (runsOn ? " " : ", ") : "") + t;
    });
    var items = listed.split(/\s*[,;|•·]\s*/).filter(Boolean);
    if (items.length) r.skills = [{ items: items.filter(function (x, i) { return items.indexOf(x) === i; }) }];
    return r;
  }

  // The Projects site's resume.json. Only ever fills blanks and adds what's missing.
  function importResume(p, r) {
    var added = { jobs: 0, education: 0, basics: 0, texts: 0 };
    function fill(k, v) {
      if (v && !p.basics[k]) { p.basics[k] = String(v).trim(); added.basics++; }
    }
    var name = String(r.name || "").trim().split(/\s+/);
    if (name[0]) fill("firstName", name[0]);
    if (name.length > 1) fill("lastName", name.slice(1).join(" "));
    fill("location", r.location);
    fill("email", r.email);
    fill("phone", r.phone);
    (Array.isArray(r.links) ? r.links : []).forEach(function (l) {
      var what = String((l && (l.label || l.url)) || "").toLowerCase();
      if (/linkedin/.test(what)) fill("linkedin", l.url);
      else if (/github/.test(what)) fill("github", l.url);
      else if (/portfolio/.test(what)) fill("portfolio", l.url);
      else fill("website", l.url);
    });
    (Array.isArray(r.experience) ? r.experience : []).forEach(function (e) {
      var same = p.jobs.some(function (j) { return j.company === e.org && j.title === e.role; });
      if (same) return;
      p.jobs.push({
        company: e.org || "", title: e.role || "", location: e.where || "",
        start: parseDate(e.start), end: parseDate(e.end), current: /present|current/i.test(e.end || ""),
        description: (Array.isArray(e.points) ? e.points : []).map(function (x) { return "• " + x; }).join("\n")
      });
      added.jobs++;
    });
    (Array.isArray(r.education) ? r.education : []).forEach(function (e) {
      var same = p.education.some(function (x) { return x.school === e.school && x.degree === e.degree; });
      if (same) return;
      p.education.push({ school: e.school || "", degree: e.degree || "", field: e.note || "", start: parseDate(e.start), end: parseDate(e.end), gpa: "" });
      added.education++;
    });
    if (Array.isArray(r.skills) && !(p.texts.skills)) {
      p.texts.skills = r.skills.map(function (g) { return (g.items || []).join(", "); }).filter(Boolean).join(", ");
      if (p.texts.skills) added.texts++;
    }
    if (r.summary && !p.texts.summary) { p.texts.summary = String(r.summary); added.texts++; }
    return added;
  }

  root.Profile = { BASICS: BASICS, TEXTS: TEXTS, blank: blank, normalize: normalize, load: load, save: save, isEmpty: isEmpty, parseDate: parseDate, fromText: fromText, importResume: importResume };
})(typeof window !== "undefined" ? window : globalThis);
