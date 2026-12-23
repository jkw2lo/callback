// Forms with more than one step, and forms that only believe an answer once you leave the field.
//
//   node tests/steps.mjs           (or: node tests/run.mjs steps)
//
// This has its own browser. Playwright normally tells every page it has the keyboard focus, but while
// you're clicking in the side panel the form doesn't, and Chrome then sends it no focus or blur events.
// So here the form opens in a window that's visible but behind, and nothing about focus is made up.
import { spawn } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const pw = process.env.PLAYWRIGHT || resolve(ROOT, "../photobook-studio/node_modules/playwright/index.mjs");
const { chromium } = await import(pathToFileURL(pw).href);
const SITE = "https://jobs.lever.co/steps/";
const page = (body) => "<!doctype html><html><head><meta charset='utf-8'><title>Apply</title><style>.off{display:none}</style></head><body>" + body + "</body></html>";

// ---------- forms with steps ----------
const field = (label, id) => `<div><label for="${id}">${label}</label><input id="${id}" name="${id}"></div>`;
const ONE = field("First Name", "first") + field("Email", "email");
const TWO = field("Phone", "phone") + field("LinkedIn", "linkedin");
const NEXT = '<button type="button" id="next">Next</button>';
const onNext = (js) => `<script>document.getElementById("next").addEventListener("click", () => { ${js} });</script>`;
const STEPS = {
  swapped: ONE_STEP(`box.innerHTML = ${JSON.stringify(TWO)};`),
  "swapped after a spinner": ONE_STEP(`box.innerHTML = "<p>Loading</p>"; setTimeout(() => { box.innerHTML = ${JSON.stringify(TWO)}; }, 900);`),
  "swapped, with a field that stays": page(field("Search jobs", "q") + `<div id="box">${ONE}</div>` + NEXT + onNext(`const box = document.getElementById("box"); box.innerHTML = ${JSON.stringify(TWO)};`)),
  "shown and hidden": page(`<div id="a">${ONE}</div><div id="b" class="off">${TWO}</div>` + NEXT + onNext('a.className = "off"; b.className = "";')),
  "same boxes, new questions": page('<div><label><span>First Name</span><input id="i1"></label></div><div><label><span>Email</span><input id="i2"></label></div>' + NEXT +
    onNext('const s = document.querySelectorAll("label span"); s[0].textContent = "Phone"; s[1].textContent = "LinkedIn"; i1.value = i2.value = "";')),
  "inside a web component": page('<x-form></x-form>' + NEXT + `<script>const root = document.querySelector("x-form").attachShadow({ mode: "open" }); root.innerHTML = ${JSON.stringify(ONE)};</script>` +
    onNext(`root.innerHTML = ${JSON.stringify(TWO)};`)),
  "on a new page": ONE_STEP(`location.href = "${SITE}second-page";`),
  "on a page that never stops moving": page(`<p id="tick"></p><div id="box">${ONE}</div>` + NEXT +
    '<script>setInterval(() => { tick.innerHTML = "<b>" + Date.now() + "</b>"; }, 100);</script>' + onNext(`document.getElementById("box").innerHTML = ${JSON.stringify(TWO)};`))
};
function ONE_STEP(js) { return page(`<div id="box">${ONE}</div>` + NEXT + onNext('const box = document.getElementById("box"); ' + js)); }

const UPLOAD_FIRST = page(`<div id="a"><label for="cv">Resume</label><input type="file" id="cv"></div><div id="b" class="off">${ONE}</div>` + NEXT + onNext('a.className = "off"; b.className = "";'));

