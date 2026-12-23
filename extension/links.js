/* The tracked link each application gets. One unused link is always ready. Filling it into a form
   or copying it keeps it for that application, and a fresh one takes its place. "Save as Applied"
   then puts the job on your board under the link you really sent.

   Links only count visits on the Projects site, so they're offered only to someone whose own
   portfolio is that site: nobody else's application should carry them. */
(function (root) {
  "use strict";

  var SITE = "https://jkw2lo.github.io/projects/";
  var LETTERS = "abcdefghjkmnpqrstuvwxyz23456789"; // the board's: no look-alikes
  var KEEP = 90 * 864e5, MOST = 300, RECENT = 2 * 36e5;
  var TAG = /^[a-z0-9-]{1,16}$/;

  function newTag(taken) {
    var tag;
    do {
      tag = Array.from(crypto.getRandomValues(new Uint8Array(6)), function (b) { return LETTERS[b % LETTERS.length]; }).join("");
    } while ((taken || []).indexOf(tag) >= 0);
    return tag;
  }
  function clean(raw) {
    var r = raw && typeof raw === "object" ? raw : {};
    return {
      ready: TAG.test(r.ready || "") ? r.ready : "",
      used: (Array.isArray(r.used) ? r.used : []).filter(function (u) {
        return u && TAG.test(u.tag || "") && typeof u.key === "string" && Date.now() - u.at < KEEP;
      }).slice(0, MOST)
    };
  }

  // Which application a page belongs to. Some sites show every job at one address, with the
  // job's id after the "?", and those must not share a link.
  function keyFor(url) {
    var base = root.Match.cleanUrl(url);
    if (!base) return "";
    base = base.replace(/\/(apply|application)\/.*$/, ""); // steps inside a form
    var ids = [];
    try {
      new URL(url).searchParams.forEach(function (v, k) {
        if (/job|req|posting|position|vacancy|opening/i.test(k) && !/^(gh_jid|currentJobId)$/i.test(k) || /^(id|jid|pid|token)$/i.test(k)) ids.push(k.toLowerCase() + "=" + v.toLowerCase());
      });
    } catch (e) {}
    return base + (ids.length ? "?" + ids.sort().join("&") : "");
  }

  function linksFor(tag) { return { home: SITE + "?for=" + tag, resume: SITE + "?for=" + tag + "#resume" }; }
  function tagIn(value) {
    var m = String(value || "").indexOf(SITE + "?for=") === 0 && /\?for=([a-z0-9-]{1,16})(#resume)?$/.exec(value);
    return m ? m[1] : "";
  }
  function isOn(profile) {
    var b = (profile && profile.basics) || {};
    return [b.portfolio, b.website].some(function (u) {
      return /^(https?:\/\/)?(www\.)?jkw2lo\.github\.io\/projects(\/|\?|#|$)/i.test(String(u || "").trim());
    });
  }

  // The latest link sent (or offered, then taken back) on this application
  function find(state, key) {
    return (key && state.used.filter(function (u) { return u.key === key; })[0]) || null;
  }
  function usedLately(state) {
    return state.used.some(function (u) { return !u.off && Date.now() - u.at < RECENT; });
  }

  // What to tell the board. "Unused" is only said when it's sure: not when a link went out
  // lately from some other page, which may well have been this same application.
  function forSave(state, url, profile, skip, otherwise) {
    var key = keyFor(url);
    var sent = state.used.filter(function (u) { return u.key === key && !u.off && !(skip && skip(u.tag)); })[0] || otherwise;
    if (sent) return { tag: sent.tag, at: sent.at };
    return isOn(profile) && !usedLately(state) ? { tag: "", at: 0, unused: true } : null;
  }

  // ---------- changes: worked out on what the panel holds, then again on what's stored ----------
  function use(state, u) { // { tag, key, at, how, next }
    var used = state.used.filter(function (x) { return !(x.tag === u.tag && x.key === u.key); });
    used.unshift({ tag: u.tag, key: u.key, at: u.at, how: u.how });
    return { ready: state.ready === u.tag ? u.next : state.ready, used: used.slice(0, MOST) };
  }
  // Undone on the form. A copied link may already be somewhere else, so that one stays used.
  function takeBack(state, u) {
    return { ready: state.ready, used: state.used.map(function (x) {
      return x.tag === u.tag && x.key === u.key && x.how === "filled" ? Object.assign({}, x, { off: true }) : x;
    }) };
  }
  // One at a time, so two windows can't hand out the same link
  function store(change) {
    return navigator.locks.request("callback-links", async function () {
      var was = (await chrome.storage.local.get("links")).links;
      var next = clean(was);
      if (!next.ready) next.ready = newTag();
      if (change) next = change(next);
      if (JSON.stringify(next) !== JSON.stringify(was)) await chrome.storage.local.set({ links: next });
      return next;
    });
  }

  root.Links = { newTag: newTag, clean: clean, keyFor: keyFor, linksFor: linksFor, tagIn: tagIn, isOn: isOn, find: find, forSave: forSave, use: use, takeBack: takeBack, store: store };
})(typeof window !== "undefined" ? window : globalThis);
