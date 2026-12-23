// Films the extension for the portfolio: the real extension on a made-up posting and application
// form, with a made-up person's info. Writes stills to overview/ and a captioned clip next to them.
//
//   node tools/film.mjs [folder for clip.mp4 and clip.jpg]
//   node tools/film.mjs seen       only the picture of a job list, overview/seen.jpg
//
// Chrome can't film its own side panel, so the page and the panel are photographed separately and
// set side by side, the way they sit in the browser. Needs ffmpeg, and Playwright as the tests do.
import { spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "overview"), ONLY_SEEN = process.argv[2] === "seen", CLIPS = resolve((!ONLY_SEEN && process.argv[2]) || OUT);
mkdirSync(OUT, { recursive: true });
mkdirSync(CLIPS, { recursive: true });
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT || resolve(ROOT, "../photobook-studio/node_modules/playwright/index.mjs")).href);

const W = 1600, H = 1000, BAR = 44, PANEL = 420, VIEW = H - BAR;

// ---------- the made-up posting, form and person ----------
const STYLE = "<style>body{margin:0;background:#fff;color:#20242b;font:16px/1.55 -apple-system,'Segoe UI',sans-serif}header{padding:20px 56px;border-bottom:1px solid #e6e8ec;font-weight:700;font-size:19px;color:#17627a}main{max-width:820px;padding:30px 56px 60px}h1,h2{font-size:32px;line-height:1.2;margin:0 0 6px}.posting-headline .location{color:#646b76}h3{margin:24px 0 6px;font-size:18px}ul{margin:0;padding-left:22px}li{margin:7px 0}form{display:grid;grid-template-columns:1fr 1fr;gap:18px 22px;margin-top:22px}form>div{display:grid;gap:5px;align-content:start}.wide{grid-column:1/-1}label{font-weight:600;font-size:14.5px}input,select,textarea{box-sizing:border-box;width:100%;font:inherit;padding:9px 11px;border:1px solid #c5cad3;border-radius:7px;background:#fff}textarea{height:84px}.send{justify-self:start;padding:11px 22px;border:0;border-radius:8px;background:#17627a;color:#fff;font:inherit;font-weight:600}</style>";
const page = (title, body) => "<!doctype html><html lang='en'><head><meta charset='utf-8'><title>" + title + "</title>" + STYLE + "</head><body><header>Fernhill Health</header><main>" + body + "</main></body></html>";
const POST = "https://jobs.lever.co/fernhill/ops-1";
const field = (id, label, type) => `<div><label for="${id}">${label}</label><input id="${id}" name="${id}" type="${type || "text"}"></div>`;
const yesNo = (id, label) => `<div><label for="${id}">${label}</label><select id="${id}"><option value="">Select...</option><option>Yes</option><option>No</option></select></div>`;
const SENT = '<script>document.querySelector("form").addEventListener("submit",(e)=>{e.preventDefault();setTimeout(()=>{document.querySelector("main").innerHTML="<h2>Thanks for applying, Maya</h2><p>We read every application, and we will be in touch within two weeks.</p>";scrollTo(0,0);},300);});</scr' + 'ipt>';
const PAGES = {
  [POST]: page("Fernhill Health - Operations Program Manager",
    '<div class="posting-headline"><h2>Operations Program Manager</h2><div class="posting-categories"><div class="location">Remote (US)</div></div></div><div class="posting-page"><div class="content">' +
    "<p>Fernhill Health runs community clinics in nine states. You'll lead the programs that make them easier to run. The pay range is $105,000 - $125,000 per year.</p>" +
    "<h3>What you'll do</h3><ul><li>Lead the rollout of new scheduling software across 40 clinics</li><li>Design and run training for clinic managers and front desk staff</li><li>Lead process improvement with the people who do the work</li><li>Report progress and results to senior leaders</li></ul>" +
    "<h3>What we're looking for</h3><ul><li>5+ years of experience in program or project management</li><li>Experience building reports in Looker</li><li>Experience in budgeting and vendor contracts</li><li>Master's degree in business or a related field</li></ul></div></div>"),
  [POST + "/apply"]: page("Fernhill Health - Operations Program Manager",
    '<h2>Apply: Operations Program Manager</h2><form>' + field("first_name", "First name") + field("last_name", "Last name") + field("email", "Email", "email") + field("phone", "Phone", "tel") +
    field("city", "City") + field("org", "Current company") + field("linkedin", "LinkedIn") + field("salary", "Desired salary") +
    yesNo("auth", "Are you legally authorized to work in the United States?") + yesNo("visa", "Will you need visa sponsorship, now or in the future?") +
    '<div class="wide"><label for="why">Why do you want to work at Fernhill?</label><textarea id="why"></textarea></div><button class="send wide" type="submit">Submit application</button></form>' + SENT)
};
// a list of made-up openings, some of them come across before
const LIST = "https://job-boards.greenhouse.io/fernhill", HOUR = 36e5;
const OPENINGS = [ // [role, place, what's remembered: looks, opens; or its stage on the board]
  ["Operations Program Manager", "Remote (US)", { stage: "applied" }], ["Clinic Operations Lead", "Portland, OR", { count: 3 }],
  ["Program Manager, Patient Intake", "Remote (US)", {}], ["Training and Enablement Manager", "Denver, CO", { count: 1, opens: 1 }],
  ["Implementation Manager, Scheduling", "Remote (US)", { count: 1 }]
].map((o, i) => ({ title: o[0], place: o[1], was: o[2], url: LIST + "/jobs/41000" + (10 + i) }));
PAGES[LIST] = "<!doctype html><html lang='en'><head><meta charset='utf-8'><title>Jobs at Fernhill Health</title>" + STYLE +
  "<style>body{zoom:1.6}main{max-width:none}h2{margin-bottom:14px}a{display:block;padding:15px 4px;border-top:1px solid #e6e8ec;color:inherit;text-decoration:none}b{display:block;font-size:19px}small{font-size:15px;color:#646b76}</style></head><body><header>Fernhill Health</header><main><h2>Operations: 5 open roles</h2>" +
  OPENINGS.map((o) => `<a href="${o.url}"><b>${o.title}</b><small>${o.place}</small></a>`).join("") + "</main></body></html>";