// ---------- a form that checks each field as you leave it ----------
// What it will send is only what it has when a field is left, after being entered: an answer that
// is just sitting in the box is "blank" to it.
const LEAVE = page(`<form id="f">
<div data-f="first"><label for="first">First Name</label><input id="first"></div>
<div data-f="why"><label for="why">Why do you want to work here?</label><textarea id="why"></textarea></div>
<div data-f="country"><label for="country">Country</label><select id="country"><option value="">Select...</option><option>Canada</option><option>United States</option></select></div>
<fieldset data-f="auth"><legend>Are you legally authorized to work in the United States?</legend><label><input type="radio" name="auth" value="Yes">Yes</label><label><input type="radio" name="auth" value="No">No</label></fieldset>
<div data-f="vet"><label for="vet">Veteran Status</label><span class="single-value"></span><input id="vet" role="combobox" aria-expanded="false" autocomplete="off"></div>
<div data-f="degree"><label for="degree">Preferred name</label><button id="degree" type="button" aria-haspopup="listbox">Select One</button></div>
<div data-f="sponsor"><label>Will you require visa sponsorship?</label><div><button type="button">Yes</button><button type="button">No</button></div></div>
<div data-f="cover"><p class="label">LinkedIn</p><div id="cover" contenteditable="true" style="min-height:20px;width:200px"></div></div>
<button type="submit" id="go">Continue</button></form>
<script>
window.model = {}; window.log = []; window.errors = null;
const list = (el, choices, take) => {
  const ul = document.createElement("ul"); ul.setAttribute("role", "listbox"); ul.id = el.id + "-list";
  el.setAttribute("aria-controls", ul.id); el.setAttribute("aria-expanded", "true");
  choices.forEach((c) => { const o = document.createElement("li"); o.setAttribute("role", "option"); o.textContent = c;
    o.addEventListener("mousedown", (e) => e.preventDefault());
    o.addEventListener("click", () => { take(c); ul.remove(); el.setAttribute("aria-expanded", "false"); }); ul.append(o); });
  document.getElementById(ul.id)?.remove(); el.after(ul);
};
vet.addEventListener("keyup", (e) => { if (e.key === "Escape") { document.getElementById("vet-list")?.remove(); vet.setAttribute("aria-expanded", "false"); return; }
  list(vet, ["I am a protected veteran", "I am not a protected veteran"].filter((c) => c.toLowerCase().includes(vet.value.toLowerCase())), (c) => { vet.value = ""; document.querySelector(".single-value").textContent = c; }); });
degree.addEventListener("click", () => list(degree, ["Testa", "Other"], (c) => { degree.textContent = c; }));
document.querySelectorAll('[data-f="sponsor"] button').forEach((b) => b.addEventListener("click", () => { b.parentElement.querySelectorAll("button").forEach((x) => x.removeAttribute("aria-pressed")); b.setAttribute("aria-pressed", "true"); }));
const read = (box) => { const k = box.dataset.f, el = box.querySelector("input,textarea,select,button,[contenteditable]");
  return k === "auth" ? (box.querySelector(":checked") || {}).value || "" : k === "vet" ? box.querySelector(".single-value").textContent : k === "degree" ? (/Select/.test(el.textContent) ? "" : el.textContent)
    : k === "sponsor" ? (box.querySelector("[aria-pressed=true]") || {}).textContent || "" : k === "cover" ? el.textContent : el.value; };
const entered = {};
document.querySelectorAll("[data-f]").forEach((box) => {
  const k = box.dataset.f;
  ["focusin", "input", "change", "focusout"].forEach((t) => box.addEventListener(t, () => log.push(k + ":" + t)));
  box.addEventListener("focus", () => { entered[k] = true; }, true);
  box.addEventListener("blur", () => { if (entered[k]) model[k] = read(box); }, true);
});
f.addEventListener("submit", (e) => { e.preventDefault(); errors = [...document.querySelectorAll("[data-f]")].map((b) => b.dataset.f).filter((k) => !model[k]).map((k) => k + " can't be blank"); });
</script>`);

const PROFILE = {
  basics: { firstName: "Testa", preferredName: "Testa", email: "testa@example.com", phone: "555 0100", linkedin: "https://linkedin.example/testa", country: "United States" },
  answers: { workAuth: "yes", sponsorship: "no", veteran: "no" }, jobs: [], education: [], texts: {}, learned: {},
  saved: [{ q: "Why do you want to work here?", a: "Because it's good work." }]
};

