/* Captures a posting when you right-click it and opens the board with the details filled in
   for you to check. Saving happens on the board, which is already signed in, so this extension
   never holds an account. It keeps only a short list of your jobs (company, role, link) so the
   side panel can offer the right tracked link.

   When you send an application, submit.js says so, and the job goes to the board once the site
   confirms it: see "applications that save themselves" below.

   The toolbar icon opens the side panel, which fills application forms: see panel.js and fill.js.

   activeTab lets it read the tab you just acted on, at the moment you acted. */

importScripts("profile.js", "concepts.js", "match.js", "links.js", "fit.js", "saving.js", "jobs.js");

const LIVE_BOARD = "https://jkw2lo.github.io/callback/";

// For testing against a local copy: chrome.storage.local.set({ boardUrl: "http://127.0.0.1:8765/callback/" })
async function boardUrl() {
  const { boardUrl: url } = await chrome.storage.local.get("boardUrl");
  return url || LIVE_BOARD;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "add", title: "Add to Callback", contexts: ["page", "selection", "frame"] });
    chrome.contextMenus.create({ id: "board", title: "Open my board", contexts: ["action", "page"] });
    chrome.contextMenus.create({ id: "fill", title: "Fill this application", contexts: ["page", "frame", "editable"] });
  });
});

// A board that was open before the extension was installed, updated or reloaded: connect it without a refresh
chrome.runtime.onInstalled.addListener(async () => {
  const url = await boardUrl();
  for (const tab of await chrome.tabs.query({ url: url + "*" })) {
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["bridge.js"] }).catch(() => {});
  }
});

// Sites you turned on before submit.js or seen.js existed
chrome.runtime.onInstalled.addListener(async () => {
  const sites = (await chrome.scripting.getRegisteredContentScripts()).filter((s) => s.id.startsWith("site-") && !s.js.includes("seen.js"));
  if (sites.length) await chrome.scripting.updateContentScripts(sites.map((s) => ({ id: s.id, js: ["fill.js", "submit.js", "jobs.js", "seen.js"] }))).catch(() => {});
});

async function extract(tabId, frameId) {
  try {
    const [hit] = await chrome.scripting.executeScript({ target: { tabId, frameIds: [frameId] }, files: ["extract.js"] });
    return (hit && hit.result) || null;
  } catch (e) {
    return null; // Chrome's own pages, the Web Store and some embedded frames can't be read
  }
}

// A posting embedded from a job portal lives in a frame, and has the better details
function combine(top, frame) {
  if (!frame || (frame.jd || "").length < 200) return top;
  if (!top) return frame;
  return {
    company: frame.company || top.company,
    title: frame.title || top.title,
    location: frame.location || top.location,
    pay: frame.pay || top.pay,
    jd: frame.jd
  };
}

async function capture(info, tab) {
  if (!tab || !tab.id) return;
  const top = await extract(tab.id, 0);
  const frame = info && info.frameId ? await extract(tab.id, info.frameId) : null;
  const found = combine(top, frame) || {};
  const pageUrl = /^https?:/.test(tab.url || "") ? tab.url : "";
  const draft = {
    company: found.company || "",
    title: found.title || (top ? "" : tab.title || ""),
    location: found.location || "",
    pay: found.pay || "",
    url: pageUrl,
    // Chrome hands over a selection even from a page it can't read, without its line breaks
    jd: found.jd || (info && info.selectionText) || ""
  };
  // A link you already sent from this page goes with the job
  const sent = Links.find(Links.clean((await chrome.storage.local.get("links")).links), Links.keyFor(pageUrl));
  if (sent && !sent.off) draft.link = { tag: sent.tag, at: sent.at };
  await chrome.storage.session.set({ draft });
  await showBoard(tab);
}

// "Save as Applied": hand the job to the board without taking you away from the page you're on
async function saveQuietly(draft) {
  const text = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
  const clean = {
    company: text(draft.company, 120), title: text(draft.title, 160), location: text(draft.location, 120),
    pay: text(draft.pay, 80), url: /^https?:\/\//i.test(draft.url || "") ? text(draft.url, 2000) : "", jd: text(draft.jd, 30000),
    tag: /^[a-z0-9-]{1,16}$/i.test(draft.tag || "") ? draft.tag : "",
    fit: draft.fit && typeof draft.fit === "object" ? draft.fit : null,
    link: draft.link ? { tag: text(draft.link.tag, 16), at: Number(draft.link.at) || 0, unused: draft.link.unused === true } : null,
    undo: draft.undo ? { tag: text(draft.undo.tag, 16), outcome: text(draft.undo.outcome, 10) } : null,
    saveId: text(draft.saveId, 40),
    autoSave: true
  };
  await chrome.storage.session.set({ draft: clean });
  const url = await boardUrl();
  const [open] = await chrome.tabs.query({ url: url + "*" });
  if (open) {
    try { await chrome.tabs.sendMessage(open.id, { type: "draft-ready" }); }
    catch (e) { await chrome.tabs.reload(open.id); }
    return;
  }
  await chrome.tabs.create({ url, active: false });
}

