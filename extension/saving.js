/* What goes to the board when you've applied: the posting, how it fit and the link you sent.
   Used by the side panel's Save as Applied and by background.js when an application goes
   through by itself. Postings you open are kept in this browser only, the 30 most recent. */
(function (root) {
  "use strict";

  var STEP = /\/(apply|application|confirmation|thanks|thank-you|thankyou|submitted|success)(\/|$)/i;
  function isStep(url) { try { return STEP.test(new URL(url).pathname); } catch (e) { return false; } }

  // The description is usually on the posting, not on the form or the thank-you page after it
  async function keep(posting) {
    if (!posting || !posting.url || (posting.jd || "").length < 200) return;
    var key = root.Match.cleanUrl(posting.url);
    var all = (await chrome.storage.local.get("postings")).postings || {};
    if (all[key] && isStep(posting.url)) return; // a form's own words don't replace the description
    all[key] = { url: posting.url, title: posting.title || "", company: posting.company || "", location: posting.location || "", pay: posting.pay || "", jd: String(posting.jd).slice(0, 30000), at: Date.now() };
    Object.keys(all).sort(function (a, b) { return all[b].at - all[a].at; }).slice(30).forEach(function (k) { delete all[k]; });
    await chrome.storage.local.set({ postings: all });
  }
  async function kept(url) {
    var key = root.Match.cleanUrl(url);
    var all = (await chrome.storage.local.get("postings")).postings || {};
    if (all[key]) return all[key];
    var near = Object.keys(all).filter(function (k) { return key.indexOf(k + "/") === 0 || k.indexOf(key + "/") === 0; })
      .sort(function (a, b) { return all[b].at - all[a].at; })[0];
    return near ? all[near] : null;
  }

  // x: { url, here: what extract.js read from the page, profile, tag: the job on the board, link }
  async function draft(x) {
    var here = x.here, was = await kept(x.url);
    var fresh = here && (here.jd || "").length >= 200 ? here : null;
    if (fresh) await keep(Object.assign({}, fresh, { url: x.url }));
    // The posting's own details beat the form's or the thank-you page's
    var base = was || fresh || here || {};
    var pick = function (k) { return base[k] || (here && here[k]) || ""; };
    var jds = [was && was.jd, was && isStep(x.url) ? "" : fresh && fresh.jd].filter(Boolean);
    var posting = {
      company: pick("company"), title: pick("title"), location: pick("location"), pay: pick("pay"),
      jd: jds.sort(function (a, b) { return b.length - a.length; })[0] || "",
      url: was ? was.url : x.url.replace(/\/(apply|application|confirmation|thanks|thank-you|submitted|success)\/?(\?.*)?$/i, "")
    };
    var fit = null;
    if (posting.jd.length >= 200 && x.profile.jobs.length) {
      var report = root.Fit.analyze(posting, x.profile);
      var ai = ((await chrome.storage.local.get("fitCache")).fitCache || {})[posting.url];
      if (ai) report = root.Fit.merge(report, ai.ai);
      if (report.fit != null) {
        fit = {
          score: report.fit, callback: report.callback || "", source: report.source, at: Date.now(),
          gaps: report.lines.filter(function (l) { return l.verdict === "gap"; }).slice(0, 3).map(function (l) { return l.text.replace(/^[•\-–*\s]+/, "").slice(0, 200); })
        };
      }
    }
    return Object.assign(posting, { fit: fit, tag: x.tag || "", link: x.link || null });
  }

  root.Saving = { keep: keep, kept: kept, draft: draft };
})(typeof window !== "undefined" ? window : globalThis);
