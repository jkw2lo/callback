// Tags on jobs you've already come across, on lists shaped like the real ones. The LinkedIn list is a
// guess at its signed-in markup (rows with the job's id, emptied and refilled); the rest were copied from live pages.
import { join } from "node:path";

const page = (head, body) => "<!doctype html><html><head><meta charset='utf-8'>" + head + "</head><body style='font:15px system-ui'>" + body + "</body></html>";
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const GH = "https://job-boards.greenhouse.io/seenco";
const LI = "https://www.linkedin.com/jobs/search/?currentJobId=4012345000&keywords=designer";
const SITE = "https://www.smallco.example/careers";
const ghRows = '<h2>Design</h2><table><tbody>' + range(30, (i) => '<tr class="job-post"><td style="height:60px"><a href="' + GH + "/jobs/70000" + (10 + i) + '?gh_src=x"><p class="t">Designer ' + i + "</p><p>New York</p></a></td></tr>") + "</tbody></table>";
const liRow = (i) => '<li data-occludable-job-id="' + (4012345000 + i) + '" style="height:80px"><div class="job-card-container" data-job-id="' + (4012345000 + i) + '">' +
  '<a href="/jobs/view/' + (4012345000 + i) + '/?trk=x"><span aria-hidden="true"><strong>Product Designer ' + i + '</strong></span></a><div>Acme</div><button type="button">Dismiss</button></div></li>';

export const LISTS = {
  [GH]: page("<title>Jobs at Seenco</title>", ghRows),
  [GH + "/jobs/7000012"]: page("<title>Designer 2</title>", "<h1>Designer 2</h1>"),
  // Rebuilds its whole body once it has loaded, as Greenhouse's embedded boards do
  [GH + "/embed"]: page("<title>Jobs</title>", ghRows + '<script>setTimeout(()=>{const b=document.createElement("body");b.innerHTML=document.body.innerHTML.replace(/<callback-seen.*?<\\/callback-seen>/g,"");b.querySelectorAll("script").forEach(s=>s.remove());document.body.replaceWith(b);},700)</scr' + "ipt>"),
  "https://careers.framed.example/jobs": page("<title>Careers</title>", '<h1>Careers</h1><iframe src="' + GH + '/embed" style="width:900px;height:2400px"></iframe>'),
  [LI]: page("<title>Jobs | LinkedIn</title>", '<div style="display:flex"><ul id="list" style="width:400px;height:640px;overflow:auto;margin:0;padding:0;list-style:none">' + range(20, liRow) + "</ul>" +
    '<div id="detail"><h1><a href="/jobs/view/4012345000/">Product Designer 0</a></h1><button data-job-id="4012345000">Easy Apply</button><a id="filter" href="/jobs/search/?currentJobId=4012345000&f_WT=2">Remote</a></div></div>' +
    '<script>document.getElementById("list").addEventListener("click",(e)=>{const a=e.target.closest("a");if(!a)return;e.preventDefault();const id=a.closest("li").dataset.occludableJobId;history.pushState({},"","/jobs/search/?currentJobId="+id);document.querySelector("#detail h1").innerHTML="<a href=/jobs/view/"+id+"/>"+a.textContent+"</a>";});</scr' + "ipt>"),
  [SITE]: page("<title>Careers at Smallco</title>", '<nav><a href="/careers/benefits">Benefits</a> <a href="/careers/engineering">Engineering</a></nav>' +
    '<ul>' + ["senior-product-designer", "staff-engineer", "office-manager", "data-analyst"].map((s) => '<li><a href="/careers/' + s + '">' + s + "</a></li>").join("") + "</ul>")
};