const PERSON = {
  basics: { firstName: "Maya", lastName: "Okafor", email: "maya@example.com", phone: "(503) 555-0142", city: "Portland", region: "OR", country: "United States", location: "Portland, OR", linkedin: "https://linkedin.com/in/example" },
  jobs: [
    { title: "Program Manager", company: "Larkspur Dental Group", location: "Portland, OR", start: "2021-03", end: "", description: "• Led the rollout of a new booking system to 26 offices, with training for 300 staff\n• Led process improvement for new patient intake, cutting five forms to two\n• Reported program results to the executive team every month" },
    { title: "Operations Coordinator", company: "Bluebird Couriers", location: "Portland, OR", start: "2017-06", end: "2021-02", description: "• Built Tableau dashboards on late deliveries for depot managers\n• Managed projects to open four new depots" }
  ],
  education: [{ school: "Cascadia State University", degree: "Bachelor of Arts", field: "Business", end: "2017" }],
  answers: { workAuth: "yes", sponsorship: "no" }, texts: { salary: "$118,000", skills: "Tableau, Excel, Asana, change management, training" },
  saved: [], learned: {}, prefs: { payMin: "100000", payMax: "125000", currency: "USD", styles: { remote: true, hybrid: true, onsite: false }, places: "Portland", sizes: {}, industries: ["Healthcare"] }
};

// ---------- the board, served from here ----------
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const server = createServer((req, res) => {
  let path = new URL(req.url, "http://x").pathname.replace(/^\/callback/, "");
  if (path.endsWith("/")) path += "index.html";
  try { const body = readFileSync(join(ROOT, path)); res.writeHead(200, { "Content-Type": TYPES[extname(path)] || "application/octet-stream" }); res.end(body); }
  catch (e) { res.writeHead(404); res.end(); }
});
await new Promise((ok, no) => { server.once("error", no); server.listen(8765, "127.0.0.1", ok); });
const BOARD = "http://127.0.0.1:8765/callback/";