async function showBoard(fromTab) {
  const url = await boardUrl();
  const [open] = await chrome.tabs.query({ url: url + "*" });
  if (open) {
    await chrome.tabs.update(open.id, { active: true });
    await chrome.windows.update(open.windowId, { focused: true });
    try {
      await chrome.tabs.sendMessage(open.id, { type: "draft-ready" });
    } catch (e) {
      await chrome.tabs.reload(open.id); // opened before the extension was installed
    }
    return;
  }
  await chrome.tabs.create({ url, index: fromTab.index + 1, windowId: fromTab.windowId });
}

// Chrome only opens a side panel straight from your click, so nothing can come before this.
// The click also lets the form script into a site that isn't one of the known job portals.
function openPanel(tab) {
  if (!tab || !tab.id) return;
  chrome.sidePanel.open({ tabId: tab.id }).catch(() => {});
  chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ["fill.js", "submit.js", "jobs.js", "seen.js"] }).catch(() => {});
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "fill") openPanel(tab);
  else if (info.menuItemId === "board") showBoard(tab || { index: 0 });
  else capture(info, tab);
});
chrome.action.onClicked.addListener(openPanel);

// A short list for the side panel, sent by the board. Whatever arrives is checked, since the
// panel shows these words and puts these links into forms.
function cleanJobs(list) {
  const text = (v, max) => String(v == null ? "" : v).slice(0, max);
  const web = (v) => (/^https?:\/\//i.test(String(v || "")) ? text(v, 2000) : "");
  return (Array.isArray(list) ? list : []).slice(0, 1000).map((j) => {
    const tag = text(j && j.tag, 16);
    if (!/^[a-z0-9-]+$/i.test(tag)) return null;
    return {
      tag,
      company: text(j.company, 120),
      title: text(j.title, 160),
      url: web(j.url),
      stage: text(j.stage, 20),
      updatedAt: Number(j.updatedAt) || 0,
      links: { home: web(j.links && j.links.home), resume: web(j.links && j.links.resume) }
    };
  }).filter(Boolean);
}

// ---------- applications that save themselves ----------
// submit.js reports from the page: "sent" when you press Submit, "done" when the site says it went
// through. What was sent waits here in between, for this browser session only.
const SENT_FOR = 15 * 60e3;
const reading = new Map(); // tab -> the page being read, in case "done" comes first
const sentKey = (tabId) => "sent:" + tabId;
const fromSession = async (key) => (await chrome.storage.session.get(key))[key];

async function autoSaveOn() {
  const { settings } = await chrome.storage.local.get("settings");
  return !(settings && settings.autoSave === false);
}
async function readFor(sender) {
  const top = await extract(sender.tab.id, 0);
  const frame = sender.frameId ? await extract(sender.tab.id, sender.frameId) : null;
  return combine(top, frame);
}
async function sentFrom(tabId) {
  const sent = await fromSession(sentKey(tabId));
  return sent && Date.now() - sent.at < SENT_FOR ? sent : null;
}
const applying = {
  async "apply-started"(message, sender) {
    const url = sender.tab.url || "";
    const found = await readFor(sender);
    if (found) await Saving.keep({ ...found, url });
    return { ok: true };
  },
  async "apply-sent"(message, sender) {
    const tabId = sender.tab.id, url = sender.tab.url || "";
    const read = readFor(sender).catch(() => null);
    reading.set(tabId, read);
    const sent = { url, at: Date.now(), sure: message.sure === true, frameId: sender.frameId || 0, asked: false, here: null };
    await chrome.storage.session.set({ [sentKey(tabId)]: sent });
    const here = await read;
    const still = await fromSession(sentKey(tabId));
    if (still && still.at === sent.at) await chrome.storage.session.set({ [sentKey(tabId)]: { ...still, here } });
    if (reading.get(tabId) === read) reading.delete(tabId);
    return { ok: true };
  },
  async "apply-pending"(message, sender) {
    const sent = await sentFrom(sender.tab.id);
    return sent ? { pending: true, sure: sent.sure, asked: sent.asked, mine: sent.frameId === (sender.frameId || 0) } : { pending: false };
  },
  async "apply-asked"(message, sender) {
    const sent = await sentFrom(sender.tab.id);
    if (!sent || sent.asked) return { ok: false };
    await chrome.storage.session.set({ [sentKey(sender.tab.id)]: { ...sent, asked: true } });
    return { ok: true };
  },
  async "apply-no"(message, sender) {
    await chrome.storage.session.remove(sentKey(sender.tab.id));
    return { ok: true };
  },
  async "apply-done"(message, sender) {
    const tabId = sender.tab.id;
    const sent = await sentFrom(tabId);
    if (!sent) return { ok: false };
    await chrome.storage.session.remove(sentKey(tabId));
    const here = sent.here || await (reading.get(tabId) || null);
    const stored = await chrome.storage.local.get(["boardJobs", "links"]);
    const jobs = stored.boardJobs || [];
    const profile = await Profile.load();
    // The job you picked in the side panel, if you did
    const picked = ((await fromSession("chosenJobs")) || {})[tabId];
    const none = picked && picked.tag === "" && picked.key === Links.keyFor(sent.url);
    const job = none ? null : (picked && picked.key === Links.keyFor(sent.url) && jobs.find((j) => j.tag === picked.tag)) || Match.jobForPage(sent.url, jobs);
    const link = Links.forSave(Links.clean(stored.links), sent.url, profile, (tag) => none && jobs.some((j) => j.tag === tag));
    const draft = await Saving.draft({ url: sent.url, here, profile, tag: job ? job.tag : "", link });
    await saveFor(tabId, sender.frameId || 0, draft);
    return { ok: true };
  },
  async "apply-undo"(message, sender) {
    const key = "saved:" + sender.tab.id;
    const undo = await fromSession(key);
    if (!undo) return { ok: false };
    await chrome.storage.session.remove(key);
    await saveFor(sender.tab.id, sender.frameId || 0, { undo });
    return { ok: true };
  }
};
async function saveFor(tabId, frameId, draft) {
  const saveId = crypto.randomUUID();
  await chrome.storage.session.set({ autoSaving: { saveId, tabId, frameId } });
  await saveQuietly({ ...draft, saveId });
  setTimeout(async () => { // the board never answered
    const waiting = await fromSession("autoSaving");
    if (!waiting || waiting.saveId !== saveId) return;
    await chrome.storage.session.remove("autoSaving");
    note(tabId, frameId, { type: "callback-saved", outcome: "failed" });
  }, 20000);
}
// The whole page if it can be reached, or else the frame the form was in
async function note(tabId, frameId, message) {
  const heard = await chrome.tabs.sendMessage(tabId, message, { frameId: 0 }).catch(() => null);
  if (!heard && frameId) chrome.tabs.sendMessage(tabId, message, { frameId }).catch(() => {}); // seen.js may be there alone
}
chrome.tabs.onRemoved.addListener((tabId) => { chrome.storage.session.remove([sentKey(tabId), "saved:" + tabId]); });

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!message || !Object.hasOwn(applying, message.type) || !sender.tab) return false;
  autoSaveOn().then((on) => (on ? applying[message.type](message, sender) : { ok: false })).then(reply, () => reply({ ok: false }));
  return true;
});

