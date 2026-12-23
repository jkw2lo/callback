/* Recognises links to a single job posting: on LinkedIn, on the job portals and on companies' own
   careers sites. Each posting gets one key however it's linked to, so the same job matches across
   tracking parameters, languages and a company's embedded job board. Used by seen.js on the page
   and by background.js. */
(function (root) {
  "use strict";

  var UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

  // Which host, and where the posting's id sits in the path. With perHost, ids are only unique within one company.
  var PORTALS = [
    { name: "greenhouse", host: /(^|\.)greenhouse\.io$/, path: /\/jobs\/(\d+)/ },
    { name: "lever", host: /^jobs\.(eu\.)?lever\.co$/, path: new RegExp("^/[^/]+/(" + UUID + ")", "i") },
    { name: "ashby", host: /^jobs\.ashbyhq\.com$/, path: new RegExp("^/[^/]+/(" + UUID + ")", "i") },
    { name: "smartrecruiters", host: /^(jobs|careers)\.smartrecruiters\.com$/, path: /^\/[^/]+\/(\d{6,})/ },
    { name: "workable", host: /^apply\.workable\.com$/, path: /\/j\/([a-z0-9]{6,})/i },
    { name: "workday", host: /\.myworkday(jobs|site)\.com$/, path: /\/(?:job|details)\/(?:[^/]+\/)?([^/]+_[^/]+)/i, perHost: true },
    { name: "icims", host: /\.icims\.com$/, path: /\/jobs\/(\d+)\//, perHost: true },
    { name: "bamboohr", host: /\.bamboohr\.com$/, path: /\/(?:careers|jobs)\/(\d+)/, perHost: true },
    { name: "jobvite", host: /^jobs\.jobvite\.com$/, path: /\/job\/([a-z0-9]{6,})/i },
    { name: "breezy", host: /\.breezy\.hr$/, path: /^\/p\/([0-9a-f]{8,})/i, perHost: true },
    { name: "recruitee", host: /\.recruitee\.com$/, path: /^\/(?:l\/[^/]+\/)?o\/([^/]+)/i, perHost: true },
    { name: "taleo", host: /\.taleo\.net$/, path: /\/jobdetail\.ftl$/i, param: "job", perHost: true }
  ];
  // Company pages that embed a portal pass the posting's id along in the address
  var EMBEDS = [
    ["gh_jid", "greenhouse", /^\d+$/],
    ["ashby_jid", "ashby", new RegExp("^" + UUID + "$", "i")]
  ];

  var JOB_WORD = /^(jobs?|positions?|openings?|vacanc(y|ies)|opportunit(y|ies)|requisitions?)$/i;
  var CAREERS_WORD = /^(careers?|join-us|work-with-us)$/i;
  var CAREERS_HOST = /(^|\.)(jobs?|careers?)\./i;
  var LOCALE = /^[a-z]{2}([-_][a-z]{2})?$/i;
  var LONG_ID = new RegExp("(^|[^a-z0-9])[a-z]{0,3}-?\\d{5,}([^a-z0-9]|$)|" + UUID, "i");
  // Small companies often link to /careers/product-designer, with no id. A role word tells that from /careers/benefits
  var ROLE = /(^|-)(engineer|developer|designer|manager|director|analyst|scientist|specialist|coordinator|associate|assistant|lead|head|architect|researcher|recruiter|representative|consultant|strategist|writer|editor|producer|accountant|counsel|administrator|technician|intern|partner|planner|buyer|nurse|teacher|officer|executive|advisor|supervisor|marketer|president|controller|operator)(-|$)/i;
  // "Jobs" on build servers and code hosts aren't vacancies
  var NOT_VACANCIES = /\/(-|actions|pipelines?|builds?|workflows?|runs?)\//i;

  function parse(href, base) {
    try { var u = new URL(href, base); return /^https?:$/.test(u.protocol) ? u : null; } catch (e) { return null; }
  }
  function hostOf(u) { return u.hostname.replace(/^www\./, "").toLowerCase(); }
  function isLinkedIn(host) { return /(^|\.)linkedin\.com$/i.test(host); }
  function linkedInKey(id) { return /^\d{6,}$/.test(id || "") ? "job:linkedin:" + id : null; }
  function site(host, parts) { return { key: "job:" + host + "/" + parts.join("/").toLowerCase(), kind: "site" }; }

  function companySite(u, host) {
    if (NOT_VACANCIES.test(u.pathname)) return null;
    var parts = u.pathname.split("/").filter(Boolean);
    if (parts.length && LOCALE.test(parts[0])) parts.shift(); // /en-us/… and /fr/… are the same posting
    var word = parts.findIndex(function (p) { return JOB_WORD.test(p) || CAREERS_WORD.test(p); });
    if (word === -1 && !CAREERS_HOST.test(host)) return null;
    for (var i = word + 1; i < parts.length; i++) {
      var numbered = i > 0 && JOB_WORD.test(parts[i - 1]) && /^\d{3,}(-|$)/.test(parts[i]);
      if (numbered || LONG_ID.test(parts[i])) return site(host, parts.slice(0, i + 1)); // what follows the id can vary
    }
    var last = parts.length - 1;
    return last > word && ROLE.test(parts[last].replace(/\.html?$/i, "")) ? site(host, parts) : null;
  }

  // { key, kind } for one posting's address, or null. Kind "site" is a company's own page; "selected" is a
  // LinkedIn list with that job open beside it.
  function match(href, base) {
    var u = parse(href, base), m;
    if (!u) return null;
    var host = hostOf(u);
    if (isLinkedIn(host)) {
      m = /\/jobs\/view\/(?:[^/]*-)?(\d{6,})(?:\/|$)/.exec(u.pathname);
      if (m) return { key: linkedInKey(m[1]), kind: "linkedin" };
      var picked = /\/jobs(\/|$)/.test(u.pathname) && linkedInKey(u.searchParams.get("currentJobId"));
      return picked ? { key: picked, kind: "selected" } : null;
    }
    for (var i = 0; i < EMBEDS.length; i++) {
      var id = u.searchParams.get(EMBEDS[i][0]);
      if (id && EMBEDS[i][2].test(id)) return { key: "job:" + EMBEDS[i][1] + ":" + id.toLowerCase(), kind: EMBEDS[i][1] };
    }
    var portal = PORTALS.filter(function (p) { return p.host.test(host); })[0];
    if (!portal) return companySite(u, host);
    m = portal.path.exec(u.pathname);
    var found = m && (portal.param ? u.searchParams.get(portal.param) : m[1]);
    return found ? { key: "job:" + portal.name + ":" + (portal.perHost ? host + "/" : "") + found.toLowerCase(), kind: portal.name } : null;
  }

  // Links on a page: the key and the pattern it follows, or null if it isn't a listing here
  function listing(href, page) {
    var job = match(href, page);
    // LinkedIn's filter and paging links all carry the open job's id
    if (!job || job.kind === "selected") return null;
    // Careers pages often link out to a portal, but another company's own site isn't a listing here
    if (job.kind === "site") {
      var tail = function (u) { return hostOf(parse(u, page)).split(".").slice(-2).join("."); };
      if (tail(href) !== tail(page)) return null;
    }
    return job;
  }
  function key(href) { var job = match(href); return job ? job.key : ""; }

  root.Jobs = { match: match, listing: listing, key: key, linkedInKey: linkedInKey, isLinkedIn: isLinkedIn };
})(typeof window !== "undefined" ? window : globalThis);