export async function runSeen({ context, sw, check, eq, section, RESULTS }) {
  const extId = new URL(sw.url()).host;
  context.setDefaultTimeout(8000);
  const tags = (where) => where.locator("callback-seen").evaluateAll((all) => all.map((b) => b.getAttribute("aria-label")));
  const stored = () => sw.evaluate(() => chrome.storage.local.get("seenJobs").then((r) => r.seenJobs || {}));
  const until = (fn) => sw.evaluate(async (src) => {
    const ok = new Function("jobs", "return " + src);
    for (let i = 0; i < 60; i++) { if (ok((await chrome.storage.local.get("seenJobs")).seenJobs || {})) return true; await new Promise((r) => setTimeout(r, 100)); }
    return false;
  }, fn);
  const row = (where, text) => where.locator("tr,li[data-occludable-job-id]", { hasText: new RegExp(text + "(\\D|$)") }).first();
  const tagOf = (where, text) => tags(row(where, text)).then((t) => t[0] || "");

  section("Seen: which links are one job");
  const keys = await sw.evaluate((list) => list.map((u) => Jobs.key(u)), [
    "https://www.linkedin.com/jobs/view/4012345678/?trk=x", "https://uk.linkedin.com/jobs/view/designer-at-acme-4012345678", "https://www.linkedin.com/jobs/search/?currentJobId=4012345678&f_WT=2",
    "https://boards.greenhouse.io/figma/jobs/536470", "https://acme.example/careers?gh_jid=536470",
    "https://n.wd5.myworkdayjobs.com/en-US/Site/job/Santa-Clara/Engineer_JR20319", "https://n.wd5.myworkdayjobs.com/Site/job/Engineer_JR20319/apply",
    "https://jobs.apple.com/en-us/details/114438158/us-specialist?team=X", "https://jobs.apple.com/en-us/details/114438158/us-specialist/locationPicker",
    "https://acme.bamboohr.com/careers/42", "https://acme.taleo.net/careersection/2/jobdetail.ftl?job=2100AB&lang=en"]);
  check("LinkedIn's three kinds of link are one job", keys[0] && keys[0] === keys[1] && keys[1] === keys[2], keys);
  check("a Greenhouse job on a company's own page is the same job", keys[3] && keys[3] === keys[4], keys);
  check("...and so are a Workday posting and its form", keys[5] && keys[5] === keys[6], keys);
  check("...and a posting's sub-pages", keys[7] && keys[7] === keys[8], keys);
  check("the smaller portals' links are read", !!keys[9] && !!keys[10], keys);
  const not = await sw.evaluate((list) => list.filter((u) => Jobs.key(u)), [
    "https://github.com/a/b/actions/runs/123456/job/7891011", "https://gitlab.com/a/b/-/jobs/123456", "https://shop.example/products/career-blazer-12345",
    "https://acme.example/careers/benefits", "https://www.linkedin.com/in/someone-1234567/", "https://jobs.lever.co/acme?location=x", "https://job-boards.greenhouse.io/acme"]);
  check("build jobs, products, profiles and lists aren't jobs", not.length === 0, not);

  section("Seen: a job board");
  const list = await context.newPage();
  await list.goto(GH);
  check("they're remembered once they've been on screen", await until('jobs["job:greenhouse:7000010"]'));
  eq("a first visit has no tags", (await tags(list)).length, 0);
  check("jobs further down the page aren't", !(await stored())["job:greenhouse:7000039"]);
  await list.reload();
  await list.waitForSelector("callback-seen");
  eq("next time they're tagged", await tagOf(list, "Designer 0"), "Seen");
  eq("...and the ones you never reached aren't", await tagOf(list, "Designer 29"), "");
  check("the tag sits in front of the title", await row(list, "Designer 0").locator(".t").evaluate((p) => p.firstChild.localName === "callback-seen"));
  await list.screenshot({ path: join(RESULTS, "seen-board.png") });
  const posting = await context.newPage();
  await posting.goto(GH + "/jobs/7000012");
  check("opening a posting counts", await until('(jobs["job:greenhouse:7000012"] || {}).opens === 1'));
  await posting.close();
  await list.bringToFront();
  await list.reload();
  await list.waitForSelector("callback-seen");
  eq("...and it says Opened", await tagOf(list, "Designer 2"), "Opened");
  eq("looking again soon after is still one look", (await stored())["job:greenhouse:7000010"].count, 1);
  await sw.evaluate(() => chrome.storage.local.set({ boardJobs: [{ tag: "aaa", company: "Seenco", title: "Designer 1", stage: "applied", url: "https://acme.example/careers?gh_jid=7000011", links: {} }] }));
  await list.waitForFunction(() => [...document.querySelectorAll("callback-seen")].some((b) => b.getAttribute("aria-label") === "Applied"));
  eq("a job on your board shows its stage, without a refresh", await tagOf(list, "Designer 1"), "Applied");
  await sw.evaluate(() => chrome.storage.local.set({ boardJobs: [] }));

  section("Seen: LinkedIn");
  const li = await context.newPage();
  await li.goto(LI);
  check("the list is read", await until('jobs["job:linkedin:4012345001"]'));
  await li.reload();
  await li.waitForSelector("callback-seen");
  eq("rows are tagged once each", (await row(li, "Product Designer 1").locator("callback-seen").count()), 1);
  await li.waitForTimeout(1800);
  eq("the job LinkedIn opened by itself isn't Opened", await tagOf(li, "Product Designer 0"), "Seen");
  await row(li, "Product Designer 3").locator("button").click();
  await row(li, "Product Designer 2").locator("a").click();
  await li.waitForFunction(() => [...document.querySelectorAll("callback-seen")].some((b) => b.getAttribute("aria-label") === "Opened"));
  eq("the one you click is, straight away", await tagOf(li, "Product Designer 2"), "Opened");
  eq("...but not one you dismiss", await tagOf(li, "Product Designer 3"), "Seen");
  await li.waitForTimeout(600);
  eq("the open job's own title and the filters stay clean", await li.locator("#detail callback-seen").count(), 0);
  await row(li, "Product Designer 1").evaluate((el) => { el.querySelectorAll("callback-seen").forEach((b) => b.remove()); const was = el.innerHTML; el.innerHTML = ""; setTimeout(() => { el.innerHTML = was; }, 400); });
  await li.waitForFunction(() => !!document.querySelector('li[data-occludable-job-id="4012345001"] callback-seen'), null, { timeout: 5000 });
  check("a row that's emptied and refilled is tagged again", true);
  await li.screenshot({ path: join(RESULTS, "seen-linkedin.png") });
  const tab = await sw.evaluate(async () => (await chrome.tabs.query({ url: "https://www.linkedin.com/*" }))[0].id);
  const beside = await context.newPage();
  await beside.goto(`chrome-extension://${extId}/panel.html?tab=${tab}`);
  await beside.waitForFunction(() => Panel.state.access === "ok" && Panel.state.ports.size > 0, null, { timeout: 5000 });
  check("the side panel still connects there", true);
  await beside.close();
  await li.close();

  section("Seen: a board inside a company's page");
  const framed = await context.newPage();
  await framed.goto("https://careers.framed.example/jobs");
  await framed.waitForTimeout(1500);
  await framed.frameLocator("iframe").locator("callback-seen").first().waitFor({ timeout: 6000 });
  check("it's tagged, even after the page rebuilds itself", (await tags(framed.frameLocator("iframe"))).length > 5);
  await framed.close();

  section("Seen: settings");
  const panel = await context.newPage();
  await panel.setViewportSize({ width: 380, height: 860 });
  await panel.goto(`chrome-extension://${extId}/panel.html?tab=1`);
  await panel.evaluate(() => { Setup.state.open = false; Setup.state.done = true; Panel.profile().basics.firstName = "Testa"; Panel.showView("info"); });
  await panel.locator('details[data-part="seen"] summary').click();
  const set = (name) => panel.locator('[data-setting="' + name + '"]');
  await panel.locator("#seenCount").waitFor();
  check("My info says how many are remembered", /^Remembering \d+ jobs$/.test(await panel.locator("#seenCount").textContent()));
  await panel.locator('details[data-part="seen"]').screenshot({ path: join(RESULTS, "panel-seen.png") });
  await set("seenFade").check();
  await list.waitForSelector('[data-callback-seen="faded"]');
  eq("Fade works on pages already open", await row(list, "Designer 0").evaluate((el) => { el.style.transition = "none"; return Number(getComputedStyle(el).opacity) < 1; }), true);
  await set("seenJobs").uncheck();
  await list.waitForFunction(() => !document.querySelector("callback-seen,[data-callback-seen]"));
  check("switching it off clears the page", true);
  await set("seenJobs").check();
  await list.waitForSelector("callback-seen");
  const small = await context.newPage();
  await small.goto(SITE);
  await small.waitForTimeout(1800);
  check("a company's own site is left alone until you ask", !Object.keys(await stored()).some((k) => k.includes("smallco")));
  await panel.bringToFront();
  await set("seenEverywhere").check();
  await panel.waitForFunction(() => chrome.scripting.getRegisteredContentScripts({ ids: ["seen-everywhere"] }).then((s) => s.length === 1));
  await small.bringToFront();
  await small.reload();
  check("...and then its jobs are remembered", await until('jobs["job:smallco.example/careers/staff-engineer"]'));
  await small.reload();
  await small.waitForSelector("callback-seen");
  eq("only its jobs are tagged, not its other pages", (await tags(small)).length, 4);
  await small.close();
  await panel.bringToFront();
  await set("seenEverywhere").uncheck();
  await panel.waitForFunction(() => chrome.scripting.getRegisteredContentScripts().then((s) => s.length === 0));
  check("...and it can be switched off again", true);
  await sw.evaluate(async () => { const { seenJobs } = await chrome.storage.local.get("seenJobs"); seenJobs["job:greenhouse:7000010"].last -= 31 * 864e5; await chrome.storage.local.set({ seenJobs }); });
  await list.bringToFront();
  await list.reload();
  await list.waitForSelector("callback-seen");
  eq("a job is forgotten after 30 days", await tagOf(list, "Designer 0"), "");
  await panel.bringToFront();
  await panel.locator("#clearSeen").click();
  await list.waitForFunction(() => !document.querySelector("callback-seen"));
  check("Clear forgets everything", true);
  await panel.close();
  await list.close();
}