const ext = mkdtempSync(join(tmpdir(), "film-ext-"));
cpSync(join(ROOT, "extension"), ext, { recursive: true });
const manifest = JSON.parse(readFileSync(join(ext, "manifest.json"), "utf8"));
manifest.host_permissions.push("<all_urls>");
writeFileSync(join(ext, "manifest.json"), JSON.stringify(manifest));
const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "film-")), {
  channel: "chromium", headless: true, viewport: { width: W - PANEL, height: VIEW }, deviceScaleFactor: 1.5, colorScheme: "light",
  args: ["--disable-extensions-except=" + ext, "--load-extension=" + ext]
});
context.setDefaultTimeout(10000);
try {
  for (const [url, body] of Object.entries(PAGES)) await context.route(url, (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body }));
  const sw = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  await sw.evaluate(({ boardUrl, profile }) => chrome.storage.local.set({ boardUrl, profile }), { boardUrl: BOARD, profile: PERSON });

  // the job list, on its own
  await sw.evaluate(async ({ openings, HOUR }) => {
    const now = Date.now(), seenJobs = {}, boardJobs = [];
    openings.forEach((o, i) => {
      if (o.was.count) seenJobs[Jobs.key(o.url)] = { first: now - 72 * HOUR, last: now - 26 * HOUR, count: o.was.count, opens: o.was.opens || 0, lastOpened: o.was.opens ? now - 26 * HOUR : 0 };
      if (o.was.stage) boardJobs.push({ tag: "film" + i, company: "Fernhill Health", title: o.title, url: o.url, stage: o.was.stage, links: {} });
    });
    await chrome.storage.local.set({ seenJobs, boardJobs });
  }, { openings: OPENINGS, HOUR });
  const list = await context.newPage();
  await list.setViewportSize({ width: W, height: VIEW });
  await list.goto(LIST);
  await list.waitForFunction((n) => document.querySelectorAll("callback-seen").length === n, OPENINGS.filter((o) => Object.keys(o.was).length).length);
  const listed = (await list.screenshot()).toString("base64");
  await list.close();
  const framed = await context.newPage(); // a fresh one: resizing the last one tiles the picture
  await framed.setViewportSize({ width: W, height: H });
  await framed.setContent(`<style>body{margin:0}.bar{position:relative;height:${BAR - 1}px;background:#ebe7dc;border-bottom:1px solid #d5cfc0}.bar i{position:absolute;top:16px;width:12px;height:12px;border-radius:50%;background:#cfc8b7}img{display:block;width:${W}px}</style><div class="bar"><i style="left:16px"></i><i style="left:36px"></i><i style="left:56px"></i></div><img src="data:image/png;base64,${listed}">`);
  await framed.screenshot({ path: join(OUT, "seen.jpg"), type: "jpeg", quality: 84 });
  await framed.close();
  await sw.evaluate(() => chrome.storage.local.remove(["seenJobs", "boardJobs"]));
  if (ONLY_SEEN) { console.log("wrote overview/seen.jpg"); await context.close(); server.close(); process.exit(0); }

  // the demo board first, so the job has somewhere to land
  const board = await context.newPage();
  await board.setViewportSize({ width: 1440, height: 900 });
  await board.goto(BOARD);
  await board.evaluate(async (url) => { await Store.init(); Store.merge(Demo.sample().map((j) => (j.id === "demo01" ? { ...j, url, fit: null } : j))); }, POST);
  await board.waitForSelector(".card");

  const post = await context.newPage();
  await post.goto(POST);
  const tab = await sw.evaluate(async (u) => (await chrome.tabs.query({})).find((t) => t.url === u).id, POST);
  const panel = await context.newPage();
  await panel.setViewportSize({ width: PANEL, height: VIEW });
  await panel.goto(`chrome-extension://${new URL(sw.url()).host}/panel.html?tab=${tab}`);
  await panel.waitForSelector("#reportCard");
  await post.waitForFunction(() => document.querySelector("[data-callback-fit]"));

  const shot = async (p, opts) => "data:image/png;base64," + (await p.screenshot(opts)).toString("base64");
  const spot = async (sel) => { const b = await panel.locator(sel).boundingBox(); return [W - PANEL + b.x + b.width / 2, BAR + b.y + b.height / 2]; };
  const S = { view: VIEW };
  S.post = await shot(post);
  S.fit = await shot(panel);
  await panel.evaluate(() => { document.querySelectorAll("#fitLines, #partialLines, #gapLines").forEach((d) => { d.open = true; }); });
  S.tall = await shot(panel, { fullPage: true });
  S.tallHeight = await panel.evaluate(() => document.documentElement.scrollHeight);
  S.linesAt = await panel.evaluate(() => document.getElementById("linesCard").getBoundingClientRect().top + scrollY - 56);

  await post.goto(POST + "/apply");
  await panel.waitForFunction(() => Panel.formFields() > 0);
  await panel.locator("#tabFill").click(); // it stays on Fit until you switch
  await panel.waitForSelector("#fillAll");
  S.form = await shot(post);
  S.fill = await shot(panel);
  S.fillAt = await spot("#fillAll");
  await panel.locator("#fillAll").click();
  await panel.waitForSelector("#doneReview", { timeout: 20000 });
  await panel.mouse.move(2, VIEW - 2); // so nothing looks hovered
  await panel.waitForTimeout(400);
  S.filled = await shot(post);
  S.review = await shot(panel);
  // the one question left is yours, and so is Submit; then the job saves itself
  await post.bringToFront();
  await post.fill("#why", "I led this same kind of rollout across 26 dental offices, and I'd like to do it for clinics.");
  await post.evaluate(() => document.activeElement.blur());
  await panel.locator("#backToReview").click(); // the panel followed you to that question
  await panel.locator("#rememberNote button", { hasText: "Not now" }).click();
  await panel.mouse.move(2, VIEW - 2);
  await panel.locator("#reviewCard").evaluate(() => scrollTo(0, document.body.scrollHeight));
  await panel.waitForTimeout(700);
  S.review2 = await shot(panel);
  const onPage = async (loc) => { const b = await loc.boundingBox(); return [b.x + b.width / 2, BAR + b.y + b.height / 2]; };
  const send = post.locator(".send");
  await send.scrollIntoViewIfNeeded();
  S.typed = await shot(post);
  S.sendAt = await onPage(send);
  await send.click();
  const openBoard = post.locator("#callback-note button", { hasText: "Open board" });
  await openBoard.waitFor({ timeout: 20000 });
  await panel.waitForSelector("#onBoardCard");
  await panel.evaluate(() => scrollTo(0, 0));
  S.noted = await shot(post);
  S.openAt = await onPage(openBoard);
  S.saved = await shot(panel);
  await post.evaluate(() => { document.getElementById("callback-note").style.display = "none"; });
  S.thanks = await shot(post);

  await board.bringToFront();
  await board.mouse.move(700, 5);
  await board.locator("[data-stage=applied] .card", { hasText: "Fernhill" }).waitFor();
  await board.waitForTimeout(500);
  await board.screenshot({ path: join(OUT, "desktop.png") });
  await board.setViewportSize({ width: W, height: VIEW });
  await board.mouse.move(700, 5);
  await board.waitForTimeout(200);
  S.board = await shot(board);
  const c = await board.locator("[data-stage=applied] .card", { hasText: "Fernhill" }).boundingBox();
  S.cardAt = [c.x + c.width / 2, BAR + c.y + c.height / 2];

  // ---------- the film: one page that draws any moment of it ----------
  const film = await context.newPage();
  await film.setViewportSize({ width: W, height: H });
  await film.setContent(`<style>body{margin:0;background:#e9e5da;overflow:hidden}#w{position:relative;width:${W}px;height:${H}px;overflow:hidden}.bar{position:absolute;inset:0 0 auto;height:${BAR - 1}px;background:#ebe7dc;border-bottom:1px solid #d5cfc0;z-index:3}.bar i{position:absolute;top:16px;width:12px;height:12px;border-radius:50%;background:#cfc8b7}
    .p,.s{position:absolute;top:${BAR}px;overflow:hidden;height:${VIEW}px}.p{left:0;width:${W - PANEL}px}.s{right:0;width:${PANEL}px;border-left:1px solid #d5cfc0;box-sizing:border-box}.full{width:${W}px;left:0}img{position:absolute;left:0;top:0;display:block}.p img{width:${W - PANEL}px}.s img{width:${PANEL}px}.full img{width:${W}px}
    #cur{position:absolute;width:26px;height:26px;margin:-13px;border-radius:50%;background:rgba(255,255,255,.85);border:2px solid #1d1e1b;box-shadow:0 2px 8px rgba(0,0,0,.35);z-index:5}#cap{position:absolute;left:50%;bottom:30px;transform:translateX(-50%);white-space:nowrap;padding:13px 24px;border-radius:14px;background:rgba(22,23,20,.92);color:#fff;font:500 25px/1.3 -apple-system,sans-serif;z-index:6}</style>
    <div id="w"><div class="bar"><i style="left:16px"></i><i style="left:36px"></i><i style="left:56px"></i></div><div class="p"></div><div class="s"></div><div class="p full" style="z-index:2"></div><div id="cur"></div><div id="cap"></div></div>`);
  await film.evaluate((S) => {
    const clamp = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
    const [P, D, F] = document.querySelectorAll(".p:not(.full), .s, .full"), cur = document.getElementById("cur"), cap = document.getElementById("cap");
    const add = (box, src) => { const i = new Image(); i.src = src; box.append(i); return i; };
    // [picture, when it comes in]
    const layers = [[add(P, S.post), -1], [add(P, S.form), 9.2], [add(P, S.filled), 12.6], [add(P, S.typed), 15.2], [add(P, S.thanks), 17.9], [add(P, S.noted), 18.6], [add(D, S.fit), -1], [add(D, S.tall), 3.4], [add(D, S.fill), 9.2], [add(D, S.review), 12.6], [add(D, S.review2), 15.2], [add(D, S.saved), 18.6], [add(F, S.board), 21.9]];
    const tall = layers[7][0];
    const caps = [[0.3, 3.8, "Open a posting and see how well it fits"], [4.1, 8.9, "Every line, with the part of your history that shows it"], [9.5, 12.2, "On the application, press Fill the form"], [12.9, 15.0, "It fills what it's sure of"], [15.3, 17.6, "The rest is yours, and so is Submit"], [18.8, 21.6, "Once it's sent, the job saves itself", 410], [22.3, 26.0, "It moves to Applied, with the posting kept"]];
    const path = [[0, [900, 700]], [9.6, [900, 700]], [11.4, S.fillAt], [14.9, S.fillAt], [16.9, S.sendAt], [19.2, S.sendAt], [21.0, S.openAt], [22.2, S.openAt], [23.4, S.cardAt], [27, S.cardAt]];
    window.LENGTH = 26.2;
    window.ready = Promise.all([...document.images].map((i) => i.decode()));
    window.draw = (t) => {
      layers.forEach(([el, at]) => { el.style.opacity = clamp((t - at) / 0.3); });
      F.style.visibility = t < 21.9 ? "hidden" : "";
      const max = Math.max(0, S.tallHeight - S.view);
      tall.style.top = -Math.min(max, S.linesAt) * ease((t - 3.7) / 1.3) - Math.max(0, Math.min(max - S.linesAt, 420)) * ease((t - 6.3) / 1.4) + "px";
      const k = path.findIndex((p) => p[0] > t), a = path[Math.max(0, k - 1)], b = path[k < 0 ? path.length - 1 : k], e = ease((t - a[0]) / (b[0] - a[0] || 1));
      cur.style.left = a[1][0] + (b[1][0] - a[1][0]) * e + "px"; cur.style.top = a[1][1] + (b[1][1] - a[1][1]) * e + "px";
      const press = [12.2, 17.4, 21.4].some((x) => t > x && t < x + 0.25);
      cur.style.transform = press ? "scale(.68)" : ""; cur.style.opacity = t < 9.4 ? 0 : 1;
      const c = caps.find((c) => t >= c[0] && t < c[1]);
      cap.style.opacity = c ? Math.min(clamp((t - c[0]) / 0.25), clamp((c[1] - t) / 0.25)) : 0; if (c) { cap.textContent = c[2]; cap.style.left = c[3] ? c[3] + "px" : "50%"; } // clear of the note in the corner
    };
    return window.ready.then(() => 0);
  }, S);

  // stills without the caption or pointer
  const still = async (t, path) => { await film.evaluate((t) => { draw(t); cap.style.opacity = 0; cur.style.opacity = 0; }, t); await film.screenshot({ path, type: "jpeg", quality: 84 }); };
  await still(2, join(OUT, "fit.jpg"));
  await still(14.5, join(OUT, "fill.jpg"));
  await still(20, join(OUT, "sent.jpg"));

  const FPS = 25, length = await film.evaluate(() => LENGTH);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", "scale=1440:-2:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-movflags", "+faststart", "-an", join(CLIPS, "clip.mp4")], { stdio: ["pipe", "inherit", "inherit"] });
  const cdp = await context.newCDPSession(film);
  await film.bringToFront();
  for (let i = 0; i < length * FPS; i++) {
    await film.evaluate((t) => draw(t), i / FPS);
    const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 90, captureBeyondViewport: true, clip: { x: 0, y: 0, width: W, height: H, scale: 1 } });
    if (!ff.stdin.write(Buffer.from(data, "base64"))) await new Promise((ok) => ff.stdin.once("drain", ok));
  }
  ff.stdin.end();
  const code = await new Promise((ok) => ff.on("close", ok));
  if (code) throw new Error("ffmpeg failed");
  await film.evaluate(() => draw(2.2));
  await film.screenshot({ path: join(CLIPS, "clip.jpg"), type: "jpeg", quality: 84 });
  console.log("fit: " + await panel.evaluate(() => document.getElementById("fitScore").textContent) + ", saved as: " + await board.evaluate(() => { const j = Store.get("demo01"); return j.stage + " " + j.fit.score; }));
  console.log("wrote " + CLIPS + "/clip.mp4 (" + length + " s) and the stills in overview/");
} finally {
  await context.close();
  server.close();
}