// ---------- the browser ----------
export async function launch(extension, extra) {
  const ext = mkdtempSync(join(tmpdir(), "callback-ext-"));
  cpSync(extension, ext, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(ext, "manifest.json"), "utf8"));
  manifest.host_permissions.push("<all_urls>");
  writeFileSync(join(ext, "manifest.json"), JSON.stringify(manifest));
  const profile = mkdtempSync(join(tmpdir(), "callback-profile-"));
  const chrome = spawn(chromium.executablePath(), ["--headless=new", "--remote-debugging-port=0", "--no-first-run", "--disable-backgrounding-occluded-windows", "--disable-features=MacWebContentsOcclusion,CalculateNativeWinOcclusion", "--user-data-dir=" + profile,
    "--disable-extensions-except=" + ext, "--load-extension=" + ext, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  process.on("exit", () => chrome.kill()); // even if the test stops early
  const address = await new Promise((ok, no) => {
    let said = "";
    chrome.stderr.on("data", (d) => { said += d; const m = /ws:\/\/\S+/.exec(said); if (m) ok(m[0]); });
    chrome.on("close", () => no(new Error("Chromium didn't start: " + said.slice(-500))));
  });
  const browser = await chromium.connectOverCDP(address, { noDefaults: true });
  const context = browser.contexts()[0];
  for (const [url, body] of Object.entries(extra || {})) await context.route(url, (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body }));
  // Chrome's own extensions have workers too, and ours may not be ready the moment it appears
  let sw = null;
  for (let i = 0; i < 100 && !sw; i++) {
    for (const w of context.serviceWorkers()) if (w.url().endsWith("/background.js") && await w.evaluate(() => !!(globalThis.chrome && chrome.storage && chrome.tabs)).catch(() => false)) sw = w;
    if (!sw) await new Promise((ok) => setTimeout(ok, 100));
  }
  if (!sw) throw new Error("The extension didn't start");
  await sw.evaluate((p) => chrome.storage.local.set({ profile: p }), PROFILE);
  const root = await browser.newBrowserCDPSession();

  async function windowFor(options) {
    const opened = context.waitForEvent("page");
    await root.send("Target.createTarget", { url: "about:blank", newWindow: true, ...options });
    return opened;
  }
  // Side by side, as Chrome stops drawing a window that's covered. The form is on screen without the focus until something clicks it or brings it to the front
  async function open(url) {
    const form = await windowFor({ background: true, left: 0, top: 0, width: 700, height: 800 });
    await form.goto(url);
    const tab = await sw.evaluate(async (u) => (await chrome.tabs.query({})).find((t) => t.url === u)?.id, url);
    const panel = await windowFor({ left: 720, top: 0, width: 420, height: 800 });
    await panel.goto(`chrome-extension://${new URL(sw.url()).host}/panel.html?tab=${tab}`);
    await panel.waitForFunction(() => window.Panel && Panel.state.access !== "checking");
    return { form, panel, close: async () => { await panel.close(); await form.close(); } };
  }
  async function close() {
    await browser.close().catch(() => {});
    chrome.kill();
    await new Promise((ok) => { if (chrome.exitCode !== null || chrome.signalCode) ok(); else chrome.on("close", ok); });
    [ext, profile].forEach((d) => rmSync(d, { recursive: true, force: true, maxRetries: 5 }));
  }
  return { open, close };
}
// Whichever Fill the form button is showing, or "" if there isn't one within the time
export const fillButton = (panel, timeout = 2500) =>
  panel.waitForSelector("#fillAll:visible,#fillAllSmall:visible", { timeout }).then((b) => b, () => null);
export async function fillAll(panel) {
  await (await fillButton(panel)).click();
  await panel.waitForFunction(() => Panel.state.review && !Panel.state.pass, null, { timeout: 20000 });
}