// ---------- jobs you've seen ----------
// seen.js says which postings were on screen and which you opened. Kept as { key: { first, last, count,
// opens, lastOpened } }, in this browser only, and forgotten a while after you last saw each one.
const DAY = 24 * 60 * 60e3;
const LOOK_GAP = 60 * 60e3; // looks closer together than this are one look: a new filter a minute later is the same browse
const SEEN_MOST = 5000;
let seenWork = Promise.resolve(); // one change at a time, so two tabs can't overwrite each other
async function seenSettings() {
  const { settings } = await chrome.storage.local.get("settings");
  const s = settings || {};
  return { on: s.seenJobs !== false, fade: s.seenFade === true, days: Number(s.seenDays) || 30 };
}
const seenKeys = (list) => (Array.isArray(list) ? list : []).filter((k) => typeof k === "string" && k.startsWith("job:") && k.length <= 300).slice(0, 1000);
const STAGE_NAMES = { saved: "Saved", applied: "Applied", interviewing: "Interviewing", offer: "Offer", closed: "Closed" };
const seeing = {
  async "seen-settings"() {
    const { on, fade } = await seenSettings();
    return { on, fade };
  },
  async "seen-lookup"(message) {
    const stored = await chrome.storage.local.get(["seenJobs", "boardJobs"]);
    const cutoff = Date.now() - (await seenSettings()).days * DAY;
    const board = new Map((stored.boardJobs || []).map((j) => [Jobs.key(j.url), STAGE_NAMES[j.stage]]));
    const found = {};
    for (const key of seenKeys(message.keys)) {
      const rec = Object.hasOwn(stored.seenJobs || {}, key) ? stored.seenJobs[key] : null;
      const stage = board.get(key);
      if (stage || (rec && rec.last >= cutoff)) found[key] = { ...(rec && rec.last >= cutoff ? rec : {}), stage };
    }
    return { found };
  },
  "seen-record"(message) {
    const work = seenWork.then(async () => {
      const { on, days } = await seenSettings();
      if (!on) return { ok: false };
      const now = Date.now();
      const all = (await chrome.storage.local.get("seenJobs")).seenJobs || {};
      const opened = new Set(seenKeys(message.opened));
      for (const key of new Set([...seenKeys(message.keys), ...opened])) {
        const was = Object.hasOwn(all, key) && all[key].last >= now - days * DAY ? all[key] : { first: now, last: 0, count: 0, opens: 0, lastOpened: 0 };
        const next = { ...was, last: now };
        if (now - was.last > LOOK_GAP) next.count++;
        if (opened.has(key)) {
          if (now - was.lastOpened > LOOK_GAP) next.opens++;
          next.lastOpened = now;
        }
        all[key] = next;
      }
      const keep = Object.entries(all).filter(([, r]) => r.last >= now - days * DAY).sort((a, b) => b[1].last - a[1].last).slice(0, SEEN_MOST);
      await chrome.storage.local.set({ seenJobs: Object.fromEntries(keep) });
      return { ok: true };
    });
    seenWork = work.catch(() => {});
    return work;
  }
};
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!message || !Object.hasOwn(seeing, message.type) || !sender.tab) return false;
  Promise.resolve(seeing[message.type](message)).then(reply, () => reply(null));
  return true;
});
// Pages already open catch up when a setting or your board changes, or the history is cleared
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== "local") return;
  const s = changes.settings;
  const mine = (v) => JSON.stringify([v && v.seenJobs, v && v.seenFade, v && v.seenDays]);
  const cleared = changes.seenJobs && !changes.seenJobs.newValue;
  if (!changes.boardJobs && !cleared && !(s && mine(s.oldValue) !== mine(s.newValue))) return;
  for (const tab of await chrome.tabs.query({})) chrome.tabs.sendMessage(tab.id, { type: "seen-refresh" }).catch(() => {});
});

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!message) return false;
  if (message.type === "board-jobs") {
    boardUrl().then((url) => {
      if (sender.url && sender.url.startsWith(url)) chrome.storage.local.set({ boardJobs: cleanJobs(message.jobs) });
    });
    return false;
  }
  // The board says what it saved, for the side panel
  if (message.type === "board-saved") {
    boardUrl().then(async (url) => {
      if (!sender.url || !sender.url.startsWith(url) || !message.saved) return;
      const s = message.saved;
      const text = (v, max) => String(v == null ? "" : v).slice(0, max);
      const waiting = await fromSession("autoSaving");
      const auto = waiting && waiting.saveId === s.saveId ? waiting : null;
      if (auto) {
        await chrome.storage.session.remove("autoSaving");
        if (s.outcome === "added" || s.outcome === "moved") await chrome.storage.session.set({ ["saved:" + auto.tabId]: { tag: text(s.tag, 16), outcome: s.outcome } });
        note(auto.tabId, auto.frameId, { type: "callback-saved", outcome: text(s.outcome, 10), company: text(s.company, 120), title: text(s.title, 160), stage: text(s.stage, 20) });
      }
      chrome.storage.session.set({ lastSaved: { autoTab: auto ? auto.tabId : null, outcome: text(s.outcome, 10), company: text(s.company, 120), title: text(s.title, 160), stage: text(s.stage, 20), tag: text(s.tag, 16), at: Date.now() } });
    });
    return false;
  }
  if (message.type === "save-applied" || message.type === "show-board") {
    const fromPanel = !!sender.url && sender.url.startsWith(chrome.runtime.getURL(""));
    if (!fromPanel && message.type !== "show-board") return false; // the note on a page may open the board, and no more
    if (message.type === "save-applied") saveQuietly(message.draft || {}).then(() => reply({ ok: true }), () => reply({ ok: false }));
    else chrome.tabs.query({ active: true, lastFocusedWindow: true }).then(([tab]) => showBoard(tab || { index: 0 })).then(() => reply({ ok: true }), () => reply({ ok: false }));
    return true;
  }
  // "Add this job" in the side panel
  if (message.type === "capture-tab") {
    if (!sender.url || !sender.url.startsWith(chrome.runtime.getURL(""))) return false;
    chrome.tabs.get(message.tabId).then((tab) => capture(null, tab)).then(() => reply({ ok: true }), () => reply({ ok: false }));
    return true;
  }
  if (message.type !== "take-draft") return false;
  // Only the board may collect a draft, and each draft is handed over once
  (async () => {
    const url = await boardUrl();
    if (!sender.url || !sender.url.startsWith(url)) return reply({ draft: null });
    const { draft } = await chrome.storage.session.get("draft");
    await chrome.storage.session.remove("draft");
    reply({ draft: draft || null });
  })();
  return true;
});