export async function runSteps({ check, eq, section, extension }) {
  const address = (name) => SITE + name.replace(/\W+/g, "-");
  const pages = { [address("leaving")]: LEAVE, [address("upload first")]: UPLOAD_FIRST, [SITE + "second-page"]: page(TWO) };
  for (const [name, body] of Object.entries(STEPS)) pages[address(name)] = body;
  const value = (form, id) => form.evaluate((id) => { const x = document.querySelector("x-form"); return ((x && x.shadowRoot) || document).getElementById(id)?.value; }, id);
  const appears = (promise) => promise.then(() => true, () => false);

  const stepped = (name) => async (b, t) => {
    t.section("Steps: " + name);
    const x = await b.open(address(name));
    await fillAll(x.panel);
    const reuse = name.startsWith("same boxes");
    t.eq("fills the first step", await value(x.form, reuse ? "i2" : "email"), "testa@example.com");
    await x.form.click("#next");
    t.check("Fill is there on the next step, before you click a field", !!(await fillButton(x.panel)));
    // A new step starts over, instead of still listing what it filled on the last one
    if (!name.includes("stays")) t.check("...and the last step's list is gone", await appears(x.panel.waitForFunction(() => !Panel.state.review, null, { timeout: 1500 })));
    await x.form.click(reuse ? "#i1" : "#phone");
    await appears(x.panel.waitForFunction(() => Panel.state.field && Panel.state.field.label === "Phone", null, { timeout: 3000 }));
    const still = !!(await fillButton(x.panel));
    t.check("...and still there once you do", still);
    if (still) {
      await fillAll(x.panel);
      t.eq("...and it fills that step", await value(x.form, reuse ? "i2" : "linkedin"), "https://linkedin.example/testa");
    }
    await x.close();
  };
  const upload = async (b, t) => {
    t.section("Steps: a first step with nothing to fill");
    const x = await b.open(address("upload first"));
    await x.panel.waitForSelector("#noFormCard");
    await x.form.click("#next");
    t.check("Fill appears when the questions do", !!(await fillButton(x.panel)));
    await x.close();
  };
  const oneByOne = async (b, t) => {
    t.section("Steps: one field at a time");
    const x = await b.open(address("swapped"));
    await x.panel.click("#startBtn");
    for (const q of ["First Name", "Email"]) {
      await x.panel.waitForFunction((q) => Panel.state.field && Panel.state.field.label === q, q);
      await x.panel.click(".pick.top .pick-main");
    }
    await x.panel.waitForSelector("#endCard");
    await x.form.click("#next");
    t.check("after the last field, the next step starts fresh", await appears(x.panel.waitForSelector("#startCard", { timeout: 2500 })));
    await x.close();
  };

  const submit = (form) => form.evaluate(() => { f.requestSubmit(); return errors.join(", "); });
  const leaving = (front) => async (b, t) => {
    t.section("Fields that are checked when you leave them, with the " + front + " in front");
    const x = await b.open(address("leaving"));
    if (front === "form") await x.form.bringToFront();
    t.eq("(whether the form has the focus)", await x.form.evaluate(() => document.hasFocus()), front === "form");
    await fillAll(x.panel);
    t.eq("nothing is left for you", (await x.panel.locator("#leftList .rev").allTextContents()).join(" / "), "");
    t.eq("the form accepts every answer, with no clicking", await submit(x.form), "");
    const log = await x.form.evaluate(() => window.log);
    for (const k of ["first", "why", "country"]) t.eq(k + " is entered, typed, changed and left, once each and in order", log.filter((l) => l.startsWith(k + ":")).map((l) => l.split(":")[1]).join(" "), "focusin input change focusout");
    await x.panel.locator("#filledList .rev", { hasText: "First Name" }).locator(".rev-undo").click();
    await x.panel.waitForFunction(() => document.getElementById("leftList")?.textContent.includes("You cleared it"));
    t.eq("Undo is noticed too", await submit(x.form), "first can't be blank");
    await x.close();
  };
  const single = async (b, t) => {
    t.section("Fields that are checked when you leave them, one at a time");
    const x = await b.open(address("leaving"));
    await x.panel.click("#startBtn");
    const seen = [];
    while (await appears(x.panel.waitForFunction((n) => Panel.state.atEnd || (Panel.state.field && Panel.state.field.label !== n), seen[seen.length - 1] || "", { timeout: 4000 }))) {
      if (seen.length > 10 || await x.panel.evaluate(() => Panel.state.atEnd)) break;
      seen.push(await x.panel.evaluate(() => Panel.state.field.label));
      const pick = x.panel.locator(".pick.top .pick-main");
      if (!(await appears(pick.click({ timeout: 2000 })))) break;
    }
    t.eq("it goes through every field", seen.length, 8);
    t.eq("each picked answer is accepted", await submit(x.form), "");
    await x.close();
  };

  // Each group has a browser to itself, and reports when its turn comes
  const names = Object.keys(STEPS), half = Math.ceil(names.length / 2);
  const groups = [names.slice(0, half).map(stepped), [...names.slice(half).map(stepped), upload, oneByOne], [leaving("panel"), leaving("form"), single]];
  const results = await Promise.all(groups.map(async (group) => {
    const said = [];
    const t = { section: (s) => said.push(() => section(s)), check: (...a) => said.push(() => check(...a)), eq: (...a) => said.push(() => eq(...a)) };
    const b = await launch(extension, pages);
    try {
      for (const run of group) await run(b, t).catch((e) => t.check("it got to the end", false, String(e).slice(0, 400)));
    } finally { await b.close(); }
    return said;
  }));
  results.forEach((said) => said.forEach((say) => say()));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let passed = 0, failed = 0;
  const check = (name, ok, got) => { if (ok) passed++; else failed++; console.log((ok ? "  ok   " : "  FAIL ") + name + (ok || got === undefined ? "" : "\n       got: " + JSON.stringify(got))); };
  try {
    await runSteps({ check, eq: (n, got, want) => check(n, got === want, got), section: (s) => console.log("\n" + s), extension: process.env.EXTENSION || join(ROOT, "extension") });
  } catch (e) { failed++; console.log("  FAIL it stopped: " + e.stack); }
  console.log("\n" + passed + " passed, " + failed + " failed");
  process.exit(failed ? 1 : 0);
}
