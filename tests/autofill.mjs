import { readFileSync } from "node:fs";
// The side panel and the form script, against forms built like the real portals' forms:
// the markup and the quirks here (labels that aren't linked, dropdowns that only open on key-up,
// controlled inputs, Yes and No buttons) were all copied from live Greenhouse, Lever and Ashby pages.
// Chrome won't let a script open a side panel, so these drive panel.html in a tab.
import { join } from "node:path";

const page = (head, body) => "<!doctype html><html><head><meta charset='utf-8'>" + head + "</head><body>" + body + "</body></html>";

// Behaves like a controlled React input and react-select: state only changes through events,
// the list opens on key-up or typing, closes on blur, and refuses focus from a mouse press.
const QUIRKS = `<script>
window.__state = {}; window.__submitted = false;
document.addEventListener("submit", (e) => { e.preventDefault(); window.__submitted = true; }, true);
document.querySelectorAll("input[data-state]").forEach((el) => {
  el.addEventListener("input", () => { window.__state[el.dataset.state] = el.value; });
});
document.querySelectorAll("[data-select]").forEach((box) => {
  const input = box.querySelector("input");
  const choices = box.dataset.select.split("|");
  let list = null;
  const close = () => { if (list) list.remove(); list = null; input.setAttribute("aria-expanded", "false"); };
  const open = () => {
    close();
    list = document.createElement("div");
    list.id = input.id + "-list";
    list.setAttribute("role", "listbox");
    input.setAttribute("aria-controls", list.id);
    input.setAttribute("aria-expanded", "true");
    choices.filter((c) => c.toLowerCase().includes(input.value.toLowerCase())).forEach((c) => {
      const o = document.createElement("div");
      o.setAttribute("role", "option"); o.tabIndex = -1; o.textContent = c;
      o.addEventListener("mousedown", (e) => e.preventDefault());
      o.addEventListener("click", () => {
        box.querySelector(".single-value").textContent = c; input.value = "";
        window.__state[input.id] = c; close();
      });
      list.append(o);
    });
    box.append(list);
  };
  input.addEventListener("keyup", (e) => { if (e.key === "Escape") close(); else open(); });
  input.addEventListener("blur", close);
});
document.querySelectorAll("[data-listbox]").forEach((b) => {
  b.addEventListener("click", () => {
    if (b.list) { b.list.remove(); b.list = null; b.setAttribute("aria-expanded", "false"); return; }
    const list = b.list = document.createElement("ul"); list.setAttribute("role", "listbox");
    b.dataset.listbox.split("|").forEach((c) => {
      const o = document.createElement("li"); o.setAttribute("role", "option"); o.textContent = c;
      o.addEventListener("click", () => { b.textContent = c; list.remove(); b.list = null; b.setAttribute("aria-expanded", "false"); });
      list.append(o);
    });
    b.after(list); b.setAttribute("aria-expanded", "true");
  });
});
document.querySelectorAll("[data-yesno]").forEach((row) => {
  row.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    row.querySelectorAll("button").forEach((x) => x.removeAttribute("aria-pressed"));
    b.setAttribute("aria-pressed", "true");
  }));
});
</script>`;
const select = (id, label, choices) =>
  '<div class="select__container"><label for="' + id + '">' + label + '</label><div data-select="' + choices + '">' +
  '<span class="single-value"></span><input id="' + id + '" role="combobox" aria-expanded="false" autocomplete="off"></div></div>';

export const FORMS = {
  // Greenhouse's shape: linked labels, autocomplete hints, its dropdowns, a tiny validation input
  "https://job-boards.greenhouse.io/acme/jobs/2": page("<title>Job Application for Designer at Acme</title>",
    '<h1>Designer</h1><form action="/never"><h2>Your details</h2>' +
    '<div><label for="first_name">First Name<span>*</span></label><input id="first_name" autocomplete="given-name" data-state="first"></div>' +
    '<div><label for="last_name">Last Name*</label><input id="last_name" autocomplete="family-name" data-state="last"></div>' +
    '<div><label for="email">Email*</label><input id="email" type="text" autocomplete="email"></div>' +
    '<input style="width:1px;height:1px;opacity:0" tabindex="-1" id="proxy">' +
    '<input type="password" id="pw" aria-label="Password" style="width:200px"><input type="hidden" id="csrf" value="x">' +
    '<div><label for="resume">Attach</label><input type="file" id="resume"></div>' +
    '<div><label for="q_site">Portfolio</label><input id="q_site"></div>' +
    '<div><label for="q_why">Why do you want to work at Acme?</label><textarea id="q_why"></textarea></div>' +
    select("q_auth", "Are you legally authorized to work in the United States?", "Yes|No") +
    '<h2>Voluntary Self-Identification</h2>' +
    select("veteran", "Veteran Status", "I am a protected veteran|I am not a protected veteran|I don&#39;t wish to answer") +
    select("gender", "Gender", "Male|Female|Decline To Self Identify") +
    '<button type="submit">Submit application</button></form>' + QUIRKS),

  // Lever's shape: labels wrapping selects, questions as lists of options, one label far above
  "https://jobs.lever.co/northwind/abc-1/apply": page("<title>Northwind - Researcher</title>",
    '<form><ul>' +
    '<li class="application-question"><label><div class="application-label"><div class="text">Full name<span class="required">✱</span></div></div>' +
    '<div class="application-field"><input name="name"><div style="display:none">No location found</div></div></label></li>' +
    '<li class="application-question"><label><div class="application-label">Current location<div style="display:none">No location found</div></div><input name="location"></label></li>' +
    '<li class="application-question"><label><div class="application-label">Current company</div><input name="org"></label></li>' +
    '<li class="application-question"><div class="application-label multiple-select">Pronouns</div><div class="application-field"><ul><div class="wrap"><div class="row">' +
    '<li><label><input type="checkbox" name="pronouns" value="She/her"><span>She/her</span></label></li><li><label><input type="checkbox" name="pronouns" value="They/them"><span>They/them</span></label></li>' +
    '</div></div></ul></div></li>' +
    '<li class="application-question"><label><div class="application-label">What is your location?</div><select name="where"><option value="">Select...</option><option>Canada</option><option>United States</option></select></label></li>' +
    '<li class="application-question custom-question"><div class="application-label full-width"><div class="text">Have you ever been employed by Northwind?<span class="required">✱</span></div></div><div class="application-field"><ul>' +
    '<li><label><input type="radio" name="cards[1]" value="Yes"><span>Yes</span></label></li><li><label><input type="radio" name="cards[1]" value="No"><span>No</span></label></li></ul></div></li>' +
    '<li class="application-question"><label><div class="application-label">How did you hear about this job?</div><input name="heard"></label></li>' +
    // Only asked once you say where you are, as Lever's surveys do
    '<li class="application-question" id="later" style="display:none"><div class="application-label">Are you a veteran?</div><div class="application-field"><ul>' +
    '<li><label><input type="radio" name="vet" value="Yes"><span>Yes</span></label></li><li><label><input type="radio" name="vet" value="No"><span>No</span></label></li></ul></div></li>' +
    '</ul></form><script>document.querySelector("select[name=where]").addEventListener("change", (e) => { document.getElementById("later").style.display = e.target.value === "United States" ? "" : "none"; });</script>'),

  // Ashby's shape: unlinked labels, a description between question and answer, Yes and No buttons
  "https://jobs.ashbyhq.com/globex/xyz/application": page("<title>Globex</title>",
    '<form><div class="fieldEntry"><label class="question-title" for="missing">Are you authorized to work where the job is located?</label><div class="question-description"><p>This helps us plan.</p></div>' +
    '<div data-yesno><button type="button">Yes</button><button type="button">No</button><input type="checkbox" name="u1" style="width:0;height:0;opacity:0"></div></div>' +
    '<fieldset class="fieldEntry"><label class="question-title" for="missing2">Gender</label><div class="question-description"><p>Input gender</p></div>' +
    '<div><input type="radio" id="g1" name="g"><label for="g1">Male</label></div><div><input type="radio" id="g2" name="g"><label for="g2">Female</label></div><div><input type="radio" id="g3" name="g"><label for="g3">Decline to self-identify</label></div></fieldset>' +
    '<div class="fieldEntry"><label class="question-title" for="x">Website</label><input id="x" type="text" placeholder="Type here..."></div>' +
    '</form>' + QUIRKS),

  // Workday's shape: buttons that open lists, numbered sections, separate month and year boxes
  "https://umbrella.wd5.myworkdayjobs.com/External/job/apply": page("<title>Apply</title>",
    '<div data-automation-id="workExperienceSection">' +
    '<h4>Work Experience 1</h4><label for="c1">Company</label><input id="c1"><label for="m1">From</label><input id="m1" placeholder="MM" aria-label="Month"><label for="y1">From year</label><input id="y1" placeholder="YYYY">' +
    '<h4>Work Experience 2</h4><label for="c2">Company</label><input id="c2"><label for="t2">Job Title</label><input id="t2"></div>' +
    '<h4>Education 1</h4><label for="s1">School or University</label><input id="s1">' +
    '<label for="d1">Degree</label><button id="d1" type="button" aria-haspopup="listbox" data-listbox="High School|Bachelor&#39;s Degree|Master&#39;s Degree">Select One</button>' +
    '<label for="st">Country</label><button id="st" type="button" aria-haspopup="listbox" data-listbox="Canada|United States of America">Select One</button>' + QUIRKS),

  // A company's own careers site: no script runs here until you ask
  "https://careers.custom.example/apply": page("<title>Apply</title>", '<form><label for="n">Email</label><input id="n" type="email"></form>'),

  // Text from a page must never become HTML in the panel
  "https://jobs.lever.co/hostile/1/apply": page("<title>x</title>",
    '<form><label for="h">&lt;img src=x onerror="window.__pwned=1"&gt;Email</label><input id="h"><select id="s" aria-label="Pick"><option value="">Select...</option><option>&lt;img src=x onerror="window.__pwned=1"&gt;</option></select></form>'),

  // A dropdown with none of the answers, and a field that throws away what it's given
  "https://jobs.lever.co/picky/1/apply": page("<title>x</title>",
    select("q_school", "School", "Harvard|Yale") + '<label for="z">Email</label><input id="z"><script>document.getElementById("z").addEventListener("input",(e)=>{e.target.value="";});</script>' + QUIRKS),

  // Lever's posting page for the form above, and the page after you submit
  "https://jobs.lever.co/northwind/abc-1": page("<title>Northwind - Senior Researcher</title>",
    '<div class="posting-headline"><h2>Senior Researcher</h2><div class="posting-categories"><div class="location">Brooklyn, NY</div></div></div>' +
    '<div class="posting-page"><div class="content"><p>Northwind is a research group that helps city agencies understand how people move, and this role leads studies end to end.</p>' +
    '<h3>Requirements</h3><ul><li>3+ years of experience with SQL and Python for analysis</li><li>Experience with Kubernetes and Terraform</li></ul></div></div>'),
  "https://jobs.lever.co/northwind/abc-1/thanks": page("<title>Application submitted - Northwind</title>", "<h1>Thanks for applying!</h1><p>We'll be in touch.</p>"),

  // A posting with no form: the Fit tab's report card
  "https://job-boards.greenhouse.io/acme/jobs/9": page("<title>Senior Data Engineer at Acme</title>",
    '<h1>Senior Data Engineer</h1><div class="job__location">Remote (US)</div><div class="job__description">' +
    '<p>Acme builds tools for logistics teams, and we are growing quickly across North America.</p>' +
    '<h3>Requirements</h3><ul>' +
    '<li id="sql">3+ years of experience with SQL and Python</li>' +
    '<li id="k8s">Experience with <b>Kubernetes</b> and Terraform</li>' +
    '<li id="yrs">15+ years leading engineering organizations</li>' +
    '<li id="deg">Bachelor&#39;s degree in computer science or a related field</li></ul>' +
    '<h3>Nice to have</h3><ul><li id="tool">Familiarity with Python data tooling and dashboards</li></ul>' +
    '<h3>Benefits</h3><ul><li id="ben">Health insurance and a generous 401k match for everyone</li></ul>' +
    '<p>The pay range for this role is $150,000 - $180,000 per year.</p>' +
    '<p>We are an equal opportunity employer and value diversity at our company.</p></div>'),

  // A company's own careers page: a one-line stub as its job data, "About the role" and "What we look for"
  // as headings, and a list introduced at the end of a paragraph
  "https://jobs.lever.co/basis/strategist": page('<title>Strategist | Careers at Basis</title><script type="application/ld+json">{"@type":"JobPosting","title":"Strategist","description":"Strategist at Basis. Help us build.","hiringOrganization":{"name":"Basis"}}</scr' + 'ipt>',
    '<main><h1>Strategist</h1><h2>About Basis</h2><p id="us">Basis builds agents that do real work for some of the largest accounting firms in the world.</p>' +
    '<h2>About the role</h2><p id="intro">Over the last two decades, software deployment has moved from on-prem to SaaS to bespoke platforms.</p>' +
    '<p>You will be the face of Basis for your accounts.<br>You will also give feedback to our Engineering team on the platform.Ideally, you will have the following experience:</p>' +
    '<ul><li id="yrs">15+ years at a fast-paced SaaS startup, working with customers on onboarding</li></ul>' +
    '<h2>What we look for</h2><ul><li id="k8s">Skilled at running Kubernetes and Terraform for customers</li></ul>' +
    '<h2>Benefits at Basis</h2><ul><li id="ben">Premium medical, dental and vision coverage, and a 401k plan</li></ul><p>$100K – $250K</p><p>Please note we are unable to provide relocation or visa sponsorship for this position.</p></main>'),

  // LinkedIn signed in: scrambled class names, a long list of other jobs first, and picking another
  // job changes the address before the description
  "https://www.linkedin.com/jobs/search/?currentJobId=1": page("<title>Jobs | LinkedIn</title>",
    "<main><ul>" + Array.from({ length: 60 }, (_, i) => "<li><p>Data Strategist number " + i + "</p><p>Other company, New York</p><p>5+ years of experience with everything</p><p>Promoted</p><p>Easy Apply</p></li>").join("") + "</ul>" +
    '<div class="_h"><a href="/company/acme/">Acme Freight</a><h1><a href="/jobs/view/1/">Senior Data Strategist</a></h1></div>' +
    '<section class="_a1"><div class="_b2"><h2><span>About the job</span></h2><div class="_c3" id="body"><p>Acme builds tools for logistics teams across North America, and this person joins a small group doing it.</p><p>The person</p><ul><li>Experience with SQL and Python for analysis</li><li>Experience with Kubernetes and Terraform</li></ul></div></div></section>' +
    '<section><h2>About the company</h2><p>Truck Transportation</p><p>1,001-5,000 employees</p><p>300 on LinkedIn</p></section></main>' +
    '<script>window.pick=(id,text,ms)=>{history.pushState({},"","/jobs/search/?currentJobId="+id);setTimeout(()=>{document.getElementById("body").innerHTML=text;},ms);};</scr' + 'ipt>'),

  // Sending an application. This one refuses until there's an email, then goes to a thank-you page
  "https://jobs.lever.co/initrode/r1": page("<title>Initrode - Program Lead</title>",
    '<div class="posting-headline"><h2>Program Lead</h2></div><div class="posting-page"><div class="content"><p>Initrode keeps small manufacturers running, and this role leads the programs that get new tools onto the floor and into daily use.</p>' +
    '<h3>Requirements</h3><ul><li>3+ years of experience with SQL and Python for analysis</li><li>Experience with Kubernetes and Terraform</li></ul></div></div><a id="go" href="/initrode/r1/apply">Apply for this job</a>'),
  "https://jobs.lever.co/initrode/r1/apply": page("<title>Initrode - Program Lead</title>",
    '<p>Thank you for your application to Initrode! Tell us about yourself. ' + "We read every one of these ourselves and reply within a week or two. ".repeat(4) + '</p>' +
    '<form><label>Full name<input name="name"></label><label>Email<input name="email"></label><label>Phone<input name="phone"></label><p id="err"></p><button type="submit">Submit application</button></form>' +
    '<script>document.querySelector("form").addEventListener("submit",(e)=>{e.preventDefault();if(!document.querySelector("[name=email]").value){document.getElementById("err").textContent="Please enter your email";return;}setTimeout(()=>{location.href="/initrode/r1/thanks"},300);});</scr' + 'ipt>'),
  "https://jobs.lever.co/initrode/r1/thanks": page("<title>Initrode</title>", "<h1>Application submitted!</h1><p>We'll be in touch.</p>"),
  // The posting and form on one page, swapped for a message when it's sent
  "https://job-boards.greenhouse.io/hooli/jobs/5": page("<title>Job Application for Analyst at Hooli</title>",
    '<h1>Analyst</h1><div class="job__description"><p>Hooli is looking for an analyst to join a small group working on reporting for finance and audit teams across the company.</p><h3>Requirements</h3><ul><li>Experience with SQL and Python for analysis</li><li>Experience building Tableau dashboards for executives</li></ul></div>' +
    '<form><label>First Name<input id="a"></label><label>Email<input id="b"></label><label>Portfolio<input id="c"></label><button type="button" id="s">Submit application</button></form>' +
    '<script>document.getElementById("s").onclick=()=>setTimeout(()=>{document.body.innerHTML="<h1>Thank you for applying.</h1>"},400);</scr' + 'ipt>'),
  // One that never says it went through
  "https://jobs.lever.co/vague/v1/apply": page("<title>Vague - Coordinator</title>",
    '<form><label>Full name<input id="a"></label><label>Email<input id="b"></label><label>Phone<input id="c"></label><button type="button" id="s">Submit</button></form>' +
    '<script>document.getElementById("s").onclick=()=>{document.body.innerHTML="<h1>All set</h1>"};</scr' + 'ipt>'),

  // A posting embedded from a portal: the form is in a frame
  "https://careers.embedded.example/job": page("<title>Careers</title>", '<h1>Careers</h1><iframe id="f" src="https://job-boards.greenhouse.io/embedded/jobs/1" style="width:100%;height:500px"></iframe>'),
  "https://job-boards.greenhouse.io/embedded/jobs/1": page("<title>Job</title>", '<form><label for="e">Email</label><input id="e"></form>')
};

const RESUME = {
  name: "Testa Example Fake", title: "x", location: "", summary: "A summary.",
  links: [{ label: "LinkedIn", url: "https://linkedin.com/in/testa" }],
  experience: [
    { role: "Lead", org: "Globex", where: "New York", start: "Nov 2024", end: "Present", points: ["Led things", "Shipped things"] },
    { role: "Analyst", org: "Initech", where: "Toronto", start: "Mar 2019", end: "Oct 2024", points: ["Analyzed"] }
  ],
  skills: [{ group: "Tools", items: ["SQL", "Python"] }],
  education: [{ school: "University of Waterloo, Canada", degree: "Bachelor of Computing", start: "Sep 2013", end: "Apr 2018", note: "Computer Science" }]
};

// As it comes out of a PDF: headings in capitals, bullets that wrap, dates at the end of a line
const PASTED = `TESTA EXAMPLE
testa.paste@example.com | (212) 555-0147 | New York, NY | linkedin.com/in/testa

PROFESSIONAL EXPERIENCE
Program Manager, Globex
New York, NY | Nov 2024 – Present
• Rolled out a new reporting tool to 400 people across finance and audit, with training for
each team
• Built Tableau dashboards for executives
Data Analyst
Initech | Toronto, Canada | 03/2019 - 10/2024
• Wrote SQL and Python to automate monthly reporting for the finance team

EDUCATION
University of Waterloo
Bachelor of Computing, 2018

SKILLS
SQL, Python, Tableau
`;

export async function runAutofill({ context, sw, check, eq, section, RESULTS, ROOT }) {
  const extId = new URL(sw.url()).host;
  await context.route("https://jkw2lo.github.io/projects/resume.json", (r) => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(RESUME) }));

  const tabIdFor = (url) => sw.evaluate(async (u) => (await chrome.tabs.query({})).find((t) => t.url === u)?.id, url);
  async function open(url) {
    const form = await context.newPage();
    await form.goto(url);
    await form.waitForTimeout(150);
    const tab = await tabIdFor(url);
    const panel = await context.newPage();
    await panel.setViewportSize({ width: 380, height: 860 });
    panel.on("dialog", (d) => d.accept());
    await panel.goto(`chrome-extension://${extId}/panel.html?tab=${tab}`);
    await panel.waitForFunction(() => window.Panel && Panel.state.access !== "checking");
    return { form, panel };
  }
  const label = (panel) => panel.locator("#fieldLabel").textContent();
  const top = (panel) => panel.locator(".pick.top .pick-value").textContent();
  const onField = (panel, text) => panel.waitForFunction((t) => { const f = Panel.state.field; return f && f.label.includes(t); }, text, { timeout: 5000 });
  const clickTop = (panel) => panel.locator(".pick.top .pick-main").click();
  const startForm = async (panel) => { await panel.waitForSelector("#startBtn"); await panel.locator("#startBtn").click(); };
  const saved = () => sw.evaluate(() => chrome.storage.local.get("profile").then((r) => r.profile));
  const closeAll = async (x) => { await x.panel.close(); await x.form.close(); };

  section("Autofill: reading questions");
  const reader = await open("https://jobs.lever.co/picky/1/apply");
  const R = (f) => reader.panel.evaluate((x) => Match.classify(x).map((k) => k.kind)[0] || "", f);
  // All of these labels are real, from live application forms
  const LABELS = {
    "First Name*": "firstName", "Last Name*": "lastName", "Preferred First Name": "preferredName", "Legal Name": "fullName", "Full name ✱": "fullName",
    "Email*": "email", "Phone Number": "phone", "LinkedIn Profile": "linkedin", "LinkedIn URL": "linkedin", "GitHub URL": "github", "Portfolio URL": "portfolio",
    "Other Website": "website", "Website": "website", "Current company": "company", "Current location": "location", "What is your location?": "location", "Where are you currently located?": "location",
    "What is your current country of residence?": "country", "Country": "country", "How did you hear about this job?": "hearAbout", "When can you start a new role?": "availability",
    "Are you legally authorized to work in the United States for our Company?": "workAuth", "Will you now or in the future require sponsorship for a visa to remain in your current location?": "sponsorship",
    "Have you previously worked at or consulted for GitLab?": "previouslyWorked", "Have you ever been previously employed by Spotify?": "previouslyWorked",
    "Gender": "gender", "What best describes your gender?": "gender", "Race and Ethnicity": "race", "What is your race/ethnicity?:": "race", "Are you Hispanic/Latino?": "hispanic",
    "Veteran Status": "veteran", "Are you a veteran/have you served in the military?": "veteran", "Disability Status": "disability", "I consider myself a member of the LGBTQ+ community. (optional)": "lgbtq",
    "What's the name you'd prefer us to use throughout the interview process?": "preferredName",
    // Company-specific questions shouldn't pretend to match
    "Why do you want to work at Discord?": "", "Why do you want to join Figma?": "", "Tell us about a Data Engineering project you led end to end": "",
    "Are you subject to any employment agreements and/or post-employment restrictions with your current employer or a past employer?": "",
    "Are you currently located in the US?": "", "By checking this box, I consent to Discord collecting, storing, and processing my responses": "",
    "This role requires fluency in German and English. Do you speak fluent German and English?": ""
  };
  const wrong = [];
  for (const [text, want] of Object.entries(LABELS)) {
    const got = await R({ label: text });
    if (got !== want) wrong.push(text + " -> " + got + " (wanted " + want + ")");
  }
  check("real questions from live forms are recognized (" + Object.keys(LABELS).length + ")", !wrong.length, wrong);
  eq("in a work section, Title means your job title", await R({ label: "Title", section: "Work Experience 1" }), "jobTitle");
  eq("in an education section, Start date means the school's", await R({ label: "Start Date", section: "Education" }), "eduStart");
  eq("an autocomplete hint beats a vague label", await R({ label: "Enter", autocomplete: "family-name" }), "lastName");

  const C = (kind, text) => reader.panel.evaluate(([k, t]) => Match.choiceOf(k, t), [kind, text]);
  const WORDINGS = [
    ["veteran", "I am not a protected veteran", "no"], ["veteran", "I identify as one or more of the classifications of a protected veteran", "yes"], ["veteran", "I decline to self-identify for protected veteran status", "decline"], ["veteran", "No", "no"],
    ["disability", "No, I do not have a disability and have not had one in the past", "no"], ["disability", "Yes, I have a disability, or have had one in the past", "yes"], ["disability", "I do not want to answer", "decline"],
    ["gender", "Woman", "female"], ["gender", "Male", "male"], ["gender", "Decline To Self Identify", "decline"], ["gender", "Non-binary", "nonbinary"],
    ["race", "White (Not Hispanic or Latino)", "white"], ["race", "Asian (Not Hispanic or Latino)", "asian"], ["race", "Hispanic or Latino", "hispanic"], ["race", "Native Hawaiian or Other Pacific Islander", "pacific"], ["race", "Two or More Races", "two"], ["race", "Prefer not to disclose", "decline"],
    ["hispanic", "Yes", "yes"], ["hispanic", "Decline To Self Identify", "decline"], ["workAuth", "Yes", "yes"], ["sponsorship", "No", "no"], ["previouslyWorked", "Yes - Intern", "yes"]
  ];
  const wrongChoice = [];
  for (const [k, t, want] of WORDINGS) { const got = await C(k, t); if (got !== want) wrongChoice.push(k + ": " + t + " -> " + got); }
  check("different forms' wording maps to the same saved answer (" + WORDINGS.length + ")", !wrongChoice.length, wrongChoice);

  const D = (v, f) => reader.panel.evaluate(([x, y]) => Match.formatDate(x, y).text, [v, f]);
  eq("dates: plain text field", await D("2024-11", { label: "Start" }), "Nov 2024");
  eq("dates: month box", await D("2024-11", { label: "From", placeholder: "MM" }), "11");
  eq("dates: year box", await D("2024-11", { label: "From", placeholder: "YYYY" }), "2024");
  eq("dates: MM/YYYY", await D("2024-03", { label: "From", placeholder: "MM/YYYY" }), "03/2024");
  eq("dates: type=month", await D("2024-03", { label: "From", inputType: "month" }), "2024-03");
  eq("dates: month dropdown", await D("2024-03", { label: "Start date month", options: [{ text: "March" }] }), "March");
  const O = (v, list) => reader.panel.evaluate(([x, y]) => Match.bestOption(x, y.map((t) => ({ text: t }))), [v, list]);
  eq("options: a country with a phone code", await O("United States", ["Canada +1", "United States +1"]), 1);
  eq("options: another name for a country", await O("United States", ["Canada", "United States of America"]), 1);
  eq("options: a degree to its level", await O("Bachelor of Computing", ["High School", "Bachelor's Degree", "Master's Degree"]), 1);
  eq("options: no match stays no match", await O("Harvard", ["Yale", "Princeton"]), -1);
  await closeAll(reader);

  section("Autofill: an empty start");
  const blank = await open("https://job-boards.greenhouse.io/acme/jobs/2");
  check("with nothing saved, it asks for your info first", (await blank.panel.locator("#fillView").textContent()).includes("Add your info first"));
  await blank.panel.screenshot({ path: join(RESULTS, "panel-empty.png") });
  await blank.panel.locator("#startSetup").click();
  const step = () => blank.panel.getAttribute("#setupCard", "data-step");
  const next = () => blank.panel.locator("#setupNext").click();

  section("My info: the setup guide");
  eq("the guide starts with your resume", await step(), "resume");
  await blank.panel.screenshot({ path: join(RESULTS, "setup-1-resume.png"), fullPage: true });
  await blank.panel.locator("#readResume").click();
  check("reading nothing asks for the text", (await blank.panel.locator("#setupStatus").textContent()).includes("Paste your resume"));
  await blank.panel.locator("#resumeText").fill("hello there");
  await blank.panel.locator("#readResume").click();
  check("text that isn't a resume says so, and stays put", (await blank.panel.locator("#setupStatus").textContent()).includes("Couldn't make out") && (await step()) === "resume");
  await blank.panel.locator("#resumeText").fill(PASTED);
  await blank.panel.locator("#readResume").click();
  eq("a pasted resume is read, and moves on", await step(), "about");
  check("...saying what it found", (await blank.panel.locator("#setupSaid").textContent()).includes("Added 2 jobs, 1 school"), await blank.panel.locator("#setupSaid").textContent());
  eq("...with your email in place to check", await blank.panel.inputValue('[data-info="basics.email"]'), "testa.paste@example.com");
  await blank.panel.screenshot({ path: join(RESULTS, "setup-2-about.png"), fullPage: true });
  await next();
  eq("then your work history", await step(), "jobs");
  eq("...the title and company told apart, even on one line", await blank.panel.evaluate(() => Panel.profile().jobs.map((j) => j.title + " @ " + j.company).join("; ")), "Program Manager @ Globex; Data Analyst @ Initech");
  eq("...with each job from it", await blank.panel.locator('#setupCard [data-entry="job"]').count(), 2);
  await blank.panel.screenshot({ path: join(RESULTS, "setup-3-jobs.png"), fullPage: true });
  await blank.panel.locator("#addWork").click();
  check("adding a job stays in the guide", (await step()) === "jobs" && (await blank.panel.locator('#setupCard [data-entry="job"]').count()) === 3);
  await blank.panel.reload();
  await blank.panel.waitForFunction(() => window.Panel && Panel.profile().jobs.length === 3);
  await blank.panel.locator("#tabInfo").click();
  await blank.panel.waitForSelector("#setupCard");
  eq("closing the panel partway keeps your place", await step(), "jobs");
  await blank.panel.locator('#setupCard [data-entry="job"] .danger').last().click();
  await next();
  eq("then skills and education", await step(), "skills");
  check("...with the skills it found", (await blank.panel.inputValue('[data-info="texts.skills"]')).includes("Tableau"));
  await next();
  eq("then the usual questions", await step(), "questions");
  await blank.panel.locator('[data-answer="workAuth"]').selectOption("yes");
  await next();
  eq("then what you're looking for", await step(), "prefs");
  await next();
  const last = await blank.panel.locator("#setupCard").textContent();
  check("it ends on what's ready and what isn't", (await step()) === "done" && last.includes("Almost there") && (await blank.panel.locator("[data-fix]").count()) === 2, last);
  await blank.panel.screenshot({ path: join(RESULTS, "setup-7-done.png"), fullPage: true });
  await blank.panel.locator('[data-fix="questions"]').click();
  eq("...and Add goes to the step", await step(), "questions");
  await blank.panel.locator("#setupClose").click();
  await blank.panel.waitForSelector("#setupReopen");
  check("finishing later shows all of My info, and the way back", (await blank.panel.locator("#setupReopen").textContent()).includes("3 of 5 ready"), await blank.panel.locator("#setupReopen").textContent());
  await blank.panel.locator("#openSetup").click();
  eq("...which picks up at the first thing missing", await step(), "questions");
  await blank.panel.locator("#setupClose").click();
  await blank.panel.locator("#eraseInfo").click();
  await blank.panel.waitForFunction(() => Panel.profile().jobs.length === 0);

  section("Autofill: importing");
  await blank.panel.locator("#importResume").click();
  await blank.panel.waitForFunction(() => document.getElementById("infoStatus").textContent.startsWith("Added"));
  eq("importing the resume adds its jobs", await blank.panel.evaluate(() => Panel.profile().jobs.length), 2);
  eq("...and splits the name", await blank.panel.evaluate(() => Panel.profile().basics.lastName), "Example Fake");
  eq("...and converts its dates", await blank.panel.evaluate(() => Panel.profile().jobs[1].start), "2019-03");
  check("...and knows a current job", await blank.panel.evaluate(() => Panel.profile().jobs[0].current === true));
  check("...and says what still needs adding", (await blank.panel.locator("#infoStatus").textContent()).includes("email and phone"));
  await blank.panel.locator("#importResume").click();
  await blank.panel.waitForFunction(() => document.getElementById("infoStatus").textContent.startsWith("Added 0"));
  eq("importing again adds nothing twice", await blank.panel.evaluate(() => Panel.profile().jobs.length), 2);

  // Slower than a save, so saves land while you're still typing
  await blank.panel.locator('[data-info="basics.email"]').pressSequentially("testa@example.com", { delay: 90 });
  await blank.panel.locator('[data-info="basics.firstName"]').fill("Testa");
  await blank.panel.locator('details[data-part="links"] summary').click();
  await blank.panel.locator('[data-info="basics.portfolio"]').fill("https://testa.example");
  await blank.panel.locator('details[data-part="self"] summary').click();
  await blank.panel.locator('[data-answer="veteran"]').selectOption("no");
  await blank.panel.waitForTimeout(300);
  await blank.panel.screenshot({ path: join(RESULTS, "panel-info.png"), fullPage: true });
  const stored = await saved();
  eq("your edits save as you type", stored.basics.email, "testa@example.com");
  eq("self-ID answers save", stored.answers.veteran, "no");
  check("self-ID answers start unset, and nothing is assumed", stored.answers.gender === undefined && stored.answers.race === undefined);
  await blank.panel.reload();
  await blank.panel.waitForFunction(() => window.Panel && Panel.profile().basics.email === "testa@example.com");
  check("they're still there after reopening", true);
  await blank.panel.evaluate(() => { document.querySelector("#tabInfo").click(); });
  await blank.panel.locator('[data-info="basics.street"]').fill("1 Test St");
  await blank.panel.close();
  await blank.form.waitForTimeout(150);
  eq("closing right after typing keeps it", (await saved()).basics.street, "1 Test St");
  blank.panel = await context.newPage();
  await closeAll(blank);

  section("Autofill: filling a form");
  const gh = await open("https://job-boards.greenhouse.io/acme/jobs/2");
  check("a known portal needs no setup", await gh.panel.evaluate(() => Panel.state.access === "ok"));
  const before = await gh.form.content();
  check("the page sees none of your info before you click", !before.includes("testa@example.com") && !before.includes("Testa"));
  await startForm(gh.panel);
  await onField(gh.panel, "First Name");
  check("Start goes to the first empty field", true);
  eq("...cleaning the label", await label(gh.panel), "First Name");
  eq("...with your first name on top", await top(gh.panel), "Testa");
  check("...and marks the field on the page", await gh.form.evaluate(() => document.getElementById("first_name").style.outline.includes("solid")));
  await gh.panel.screenshot({ path: join(RESULTS, "panel-field.png") });
  await clickTop(gh.panel);
  await onField(gh.panel, "Last Name");
  eq("a click puts the value in", await gh.form.inputValue("#first_name"), "Testa");
  eq("...in a way a React-style form notices", await gh.form.evaluate(() => window.__state.first), "Testa");
  eq("...and moves on to the next empty field", await label(gh.panel), "Last Name");
  check("...and moves the mark with it", await gh.form.evaluate(() => !document.getElementById("first_name").style.outline && document.getElementById("last_name").style.outline.includes("solid")));

  await gh.panel.locator(".pick.top .pick-main").focus();
  await gh.panel.keyboard.press("Enter");
  await onField(gh.panel, "Email");
  eq("Enter does the same", await gh.form.inputValue("#last_name"), "Example Fake");
  const rowCopy = gh.panel.locator(".pick.top .pick-copy");
  await rowCopy.click();
  await gh.panel.waitForTimeout(100);
  eq("the copy button copies instead", await gh.panel.evaluate(() => navigator.clipboard.readText()), "testa@example.com");
  eq("...without filling", await gh.form.inputValue("#email"), "");
  await clickTop(gh.panel);

  await onField(gh.panel, "Portfolio");
  const fieldNames = await gh.form.evaluate(() => ["pw", "csrf", "resume", "proxy"].map((id) => document.getElementById(id).value));
  check("passwords, hidden fields, file inputs and invisible inputs are skipped", fieldNames.every((v) => v === "" || v === "x") && (await label(gh.panel)) === "Portfolio", fieldNames);
  eq("your portfolio is suggested", await top(gh.panel), "https://testa.example");
  await gh.panel.locator("#nextBtn").click();
  await onField(gh.panel, "Why do you want");
  eq("Next leaves a field alone", await gh.form.inputValue("#q_site"), "");
  check("a company-specific question says nothing fits", (await gh.panel.locator("#suggestions").textContent()).includes("Nothing saved fits"));
  await gh.panel.locator("#backBtn").click();
  await onField(gh.panel, "Portfolio");
  check("Back returns to the last field", true);
  await gh.panel.locator(".search").fill("Globex");
  await gh.panel.waitForSelector("#searchResults .pick");
  check("search finds anything you've saved", (await gh.panel.locator("#searchResults").textContent()).includes("Globex"));
  await gh.panel.locator(".search").fill("");
  await gh.panel.locator("#nextBtn").click();
  await onField(gh.panel, "Why do you want");
  await gh.panel.locator("#nextBtn").click();

  await onField(gh.panel, "legally authorized");
  await gh.panel.waitForFunction(() => Panel.state.field.options.length === 2);
  check("a dropdown's choices are read without you opening it", (await gh.panel.locator("#suggestions").textContent()).includes("This form's choices"));
  eq("...and left closed", await gh.form.getAttribute("#q_auth", "aria-expanded"), "false");
  check("with no saved answer, it doesn't guess", (await gh.panel.locator(".pick.top").count()) === 0);
  await gh.panel.screenshot({ path: join(RESULTS, "panel-choices.png") });
  await gh.panel.locator(".pick-main", { hasText: "Yes" }).click();
  await onField(gh.panel, "Veteran");
  eq("picking a choice fills the dropdown", await gh.form.locator('[data-select] .single-value').first().textContent(), "Yes");
  check("...and offers to remember it", await gh.panel.locator("#rememberNote").isVisible());
  await gh.panel.locator("#rememberYes").click();
  await gh.panel.waitForTimeout(300);
  eq("...as your answer for all forms", (await saved()).answers.workAuth, "yes");

  await gh.panel.waitForFunction(() => Panel.state.field.options.length === 3);
  eq("your saved answer finds this form's wording", await top(gh.panel), "I am not a protected veteran");
  await clickTop(gh.panel);
  await onField(gh.panel, "Gender");
  eq("...and fills it", await gh.form.locator('[data-select] .single-value').nth(1).textContent(), "I am not a protected veteran");
  await gh.panel.waitForFunction(() => Panel.state.field.options.length === 3);
  await gh.panel.locator("#nextBtn").click();
  await gh.panel.waitForSelector("#endCard");
  check("it stops at the end and leaves submitting to you", (await gh.panel.locator("#endCard").textContent()).includes("submit it yourself"));
  check("nothing was submitted", await gh.form.evaluate(() => window.__submitted === false));
  eq("...and the page didn't go anywhere", gh.form.url(), "https://job-boards.greenhouse.io/acme/jobs/2");
  check("the count keeps up", /\d+ of \d+ filled/.test(await gh.panel.locator("#fieldCount").textContent()));

  // Clicking in the page itself
  await gh.form.locator("#first_name").click();
  await onField(gh.panel, "First Name");
  check("clicking a field on the page brings up its suggestions", true);
  const lit = gh.form.locator("#first_name");
  await gh.panel.close();
  await gh.form.waitForFunction(() => !document.getElementById("first_name").style.outline);
  check("closing the panel removes the mark", !(await lit.getAttribute("style") || "").includes("solid"));
  await gh.form.close();

  section("Autofill: other portals' shapes");
  const lv = await open("https://jobs.lever.co/northwind/abc-1/apply");
  await startForm(lv.panel);
  await onField(lv.panel, "Full name");
  eq("Lever: text around a hidden message stays out of the label", await label(lv.panel), "Full name");
  eq("Lever: your full name", await top(lv.panel), "Testa Example Fake");
  await clickTop(lv.panel);
  await onField(lv.panel, "Current location");
  eq("Lever: hidden text in a label is ignored", await label(lv.panel), "Current location");
  await lv.panel.locator("#nextBtn").click();
  await onField(lv.panel, "Current company");
  eq("Lever: current company is your latest job", await top(lv.panel), "Globex");
  await lv.panel.locator("#nextBtn").click();
  await onField(lv.panel, "Pronouns");
  check("Lever: a question labelled far above its options", true);
  await lv.panel.locator(".pick-main", { hasText: "They/them" }).click();
  await lv.form.waitForFunction(() => document.querySelector('input[value="They/them"]').checked);
  eq("Lever: pick-many questions stay put for more picks", await label(lv.panel), "Pronouns");
  // A pick and Next at the same moment: the pick's late update mustn't bring the old question back
  await lv.panel.evaluate(() => { [...document.querySelectorAll(".pick-main")].find((b) => b.textContent.includes("She/her")).click(); document.getElementById("nextBtn").click(); });
  await lv.form.waitForFunction(() => document.querySelector('input[value="She/her"]').checked);
  await onField(lv.panel, "What is your location");
  await lv.panel.waitForTimeout(400);
  check("Lever: the options in a label's select stay out of it", (await label(lv.panel)) === "What is your location?");
  await lv.panel.locator(".pick-main", { hasText: "United States" }).click();
  await onField(lv.panel, "employed by Northwind");
  eq("Lever: a native dropdown fills", await lv.form.inputValue('select[name="where"]'), "United States");
  await lv.panel.locator(".pick-main", { hasText: "No" }).click();
  await onField(lv.panel, "How did you hear");
  check("Lever: a radio fills", await lv.form.evaluate(() => document.querySelector('input[value="No"]').checked));
  // Typing an answer yourself
  await lv.form.locator('input[name="heard"]').fill("A friend");
  await lv.form.locator('input[name="heard"]').press("Tab");
  await lv.panel.waitForSelector("#rememberNote");
  check("an answer you typed can be remembered", (await lv.panel.locator("#rememberNote").textContent()).includes("A friend"));
  await lv.panel.locator("#rememberYes").click();
  await lv.panel.waitForTimeout(300);
  eq("...and goes where it belongs", (await saved()).texts.hearAbout, "A friend");
  await closeAll(lv);

  const ab = await open("https://jobs.ashbyhq.com/globex/xyz/application");
  await startForm(ab.panel);
  await onField(ab.panel, "authorized");
  eq("Ashby: Yes and No buttons get the unlinked question", await label(ab.panel), "Are you authorized to work where the job is located?");
  eq("Ashby: your saved answer", await top(ab.panel), "Yes");
  await clickTop(ab.panel);
  await onField(ab.panel, "Gender");
  check("Ashby: the button is pressed", await ab.form.evaluate(() => document.querySelector("[data-yesno] button").getAttribute("aria-pressed") === "true"));
  eq("Ashby: a description isn't mistaken for the question", await label(ab.panel), "Gender");
  check("Ashby: the hidden checkbox behind the buttons isn't a field", await ab.panel.evaluate(() => Panel.state.frames.get(0).total === 3));
  await closeAll(ab);

  await sw.evaluate(async () => {
    const { profile } = await chrome.storage.local.get("profile");
    profile.saved.push({ q: "Why are you interested in this role?", a: "Because it's interesting." });
    await chrome.storage.local.set({ profile });
  });
  const wd = await open("https://umbrella.wd5.myworkdayjobs.com/External/job/apply");
  await startForm(wd.panel);
  await onField(wd.panel, "Company");
  eq("Workday: the first section offers your first job", await top(wd.panel), "Globex");
  await wd.panel.locator("#nextBtn").click();
  await wd.panel.waitForFunction(() => Panel.state.field.placeholder === "MM");
  eq("Workday: a month box gets the month", await top(wd.panel), "11");
  await clickTop(wd.panel);
  await wd.panel.waitForFunction(() => Panel.state.field.placeholder === "YYYY");
  eq("Workday: a year box gets the year", await top(wd.panel), "2024");
  await clickTop(wd.panel);
  await wd.panel.waitForFunction(() => Panel.state.field.section === "Work Experience 2");
  eq("Workday: section 2 offers your second job first", await top(wd.panel), "Initech");
  await clickTop(wd.panel);
  await onField(wd.panel, "Job Title");
  eq("Workday: the rest of that section follows your pick", await top(wd.panel), "Analyst");
  await clickTop(wd.panel);
  await onField(wd.panel, "School");
  eq("Workday: school", await top(wd.panel), "University of Waterloo, Canada");
  await clickTop(wd.panel);
  await onField(wd.panel, "Degree");
  await wd.panel.waitForFunction(() => Panel.state.field.options.length === 3);
  eq("Workday: a list button's choices are read", await top(wd.panel), "Bachelor's Degree");
  check("...and it closes again", await wd.form.evaluate(() => document.getElementById("d1").getAttribute("aria-expanded") !== "true"));
  await clickTop(wd.panel);
  await onField(wd.panel, "Country");
  eq("Workday: a list button fills", await wd.form.locator("#d1").textContent(), "Bachelor's Degree");
  await closeAll(wd);

  section("Autofill: remembering");
  const learned = await open("https://jobs.lever.co/northwind/abc-1/apply");
  await startForm(learned.panel);
  await onField(learned.panel, "Full name");
  await learned.panel.locator("#nextBtn").click();
  await onField(learned.panel, "Current location");
  await learned.panel.locator("#nextBtn").click();
  await onField(learned.panel, "Current company");
  await learned.panel.locator(".pick-main", { hasText: "Initech" }).click();
  await onField(learned.panel, "Pronouns");
  await learned.form.reload();
  await learned.form.waitForTimeout(150);
  await learned.panel.waitForFunction(() => Panel.state.ports.size > 0);
  await startForm(learned.panel);
  await onField(learned.panel, "Full name");
  await learned.panel.locator("#nextBtn").click();
  await onField(learned.panel, "Current location");
  await learned.panel.locator("#nextBtn").click();
  await onField(learned.panel, "Current company");
  eq("a pick you preferred comes first next time", await top(learned.panel), "Initech");
  await closeAll(learned);

  section("Autofill: filling in one go");
  const all = await open("https://job-boards.greenhouse.io/acme/jobs/2");
  await all.panel.waitForSelector("#fillAll");
  await all.panel.screenshot({ path: join(RESULTS, "panel-start.png") });
  await all.form.fill("#last_name", "Mine");
  await onField(all.panel, "Last Name");
  check("Fill the form is there while you're on a field, too", await all.panel.locator("#fillAllSmall").isVisible());
  await all.panel.locator("#fillAllSmall").click();
  await all.panel.waitForSelector("#doneReview", { timeout: 20000 });
  eq("it fills what it has a clear answer for", await all.form.inputValue("#first_name"), "Testa");
  eq("...so a React-style form notices", await all.form.evaluate(() => window.__state.first), "Testa");
  eq("...including your portfolio", await all.form.inputValue("#q_site"), "https://testa.example");
  const chosen = await all.form.locator("[data-select] .single-value").allTextContents();
  eq("...and dropdowns with a saved answer", chosen.slice(0, 2).join(" | "), "Yes | I am not a protected veteran");
  eq("...but not one you haven't answered", chosen[2], "");
  eq("what you'd already typed is left alone", await all.form.inputValue("#last_name"), "Mine");
  check("passwords and hidden fields stay untouched", (await all.form.inputValue("#pw")) === "" && (await all.form.inputValue("#csrf")) === "x");
  check("nothing is submitted", await all.form.evaluate(() => window.__submitted === false));
  eq("...and the page stays put", all.form.url(), "https://job-boards.greenhouse.io/acme/jobs/2");
  const filledRows = await all.panel.locator("#filledList .rev").allTextContents();
  eq("the review lists what it filled", filledRows.length, 5);
  check("...with each value and where it came from", filledRows.some((t) => t.includes("Email") && t.includes("testa@example.com")), filledRows);
  const leftRows = await all.panel.locator("#leftList .rev").allTextContents();
  check("...and what's left, with why", leftRows.some((t) => t.includes("Why do you want") && t.includes("Nothing saved fits")) && leftRows.some((t) => t.includes("Gender") && t.includes("No saved answer")), leftRows);
  check("what it filled is outlined on the page", await all.form.evaluate(() => document.getElementById("first_name").style.outline.includes("dashed")));
  await all.panel.screenshot({ path: join(RESULTS, "panel-review.png"), fullPage: true });

  await all.panel.locator("#leftList .rev-main", { hasText: "Gender" }).click();
  await onField(all.panel, "Gender");
  check("clicking one opens it, with a way back", await all.panel.locator("#backToReview").isVisible());
  await all.panel.waitForFunction(() => Panel.state.field.options.length === 3);
  await all.panel.locator(".pick-main", { hasText: "Decline To Self Identify" }).click();
  await all.panel.waitForSelector("#reviewCard");
  await all.panel.waitForFunction(() => Panel.state.review.filled.length === 6);
  eq("a pick while reviewing goes back to the list", (await all.form.locator("[data-select] .single-value").allTextContents())[2], "Decline To Self Identify");
  check("...and moves it to the filled list", !(await all.panel.locator("#leftList").textContent()).includes("Gender"));
  await all.panel.locator("#filledList .rev", { hasText: "Email" }).locator(".rev-undo").click();
  await all.panel.waitForFunction(() => document.getElementById("leftList").textContent.includes("You cleared it"));
  eq("Undo empties the field", await all.form.inputValue("#email"), "");
  check("...and drops its outline", await all.form.evaluate(() => !document.getElementById("email").style.outline));
  await all.panel.locator("#filledList .rev-main", { hasText: "First Name" }).click();
  await onField(all.panel, "First Name");
  await all.panel.locator("#backToReview").click();
  await all.panel.waitForSelector("#reviewCard");
  check("Back to review returns to the list", true);
  await all.panel.locator("#doneReview").click();
  await all.panel.waitForSelector("#startCard");
  check("Done removes the outlines", await all.form.evaluate(() => !document.getElementById("first_name").style.outline));
  await closeAll(all);

  await sw.evaluate(async () => {
    const { profile } = await chrome.storage.local.get("profile");
    profile.basics.country = "United States";
    await chrome.storage.local.set({ profile });
  });
  const later = await open("https://jobs.lever.co/northwind/abc-1/apply");
  await later.panel.waitForSelector("#fillAll");
  await later.panel.locator("#fillAll").click();
  await later.panel.waitForSelector("#doneReview", { timeout: 20000 });
  eq("a native dropdown fills in one go", await later.form.inputValue('select[name="where"]'), "United States");
  check("a question that appears after an answer is filled too", await later.form.evaluate(() => document.querySelector('input[name="vet"][value="No"]').checked));
  check("a question with no saved answer is left for you", (await later.panel.locator("#leftList").textContent()).includes("employed by Northwind"));
  await closeAll(later);

  section("Autofill: which job");
  const board = await context.newPage();
  await board.goto("http://127.0.0.1:8765/callback/");
  await board.waitForFunction(() => window.Store && Store.all);
  await board.evaluate(() => Store.init()); // a job added before the board has loaded would be lost
  const tagged = await board.evaluate(() => Store.add({ company: "Northwind", title: "Researcher", url: "https://jobs.lever.co/northwind/abc-1", stage: "saved", notes: "Private note", jd: "Long description" }).tag);
  await sw.evaluate((t) => new Promise((ok, no) => {
    setTimeout(() => no(new Error("the board never sent its jobs")), 15000);
    (function poll() { chrome.storage.local.get("boardJobs").then((r) => ((r.boardJobs || []).some((j) => j.tag === t) ? ok() : setTimeout(poll, 50))); })();
  }), tagged);
  const sent = await sw.evaluate(() => chrome.storage.local.get("boardJobs").then((r) => r.boardJobs));
  const mine = sent.find((j) => j.tag === tagged);
  check("the board tells the extension about a new job", !!mine);
  check("...without notes or the job description", !("notes" in mine) && !("jd" in mine));
  const job = await open("https://jobs.lever.co/northwind/abc-1/apply");
  check("the apply page is matched to the saved posting", (await job.panel.locator("#jobBar").textContent()).includes("Applying to"));
  eq("...and selected", await job.panel.locator("#jobBar select").inputValue(), tagged);
  await startForm(job.panel);
  await onField(job.panel, "Full name");
  const suggestPortfolio = (label) => job.panel.evaluate((l) => Match.suggest({ label: l }, Panel.profile(), { job: Panel.state.jobs.find((j) => j.tag === Panel.state.chosenJob.get(Panel.state.tabId)) || Match.jobForPage(Panel.state.pageUrl, Panel.state.jobs) }).suggestions.map((s) => s.value), label);
  eq("a portfolio question offers that job's tracked link first", (await suggestPortfolio("Portfolio URL"))[0], "https://jkw2lo.github.io/projects/?for=" + tagged);
  check("...then your plain one", (await suggestPortfolio("Portfolio URL")).includes("https://testa.example"));
  await job.panel.locator("#jobBar select").selectOption("");
  await job.panel.waitForFunction(() => !document.getElementById("jobBar").textContent.includes("Applying to"));
  check("you can say it's none of these", (await job.panel.locator("#jobBar").textContent()).includes("Add this job"));
  await closeAll(job);
  const other = await open("https://jobs.lever.co/picky/1/apply");
  check("a different company's form isn't matched", (await other.panel.locator("#jobBar").textContent()).includes("Not matched"));
  await closeAll(other);
  await board.evaluate((t) => Store.remove(Store.all().find((j) => j.tag === t).id), tagged);
  await board.close();

  const adding = await open("https://job-boards.greenhouse.io/acme/jobs/2");
  const boardOpens = context.waitForEvent("page");
  await adding.panel.locator("#addJob").click();
  const review = await boardOpens;
  await review.waitForSelector("#jobDialog[open]");
  eq("Add this job opens the board with the page's address", await review.locator('#jobForm [name="url"]').inputValue(), "https://job-boards.greenhouse.io/acme/jobs/2");
  await review.close();
  await closeAll(adding);

  section("Autofill: when a field won't cooperate");
  const picky = await open("https://jobs.lever.co/picky/1/apply");
  await startForm(picky.panel);
  await onField(picky.panel, "School");
  await picky.panel.waitForFunction(() => Panel.state.field.options.length === 2);
  eq("a value that isn't one of the choices isn't offered as if it were", await picky.panel.locator(".pick.top").count(), 0);
  await picky.panel.locator(".search").fill("Waterloo");
  await picky.panel.waitForSelector("#searchResults .pick");
  await picky.panel.locator("#searchResults .pick-main").first().click();
  await picky.panel.waitForSelector(".note.warn", { timeout: 6000 });
  check("forcing one explains and copies it instead", (await picky.panel.locator(".note.warn").textContent()).includes("clipboard"));
  eq("...with the value ready to paste", await picky.panel.evaluate(() => navigator.clipboard.readText()), "University of Waterloo, Canada");
  eq("...and the field left as it was", await picky.form.evaluate(() => document.getElementById("q_school").value), "");
  await picky.panel.locator("#nextBtn").click();
  await onField(picky.panel, "Email");
  await clickTop(picky.panel);
  await picky.panel.waitForSelector(".note.warn");
  check("a field that refuses a value gets the same help", (await picky.panel.locator(".note.warn").textContent()).includes("paste"));
  await closeAll(picky);

  const hostile = await open("https://jobs.lever.co/hostile/1/apply");
  await startForm(hostile.panel);
  await hostile.panel.waitForSelector("#fieldLabel");
  check("page text shows as text", (await label(hostile.panel)).includes("<img"));
  await hostile.panel.locator("#nextBtn").click();
  await hostile.panel.waitForFunction(() => Panel.state.field && Panel.state.field.type === "select");
  await hostile.panel.waitForTimeout(100);
  check("...in options too", (await hostile.panel.locator("#suggestions").textContent()).includes("<img"));
  eq("...and creates no elements", await hostile.panel.locator("#fillView img").count(), 0);
  check("...and runs nothing", await hostile.panel.evaluate(() => !window.__pwned));
  await closeAll(hostile);

  section("Fit: the report card");
  await sw.evaluate(async () => {
    const { profile } = await chrome.storage.local.get("profile");
    profile.prefs = { payMin: "140000", payMax: "170000", currency: "USD", styles: { remote: true, hybrid: true, onsite: false }, places: "New York" };
    profile.jobs[0].description = "• Built SQL and Python pipelines behind the company's sales dashboards";
    await chrome.storage.local.set({ profile });
  });
  const claudeCalls = [];
  let claudeReply = null;
  await context.route("https://api.anthropic.com/**", async (r) => {
    claudeCalls.push({ headers: r.request().headers(), body: JSON.parse(r.request().postData() || "{}") });
    const reply = (typeof claudeReply === "function" ? claudeReply(claudeCalls.at(-1).body) : claudeReply) || { status: 500, body: {} };
    await r.fulfill({ status: reply.status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(reply.body) });
  });
  const post = await open("https://job-boards.greenhouse.io/acme/jobs/9");
  await post.panel.waitForSelector("#reportCard", { timeout: 8000 });
  check("a posting with no form opens on its report card", await post.panel.evaluate(() => Panel.state.view === "fit"));
  const score = await post.panel.locator("#fitScore").textContent();
  check("it gives a fit score", /^\d+%$/.test(score), score);
  check("...and a callback chance", ["Low", "Medium", "High"].includes(await post.panel.locator("#callbackChance").textContent()));
  const reportText = await post.panel.locator("#reportCard").textContent();
  check("pay is placed against your range", reportText.includes("$150k–$180k") && reportText.includes("In your range"), reportText);
  check("remote work matches your styles", reportText.includes("Remote suits you"));
  check("the years asked are compared with yours", reportText.includes("Asks 15+ years"));
  check("it says the estimate is built-in", reportText.includes("Built-in estimate"));
  const gapsText = await post.panel.locator("#gapLines").textContent();
  check("missing experience is listed as a gap", gapsText.includes("Kubernetes") && gapsText.includes("15+ years"), gapsText);
  check("matching experience is listed as a fit", (await post.panel.locator("#fitLines").textContent()).includes("SQL and Python"));
  check("...quoting the part of your history that shows it", (await post.panel.locator("#fitLines .line-proof").first().textContent()).includes("Built SQL and Python pipelines"));
  check("the role itself is judged too", (await post.panel.locator("#roleFit").textContent()).includes("The role itself"));
  check("a job with nothing written about it gets a warning", (await post.panel.locator("#thinHistory").textContent()).includes("One of your jobs says little"));
  await post.panel.evaluate(() => { document.getElementById("fitLines").open = true; });
  check("benefits and legal text aren't judged", !(await post.panel.locator("#linesCard").textContent()).includes("401k"));
  await post.panel.waitForFunction(() => FitPanel.state.marked > 0);
  const marks = await post.form.evaluate(() => Object.fromEntries(["sql", "k8s", "yrs", "deg", "ben"].map((id) => [id, document.getElementById(id).getAttribute("data-callback-fit")])));
  eq("lines are marked on the page", JSON.stringify(marks), JSON.stringify({ sql: "strong", k8s: "gap", yrs: "gap", deg: "strong", ben: null }));
  check("...each with its reason on hover", (await post.form.getAttribute("#k8s", "title")).startsWith("✕ Gap: Not in your saved experience"));
  check("...and a line split by formatting is still found", marks.k8s === "gap");
  await post.panel.screenshot({ path: join(RESULTS, "panel-fit.png"), fullPage: true });
  await post.form.screenshot({ path: join(RESULTS, "page-marked.png") });
  await post.panel.locator("#markToggle").uncheck();
  await post.form.waitForFunction(() => !document.querySelector("[data-callback-fit]"));
  check("marks can be turned off", true);
  await post.panel.locator("#markToggle").check();
  await post.form.waitForFunction(() => document.querySelectorAll("[data-callback-fit]").length > 0);

  section("Fit: headings on a company's own page");
  const own = await open("https://jobs.lever.co/basis/strategist");
  await own.panel.waitForFunction(() => FitPanel.state.marked > 0, null, { timeout: 8000 });
  const kinds = await own.panel.evaluate(() => Object.fromEntries(FitPanel.state.report.lines.map((l) => [l.text.slice(0, 12), l.kind])));
  check("it gives a fit score", /^\d+%$/.test(await own.panel.locator("#fitScore").textContent()));
  eq("a list introduced mid-paragraph is requirements", kinds["15+ years at"], "req");
  eq('"What we look for" is requirements', kinds["Skilled at r"], "req");
  check("company, background and benefits lines aren't judged", kinds["Basis builds"] === "skip" && kinds["Over the las"] === "other" && kinds["Premium medi"] === "skip", kinds);
  eq("pay is found when the job data is only a stub", await own.panel.evaluate(() => FitPanel.state.posting.pay), "$100K–$250K");
  const kindOf = (jd, text) => own.panel.evaluate(([j, t]) => Fit.analyze({ title: "x", company: "", location: "", pay: "", jd: j }, Panel.profile()).lines.find((l) => l.text === t).kind, [jd, text]);
  const ask = "Experience managing enterprise software onboarding";
  eq("a heading with a curly apostrophe is known", await kindOf("About us\nWe make software.\nWhat we\u2019re looking for\n" + ask, ask), "req");
  eq("unknown headings still leave requirement lines", await kindOf("About Acme\nWe make software.\nThe kind of person we want\n" + ask, ask), "req");
  eq("...but not benefits", await kindOf("About Acme\nWe make software.\nBenefits\n" + ask, ask), "skip");
  // Only what the job asks for counts, wherever the rest of the posting puts its other text
  const judged = (company, jd) => own.panel.evaluate(([c, j]) => Fit.analyze({ title: "x", company: c, location: "", pay: "", jd: j }, Panel.profile()).lines.filter((l) => ["req", "pref", "resp"].includes(l.kind)).map((l) => l.text), [company, jd.join("\n")]);
  const real = "Experience with SQL dashboards and stakeholder reporting";
  const only = async (name, company, jd, want = [real]) => eq(name, JSON.stringify(await judged(company, jd)), JSON.stringify(want));
  await only("a long benefits heading ends the requirements", "Ramp", ["Nice-to-Haves", real, "Benefits available to all full-time Ramp employees (global)", "Budget for intra-office travel every year", "Weekly coffee and snack allowance for everyone"]);
  await only("a benefits list with no heading doesn't count", "Acme", ["Requirements", real, "Group medical, dental, and vision coverage", "Parental leave for all new parents", "Budget for travel between our offices"]);
  await only("pay and legal text don't count", "Acme", ["Requirements", real, "The annual compensation range for this role is listed below.", "We will consider qualified applicants with arrest and conviction records."]);
  await only("lines about the company don't count", "Acme", ["Requirements", real, "Acme is a fast-growing company with customers in forty countries.", "At Acme, one of the values is to grow as people.", "We believe in hiring smart, curious people from everywhere."]);
  const hr = "Experience administering 401(k), medical and dental benefits";
  await only("...but a job about benefits still asks for them", "Acme", ["Requirements", hr, real], [hr, real]);
  await only("headings with emoji and trailing dots are known", "Acme", ["About us", "We make software for people everywhere.", "\u2705 You have...", real]);
  await closeAll(own);

  section("Fit: visa sponsorship");
  const vs = await open("https://jobs.lever.co/basis/strategist");
  await vs.panel.evaluate(() => Panel.showView("fit"));
  await vs.panel.waitForSelector("#sponsorFlag", { timeout: 8000 });
  const flag = await vs.panel.locator("#reportCard #sponsorFlag").textContent();
  check("a posting that won't sponsor is flagged, in its own words", flag.includes("DOES NOT SPONSOR") && flag.includes("unable to provide relocation or visa sponsorship"), flag);
  await vs.panel.locator("#reportCard").screenshot({ path: join(RESULTS, "panel-sponsor.png") });
  const said = {
    no: ["This position requires authorization to work in the United States without employer sponsorship now or in the future.", "Work authorization is required (CPT/OPT is accepted); visa sponsorship is unavailable", "NO VISA and NO RELOCATION SUPPORT",
      "We do not offer sponsorship.", "Acme does not sponsor H-1B visas at this time.", "We\u2019re unable to sponsor or take over sponsorship of an employment visa.", "Applicants must be authorized to work in the U.S. We will not sponsor visas.", "Visa sponsorship: No", "Visa sponsorship\nNot available",
      "Candidates must be authorized to work in the U.S. without the need for current or future visa sponsorship.", "Sponsorship is not available for this role."],
    citizens: ["This position is restricted to US citizens or lawful permanent residents due to legal requirements.", "Must be a U.S. citizen", "U.S. citizenship is required to access classified information."],
    maybe: ["We may not be able to sponsor visas for this role."],
    some: ["We do sponsor visas! However, we aren't able to successfully sponsor visas for every role and every candidate."],
    yes: ["Visa sponsorship: We do sponsor visas!", "Visa sponsorship is available for this role."],
    "": ["We are an equal opportunity employer regardless of race, citizenship or disability.", "You will find executive sponsors and win sponsorship for conferences.", "Not just events: you'll own sponsorship deals.", "Do you now or in the future require visa sponsorship?",
      "If you require visa sponsorship, tell your recruiter.", "Experience with Visa Core rules", "You must be authorized to work in the United States.", "A security clearance is a plus"]
  };
  for (const [want, list] of Object.entries(said)) {
    const got = await vs.panel.evaluate((l) => l.map((t) => (Fit.sponsorship(t) || { state: "" }).state), list);
    eq("wording that means " + (want || "nothing either way"), JSON.stringify(list.filter((_, i) => got[i] !== want)), "[]");
  }
  await closeAll(vs);

  section("Fit: the company");
  const co = await open("https://jobs.lever.co/basis/strategist");
  await co.panel.evaluate(() => Panel.showView("fit"));
  await co.panel.waitForSelector("#companyCard", { timeout: 8000 });
  const card = () => co.panel.locator("#companyCard").textContent();
  check("the card sums up the company from the posting", (await co.panel.locator("#companySummary").textContent()).startsWith("Basis builds agents that do real work"));
  check("...with its category", (await card()).includes("Finance & fintech"), await card());
  check("...and says when the size isn't given", (await card()).includes("Not stated"));
  check("without a key there's no lookup button", !(await co.panel.locator("#lookupCompany").count()));
  const suits = (prefs, size) => co.panel.evaluate(([pr, s]) => {
    const p = JSON.parse(JSON.stringify(Panel.profile())); Object.assign(p.prefs, pr);
    const c = Company.read(FitPanel.state.posting);
    if (s) c.size = { size: Company.SIZES.find((x) => x.key === s), text: "" };
    return Company.match(c, p).level;
  }, [prefs, size]);
  eq("a field you want makes a better match", await suits({ industries: ["Finance & fintech"], sizes: {} }), "Strong");
  eq("a field and size you don't want make a weak one", await suits({ industries: ["Education"], sizes: { startup: false } }, "startup"), "Weak");
  const heads = (t) => co.panel.evaluate((x) => { const s = Company.read({ company: "Acme", jd: x }).size; return s ? s.size.key : ""; }, t);
  eq("a stated headcount gives the size", await heads("About Acme\nAcme is a logistics company with over 2,000 employees around the world."), "large");
  eq("...but customers' headcount doesn't", await heads("About Acme\nAcme helps customers with 500-5000 employees manage all of their freight."), "");
  await co.panel.evaluate(() => chrome.storage.local.set({ settings: { claudeKey: "sk-ant-test-0000", claudeModel: "claude-opus-5-5" } }));
  await co.panel.waitForSelector("#lookupCompany");
  check("the lookup says roughly what it costs", /about \d+¢/.test(await co.panel.locator("#lookupCompany").textContent()));
  const callsBefore = claudeCalls.length;
  const searched = [{ type: "server_tool_use", id: "s1", name: "web_search", input: { query: "Basis" } }, { type: "web_search_tool_result", tool_use_id: "s1", content: [{ type: "web_search_result", url: "https://news.example/basis", title: "Basis raises a round", encrypted_content: "x" }] }];
  claudeReply = (body) => ({ status: 200, body: Object.assign({ id: "m", type: "message", role: "assistant", model: "claude-opus-5-5", usage: { input_tokens: 5000, output_tokens: 500, server_tool_use: { web_search_requests: 1 } } },
    body.messages.length === 1 ? { stop_reason: "pause_turn", content: searched } : { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "report_company", input: {
      found: true, summary: "Basis makes AI agents for accounting firms. <img src=x onerror='window.__pwned=1'>", categories: ["AI", "Finance & fintech"], size: "small", headcount: "About 120 (2026)", stage: "Series B, $100M", founded: "2023", headquarters: "New York, USA",
      reviews: "4.5 of 5 on Glassdoor", recent: "Raised $100M in 2026.", sources: ["https://news.example/basis", "https://made-up.example/", "javascript:alert(1)"] } }] }) });
  await co.panel.locator("#lookupCompany").click();
  await co.panel.waitForSelector("#companyReviews", { timeout: 8000 });
  check("a lookup adds size, funding and reviews", (await card()).includes("About 120 (2026)") && (await card()).includes("Series B, $100M") && (await card()).includes("4.5 of 5 on Glassdoor"), await card());
  eq("...linking only pages the search returned", JSON.stringify(await co.panel.locator("#companySources a").evaluateAll((l) => l.map((a) => a.href))), JSON.stringify(["https://news.example/basis"]));
  check("...and never as HTML", !(await co.panel.locator("#companyCard img").count()) && !(await co.panel.evaluate(() => window.__pwned)));
  eq("a paused search carries on where it stopped", JSON.stringify(claudeCalls.at(-1).body.messages[1]), JSON.stringify({ role: "assistant", content: searched }));
  const sentCo = JSON.stringify(claudeCalls.slice(callsBefore).map((c) => c.body));
  check("it sends nothing about you", sentCo.includes("Basis") && !sentCo.includes("Globex") && !sentCo.includes("Initech") && !sentCo.includes("testa@example.com"));
  const paid = claudeCalls.length;
  await co.panel.locator("#companySources summary").click();
  await co.panel.locator("#companyCard").screenshot({ path: join(RESULTS, "panel-company.png") });
  await co.panel.emulateMedia({ colorScheme: "dark" });
  await co.panel.locator("#companyCard").screenshot({ path: join(RESULTS, "panel-company-dark.png") });
  await co.panel.emulateMedia({ colorScheme: null });
  await co.panel.reload();
  await co.panel.waitForFunction(() => window.Panel && Panel.state.access !== "checking");
  await co.panel.evaluate(() => Panel.showView("fit"));
  await co.panel.waitForSelector("#companyReviews", { timeout: 8000 });
  eq("the lookup is kept, so it isn't paid for twice", claudeCalls.length, paid);
  await co.panel.evaluate(() => Panel.showView("info"));
  await co.panel.evaluate(() => { document.querySelector('details[data-part="prefs"]').open = true; });
  await co.panel.locator('[data-industry="AI"]').check();
  await co.panel.locator('[data-size="enterprise"]').uncheck();
  await co.panel.waitForFunction(() => chrome.storage.local.get("profile").then((r) => (r.profile.prefs.industries || []).includes("AI") && (r.profile.prefs.sizes || {}).enterprise === false));
  check("the sizes and fields you want are saved", true);
  await co.panel.locator('details[data-part="prefs"]').screenshot({ path: join(RESULTS, "panel-prefs.png") });
  claudeReply = null;
  await co.panel.evaluate(() => chrome.storage.local.remove(["settings", "companyCache"]));
  await closeAll(co);

  section("Fit: LinkedIn, signed in");
  const li = await open("https://www.linkedin.com/jobs/search/?currentJobId=1");
  await li.panel.evaluate(() => Panel.showView("fit"));
  await li.panel.waitForFunction(() => FitPanel.state.status === "ready", null, { timeout: 8000 });
  const liLines = () => li.panel.evaluate(() => FitPanel.state.report.lines.map((l) => l.text).join("\n"));
  check("it rates the job", /^\d+%$/.test(await li.panel.locator("#fitScore").textContent()));
  check("...from its description, not the list beside it", (await liLines()).includes("Kubernetes") && !(await liLines()).includes("Data Strategist number"));
  const liCard = await li.panel.locator("#companyCard").textContent();
  check("the company and role come from the job's own header", liCard.includes("Acme Freight") && (await li.panel.locator("#reportCard").textContent()).includes("Senior Data Strategist"), liCard);
  check("...with the size and industry LinkedIn shows", liCard.includes("Large") && liCard.includes("1,001–5,000 people") && liCard.includes("Truck Transportation"), liCard);
  await li.form.evaluate(() => window.pick(2, "<p>Globex runs warehouses in many cities, and this person keeps the numbers straight for all of them, every single day of the week.</p><p>Requirements</p><ul><li>Experience with Snowflake and Python</li><li>Experience running weekly reporting for leaders</li></ul>", 2500));
  await li.panel.waitForFunction(() => FitPanel.state.status === "ready" && FitPanel.state.posting.jd.includes("Snowflake"), null, { timeout: 12000 });
  check("picking another job waits for its description", (await li.panel.evaluate(() => FitPanel.state.url)).includes("currentJobId=2") && !(await liLines()).includes("Kubernetes"));
  const same = (a, b) => li.panel.evaluate(([x, y]) => Match.cleanUrl(x) === Match.cleanUrl(y), [a, b]);
  check("two jobs on LinkedIn's search page are different jobs", !(await same("https://www.linkedin.com/jobs/search/?currentJobId=1", "https://www.linkedin.com/jobs/search/?currentJobId=2")));
  check("...and a job's own page is the same job", await same("https://www.linkedin.com/jobs/search/?currentJobId=45&keywords=x", "https://www.linkedin.com/jobs/view/strategist-at-acme-45/?trk=abc"));
  check("a saved LinkedIn job isn't mistaken for the next one", await li.panel.evaluate(() => {
    const saved = [{ stage: "saved", company: "Acme", url: "https://www.linkedin.com/jobs/search/?currentJobId=1" }];
    return !Match.jobForPage("https://www.linkedin.com/jobs/search/?currentJobId=2", saved) && !!Match.jobForPage("https://www.linkedin.com/jobs/view/1", saved);
  }));
  check("ordinary words in your history don't break the rating", await li.panel.evaluate(() => {
    const p = JSON.parse(JSON.stringify(Panel.profile()));
    p.jobs[0].description = "Maintained client lists, a constructor, keys, values and families";
    return Fit.analyze(FitPanel.state.posting, p).fit != null;
  }));
  await closeAll(li);

  section("Fit: Claude's reading");
  check("without a key, it explains the option", (await post.panel.locator("#claudeCard").textContent()).includes("your own Claude API key"));
  await post.panel.locator("#addKey").click();
  await post.panel.locator('[data-setting="claudeKey"]').fill("sk-ant-test-0000");
  await post.panel.locator('[data-setting="claudeKey"]').press("Tab");
  await post.panel.waitForFunction(() => chrome.storage.local.get("settings").then((r) => r.settings && r.settings.claudeKey === "sk-ant-test-0000"));
  check("the key is kept apart from your info", !JSON.stringify(await saved()).includes("sk-ant-test"));
  await post.panel.locator("#tabFit").click();
  await post.panel.waitForSelector("#runClaude");
  check("the button says roughly what it costs", /about \d+¢/.test(await post.panel.locator("#runClaude").textContent()));
  const lineNo = (t) => post.panel.evaluate((x) => FitPanel.state.report.lines.find((l) => l.text.includes(x)).i, t);
  claudeReply = { status: 200, body: {
    id: "msg_test", type: "message", role: "assistant", model: "claude-opus-5-5", stop_reason: "end_turn",
    usage: { input_tokens: 4000, output_tokens: 3000 },
    content: [{ type: "text", text: JSON.stringify({
      fit: 81, callback: "high", callbackWhy: "Strong on the core stack.", level: 3, technical: 72, summary: "Your SQL and Python work is a direct match. Infrastructure tooling is the gap.",
      lines: [{ i: await lineNo("SQL and Python"), verdict: "strong", note: "Years of SQL and Python at Globex." }, { i: await lineNo("Kubernetes"), verdict: "partial", note: "Shipped services, but no Kubernetes named." }]
    }) }]
  } };
  await post.panel.locator("#runClaude").click();
  await post.panel.waitForFunction(() => FitPanel.state.report && FitPanel.state.report.source === "claude");
  eq("Claude's fit score replaces the estimate", await post.panel.locator("#fitScore").textContent(), "81%");
  check("...with its reasoning and cost shown", (await post.panel.locator("#reportCard").textContent()).includes("Infrastructure tooling is the gap") && (await post.panel.locator("#reportCard").textContent()).includes("Opus 5.5, 8¢"));
  await post.form.waitForFunction(() => document.getElementById("k8s").getAttribute("data-callback-fit") === "partial");
  check("...and its line verdicts replace the marks", true);
  const call = claudeCalls.at(-1), readings = claudeCalls.length;
  check("the request uses the default model and structured output", call.body.model === "claude-opus-5-5" && call.body.output_config.format.type === "json_schema" && call.body.output_config.effort === "medium", call.body.model);
  check("...with refusal fallbacks on", call.body.fallbacks === "default" && call.headers["anthropic-beta"] === "server-side-fallback-2026-07-01");
  check("...and the key and version headers", call.headers["x-api-key"] === "sk-ant-test-0000" && call.headers["anthropic-version"] === "2026-10-21" && call.headers["anthropic-dangerous-direct-browser-access"] === "true");
  const sentText = JSON.stringify(call.body);
  check("it sends your work history", sentText.includes("Globex"));
  check("...but never contact details or self-ID answers", !sentText.includes("testa@example.com") && !/veteran/i.test(sentText) && !sentText.includes("1 Test St"));
  await post.panel.reload();
  await post.panel.waitForFunction(() => window.Panel && Panel.state.access !== "checking");
  await post.panel.locator("#tabFit").click();
  await post.panel.waitForFunction(() => FitPanel.state.report && FitPanel.state.report.source === "claude");
  eq("reopening shows the saved reading without paying again", claudeCalls.length, readings);
  claudeReply = { status: 401, body: { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } } };
  await post.panel.locator("#runClaude").click();
  await post.panel.waitForSelector("#claudeCard .note.warn");
  check("a bad key gets a plain explanation", (await post.panel.locator("#claudeCard").textContent()).includes("didn't accept that API key"));
  await post.panel.close();
  await post.form.waitForFunction(() => !document.querySelector("[data-callback-fit]"));
  check("closing the panel removes the marks", true);
  await post.form.close();
  await sw.evaluate(() => chrome.storage.local.remove("settings"));

  section("Save as Applied");
  const boardJobs = async () => {
    const b = context.pages().find((p) => p.url().startsWith("http://127.0.0.1:8765/callback/"));
    return b ? b.evaluate(() => Store.all().map((j) => ({ id: j.id, company: j.company, title: j.title, stage: j.stage, url: j.url, jd: j.jd, fit: j.fit, history: j.history.length }))) : [];
  };
  const flow = await open("https://jobs.lever.co/northwind/abc-1");
  await sw.evaluate(() => new Promise((ok) => {
    (function poll() { chrome.storage.local.get("postings").then((r) => (r.postings && r.postings["jobs.lever.co/northwind/abc-1"] ? ok() : setTimeout(poll, 50))); })();
  }));
  check("an opened posting is remembered for later", true);
  await flow.form.goto("https://jobs.lever.co/northwind/abc-1/apply");
  await flow.panel.waitForFunction(() => Panel.state.view === "fill" && Panel.formFields() > 0);
  await flow.panel.locator("#fillAll").click();
  await flow.panel.waitForSelector("#doneReview", { timeout: 20000 });
  const quietOpens = context.waitForEvent("page");
  await flow.panel.locator("#saveApplied").click();
  const quietBoard = await quietOpens;
  await flow.panel.waitForFunction(() => { const n = document.getElementById("savedNote"); return n && /Saved to your board/.test(n.textContent); }, null, { timeout: 15000 });
  eq("Save as Applied adds the job straight to the board", (await flow.panel.locator("#savedNote").textContent()).split(".")[0], "Saved to your board as Applied: Northwind, Senior Researcher");
  const boardTabActive = await sw.evaluate(async () => (await chrome.tabs.query({})).find((t) => t.url.startsWith("http://127.0.0.1:8765/callback/")).active);
  check("...in the background, without leaving the form", boardTabActive === false);
  let onBoard = (await boardJobs()).find((j) => j.company === "Northwind");
  check("...as Applied, with no review dialog", onBoard && onBoard.stage === "applied" && !(await quietBoard.locator("#jobDialog[open]").count()), onBoard);
  eq("...using the posting's address, not the form's", onBoard.url, "https://jobs.lever.co/northwind/abc-1");
  check("...with the description from the posting you opened earlier", onBoard.jd.includes("Kubernetes and Terraform"));
  check("...and how it fit", onBoard.fit && typeof onBoard.fit.score === "number" && onBoard.fit.gaps.some((g) => g.includes("Kubernetes")), onBoard.fit);
  await quietBoard.bringToFront();
  check("the card shows the fit", (await quietBoard.locator('[data-stage="applied"]').textContent()).includes(onBoard.fit.score + "% fit"));
  await quietBoard.locator('[data-stage="applied"] .card', { hasText: "Northwind" }).click();
  check("...and the job shows the fit and its gaps", (await quietBoard.locator("#historyLine").textContent()).includes("Fit when you applied: " + onBoard.fit.score + "%"));
  await quietBoard.locator("#jobClose").click();

  await flow.form.goto("https://jobs.lever.co/northwind/abc-1/thanks");
  await flow.panel.waitForSelector("#onBoardCard");
  check("the thank-you page says it's already on your board", (await flow.panel.locator("#onBoardCard").textContent()).includes("Northwind"));
  await flow.panel.evaluate(() => { Panel.state.saving = null; Panel.saveApplied(); });
  await flow.panel.waitForFunction(() => /already on your board/.test((document.getElementById("savedNote") || {}).textContent || ""));
  eq("saving twice doesn't add it twice", (await boardJobs()).filter((j) => j.company === "Northwind").length, 1);
  await closeAll(flow);

  const savedFirst = await quietBoard.evaluate(() => Store.add({ company: "Acme", title: "Senior Data Engineer", url: "https://job-boards.greenhouse.io/acme/jobs/9", stage: "saved" }).id);
  const fitPost = await open("https://job-boards.greenhouse.io/acme/jobs/9");
  await fitPost.panel.waitForSelector("#fitSaveApplied", { timeout: 8000 });
  await fitPost.panel.locator("#fitSaveApplied").click();
  await fitPost.panel.waitForFunction(() => /Moved Acme/.test((document.getElementById("savedNote") || {}).textContent || ""), null, { timeout: 15000 });
  onBoard = (await boardJobs()).find((j) => j.id === savedFirst);
  check("a job you'd onBoard moves to Applied instead", onBoard.stage === "applied" && onBoard.history === 2, onBoard);
  check("...carrying Claude's reading when there is one", onBoard.fit && onBoard.fit.source === "claude" && onBoard.fit.score === 81, onBoard.fit);
  await closeAll(fitPost);
  await quietBoard.evaluate(() => Store.all().forEach((j) => { if (j.company === "Northwind" || j.company === "Acme") Store.remove(j.id); }));
  await quietBoard.close();

  const setBoardPortfolio = (url) => sw.evaluate(async (u) => {
    const { profile } = await chrome.storage.local.get("profile");
    profile.basics.portfolio = u;
    profile.writer = "test";
    await chrome.storage.local.set({ profile });
  }, url);

  section("A link ready before you apply");
  {
  const HOME = "https://jkw2lo.github.io/projects/?for=";
  const linkState = () => sw.evaluate(() => chrome.storage.local.get("links").then((r) => r.links));
  await sw.evaluate(() => chrome.storage.local.set({ boardJobs: [] }));
  const plain = await open("https://job-boards.greenhouse.io/acme/jobs/2");
  check("someone with their own portfolio is never offered it", !(await plain.panel.locator("#myLink").count()) && !(await plain.panel.evaluate(() => Match.items(Panel.profile(), { links: null }).some((i) => /tracked/.test(i.key)))));
  await closeAll(plain);
  await setBoardPortfolio("https://jkw2lo.github.io/projects/");
  const ready = (await linkState()).ready;
  check("an unused link is waiting, with nothing saved yet", /^[a-z2-9]{6}$/.test(ready), ready);
  const app1 = await open("https://job-boards.greenhouse.io/acme/jobs/2");
  await app1.panel.waitForSelector("#myLink");
  check("the panel shows it on a job that isn't on your board", (await app1.panel.locator("#myLink").textContent()).includes(ready + " · ready"), await app1.panel.locator("#myLink").textContent());
  await app1.panel.locator("#fillAll").click();
  await app1.panel.waitForSelector("#doneReview", { timeout: 20000 });
  eq("Fill the form puts it in the portfolio field", await app1.form.inputValue("#q_site"), HOME + ready);
  await app1.panel.waitForFunction(() => /in the form/.test(document.getElementById("myLink").textContent));
  await app1.panel.screenshot({ path: join(RESULTS, "panel-link.png"), fullPage: true });
  await app1.panel.waitForFunction((t) => chrome.storage.local.get("links").then((r) => r.links.ready !== t), ready);
  let links = await linkState();
  check("...and a new one takes its place", links.ready !== ready && links.used[0].tag === ready, links);
  await app1.panel.locator("#filledList .rev", { hasText: "Email" }).locator(".rev-undo").click();
  await app1.panel.waitForFunction(() => document.getElementById("leftList").textContent.includes("You cleared it"));
  check("undoing another field leaves it used", !(await linkState()).used[0].off);
  await app1.panel.locator("#filledList .rev", { hasText: "Portfolio" }).locator(".rev-undo").click();
  await app1.panel.waitForFunction(() => chrome.storage.local.get("links").then((r) => r.links.used[0].off === true));
  check("undoing the link means it wasn't sent", true);
  await app1.panel.locator("#doneReview").click();
  await app1.panel.reload();
  await app1.panel.waitForSelector("#fillAll");
  await app1.panel.locator("#fillAll").click();
  await app1.panel.waitForSelector("#doneReview", { timeout: 20000 });
  eq("the same application gets the same link again", await app1.form.inputValue("#q_site"), HOME + ready);
  await app1.panel.waitForFunction(() => chrome.storage.local.get("links").then((r) => !r.links.used[0].off));

  const app2 = await open("https://job-boards.greenhouse.io/acme/jobs/9");
  await app2.panel.locator("#tabFill").click();
  await app2.panel.waitForSelector("#copyLink");
  const second = (await linkState()).ready;
  await app2.panel.locator("#copyLink").click();
  await app2.panel.waitForFunction(() => /copied/.test(document.getElementById("myLink").textContent));
  eq("the next application gets a different one, to copy", await app2.panel.evaluate(() => navigator.clipboard.readText()), HOME + second);
  check("...not the first one", second !== ready);

  const saveIt = async (x, words) => {
    await x.panel.locator("#saveApplied").click();
    await x.panel.waitForFunction((w) => ((document.getElementById("savedNote") || {}).textContent || "").includes(w), words, { timeout: 15000 });
  };
  const linkBoard = await context.newPage();
  await linkBoard.goto("http://127.0.0.1:8765/callback/");
  await linkBoard.waitForFunction(() => window.Store && Store.isPersistent());
  await linkBoard.evaluate(() => Store.all().forEach((j) => Store.remove(j.id)));
  const jobsNow = () => linkBoard.evaluate(() => Store.all());
  await saveIt(app2, "Saved to your board");
  let row = (await jobsNow()).find((j) => j.url.endsWith("/jobs/9"));
  check("saving puts the job on the board under the link you sent", row && row.tag === second && row.linkCopiedAt > 0 && !row.linkUnused, row);
  await closeAll(app2);
  await sw.evaluate((t) => new Promise((ok) => { (function poll() { chrome.storage.local.get("boardJobs").then((r) => ((r.boardJobs || []).some((j) => j.tag === t) ? ok() : setTimeout(poll, 50))); })(); }), second);
  await app1.panel.waitForFunction(() => Panel.state.jobs.length === 1);
  check("another posting at the same company isn't taken for that job", (await app1.panel.locator("#jobBar").textContent()).includes("Not matched"));
  await saveIt(app1, "Saved to your board");
  row = (await jobsNow()).find((j) => j.url.endsWith("/jobs/2"));
  check("...so it's saved as its own job, with its own link", row && row.tag === ready && (await jobsNow()).length === 2, await jobsNow());
  await closeAll(app1);

  // On the board already, but the form didn't match it: its own link stays, and the sent one counts too
  const ownTag = await linkBoard.evaluate(() => { Store.all().forEach((j) => Store.remove(j.id)); return Store.add({ company: "Northwind", title: "Senior Researcher", url: "https://www.example.com/jobs/77", stage: "saved" }).tag; });
  const app3 = await open("https://jobs.lever.co/northwind/abc-1");
  await app3.panel.locator("#tabFill").click();
  await app3.panel.waitForFunction((t) => Panel.state.jobs.some((j) => j.tag === t), ownTag);
  await app3.panel.locator("#jobBar select").selectOption("");
  const third = (await linkState()).ready;
  await app3.panel.locator("#copyLink").click();
  await app3.panel.waitForFunction(() => /copied/.test(document.getElementById("myLink").textContent));
  await saveIt(app3, "Moved Northwind");
  row = (await jobsNow())[0];
  check("a job already on the board keeps its link and adds the one you sent", row.tag === ownTag && row.sentTags.join() === third && row.stage === "applied" && row.linkCopiedAt > 0, row);
  await closeAll(app3);

  // Applied without it
  await linkBoard.evaluate(() => Store.all().forEach((j) => Store.remove(j.id)));
  const app4 = await open("https://jobs.lever.co/basis/strategist");
  await app4.panel.locator("#tabFill").click();
  await saveIt(app4, "Saved to your board");
  row = (await jobsNow())[0];
  check("it doesn't claim a link went unused while another was sent moments ago", !row.linkUnused, row);
  await linkBoard.evaluate(() => Store.all().forEach((j) => Store.remove(j.id)));
  await sw.evaluate(async () => { const { links: l } = await chrome.storage.local.get("links"); l.used.forEach((u) => { u.at -= 864e5; }); await chrome.storage.local.set({ links: l }); });
  await app4.panel.reload();
  await app4.panel.waitForFunction(() => window.Panel && Panel.state.access !== "checking");
  await app4.panel.locator("#tabFill").click();
  await saveIt(app4, "Saved to your board");
  row = (await jobsNow())[0];
  check("applying without it is remembered", row.linkUnused === true && row.linkCopiedAt === 0, row);
  await closeAll(app4);
  await linkBoard.bringToFront();
  check("...and the card says so", (await linkBoard.locator(".card").textContent()).includes("Link not used"));
  await linkBoard.locator(".card").click();
  check("...with the link put away in the job", (await linkBoard.locator("#linkBody").isHidden()) && (await linkBoard.locator("#linkSection").textContent()).includes("You applied without this job's link."));
  await linkBoard.locator("#jobDialog").screenshot({ path: join(RESULTS, "link-unused.png") });
  await linkBoard.locator("#linkShow").click();
  await linkBoard.locator('[data-copy="home"]').click();
  await linkBoard.waitForFunction(() => Store.all()[0].linkCopiedAt > 0);
  check("you can still show and copy it, and then it counts as used", !(await jobsNow())[0].linkUnused && (await linkBoard.locator("#linkBody").isVisible()));
  await linkBoard.locator("#jobClose").click();

  const keys = await linkBoard.context().newPage();
  await keys.goto(`chrome-extension://${extId}/panel.html?tab=0`);
  const same = (a, b) => keys.evaluate(([x, y]) => Links.keyFor(x) === Links.keyFor(y), [a, b]);
  check("a posting and the steps of its form are one application", await same("https://u.wd5.myworkdayjobs.com/x/job/NYC/Dev_R1", "https://u.wd5.myworkdayjobs.com/x/job/NYC/Dev_R1/apply/applyManually?step=2"));
  check("jobs told apart only by the end of the address are not", !(await same("https://careers.example.com/apply?jobId=1", "https://careers.example.com/apply?jobId=2")));
  check("links are forgotten after 90 days", await keys.evaluate(() => Links.clean({ ready: "abcdef", used: [{ tag: "a", key: "k", at: Date.now() - 91 * 864e5 }, { tag: "b", key: "k", at: Date.now() }] }).used.length === 1));
  const both = await keys.evaluate(async () => {
    const t = (await Links.store()).ready, take = (key, next) => Links.store((s) => Links.use(s, { tag: s.ready, key, at: Date.now(), how: "copied", next }));
    await Promise.all([take("one", "nextaa"), take("two", "nextbb")]);
    const u = (await Links.store()).used;
    return [t, u.find((x) => x.key === "one").tag, u.find((x) => x.key === "two").tag];
  });
  check("two windows at once can't hand out the same link", both[1] !== both[2], both);
  await keys.close();
  await linkBoard.evaluate(() => Store.all().forEach((j) => Store.remove(j.id)));
  await linkBoard.close();
  await setBoardPortfolio("https://testa.example");
  await sw.evaluate(() => chrome.storage.local.set({ links: { ready: "", used: [] } }));
  }

  section("Applications that save themselves");
  {
    const at = "http://127.0.0.1:8765/callback/";
    const mine = await context.newPage();
    await mine.goto(at);
    await mine.waitForFunction(() => window.Store && Store.isPersistent());
    const rows = () => mine.evaluate(() => Store.all());
    const wipe = () => mine.evaluate(() => Store.all().forEach((j) => Store.remove(j.id)));
    await wipe();
    const noteOn = (p, words) => p.waitForFunction((w) => { const n = document.getElementById("callback-note"); return n && n.shadowRoot.textContent.includes(w); }, words, { timeout: 15000 });
    await sw.evaluate(() => chrome.storage.local.remove("postings"));

    // The words sites use, and ones that only sound like it
    const SAID = new Function("return " + /var SAID = (\/.*\/gim);/.exec(readFileSync(join(ROOT, "extension/submit.js"), "utf8"))[1])();
    const yes = ["Thank you for applying.", "Thanks for applying to Figma!", "Your application was successfully submitted.", "Your application has been submitted", "Your application was sent to Acme!", "Application submitted", "We have received your application", "Your application has been received", "Thank you for submitting your application", "You have successfully applied for Analyst", "You\u2019ve applied"];
    const no = ["Your application was not submitted", "Your application could not be submitted", "Please complete your application", "Submit your application by Friday", "We review every application received within a week"];
    eq("it knows how sites say it went through", yes.filter((t) => !t.match(SAID)).join(), "");
    eq("...and what isn't that", no.filter((t) => t.match(SAID)).join(), "");
    const a = await context.newPage();
    await a.goto("https://jobs.lever.co/initrode/r1");
    await a.locator("#go").click();
    await a.waitForURL("**/apply");
    await a.fill("[name=name]", "Testa"); await a.fill("[name=phone]", "555");
    await a.locator("button").click();
    await a.waitForFunction(() => document.getElementById("err").textContent);
    await a.waitForTimeout(1600);
    eq("Apply, and a Submit the site refuses, save nothing", (await rows()).length, 0);
    await a.fill("[name=email]", "testa@example.com");
    await a.locator("button").click();
    await a.waitForURL("**/thanks");
    await noteOn(a, "Saved to your Callback board as Applied");
    let job = (await rows())[0];
    check("once the site confirms, it's on the board as Applied, with the panel closed", job && job.stage === "applied" && job.company === "Initrode" && job.title === "Program Lead", job);
    check("...with the posting's description, not the form's words", job.jd.includes("small manufacturers") && !job.jd.includes("reply within a week"), job.jd.slice(0, 200));
    check("...its address and how it fit", job.url === "https://jobs.lever.co/initrode/r1" && job.fit && job.fit.score >= 0, job);
    check("the board stays in the background", await sw.evaluate(async (u) => (await chrome.tabs.query({ url: u + "*" })).length === 1, at) && a.url().endsWith("/thanks"));
    await a.screenshot({ path: join(RESULTS, "auto-saved.png") });
    await a.evaluate(() => [...document.getElementById("callback-note").shadowRoot.querySelectorAll("button")].find((b) => b.textContent === "Undo").click());
    await a.waitForTimeout(300);
    eq("the page itself can't press Undo", (await rows()).length, 1);
    await a.locator("#callback-note button", { hasText: "Undo" }).click();
    await noteOn(a, "Undone");
    eq("you can, and it's off the board", (await rows()).length, 0);
    await a.reload();
    await a.waitForTimeout(1500);
    eq("reloading the thank-you page doesn't add it again", (await rows()).length, 0);
    await a.close();

    // Saved earlier, sent from a page that swaps its form for a message
    await setBoardPortfolio("https://jkw2lo.github.io/projects/");
    const was = await mine.evaluate(() => Store.add({ company: "Hooli", title: "Analyst", url: "https://job-boards.greenhouse.io/hooli/jobs/5", stage: "saved" }).tag);
    await sw.evaluate((t) => new Promise((ok) => { (function poll() { chrome.storage.local.get("boardJobs").then((r) => ((r.boardJobs || []).some((j) => j.tag === t) ? ok() : setTimeout(poll, 50))); })(); }), was);
    const b = await open("https://job-boards.greenhouse.io/hooli/jobs/5");
    await b.panel.locator("#tabFill").click();
    await b.panel.locator("#fillAll").click();
    await b.panel.waitForSelector("#doneReview", { timeout: 20000 });
    await b.form.bringToFront();
    await b.form.locator("#s").click();
    await noteOn(b.form, "Saved to your Callback board as Applied");
    job = (await rows())[0];
    check("a job you'd saved moves to Applied", (await rows()).length === 1 && job.tag === was && job.stage === "applied", job);
    check("...knowing its link was in the form", job.linkCopiedAt > 0 && !job.linkUnused, job);
    await b.panel.waitForFunction(() => /Moved Hooli/.test((document.getElementById("savedNote") || {}).textContent || ""));
    check("the side panel says so too", true);
    await b.panel.waitForSelector("#onBoardCard");
    check("...and stops saying nothing was submitted", !(await b.panel.locator("#fillView").textContent()).includes("Nothing has been submitted"));
    await b.form.locator("#callback-note button", { hasText: "Undo" }).click();
    await noteOn(b.form, "back under Saved");
    eq("Undo puts it back where it was", (await rows())[0].stage, "saved");
    await closeAll(b);
    await setBoardPortfolio("https://testa.example");
    await wipe();

    const c = await context.newPage();
    const vague = async () => {
      await c.goto("https://jobs.lever.co/vague/v1/apply");
      for (const id of ["a", "b", "c"]) await c.fill("#" + id, "x");
      await c.locator("#s").click();
    };
    await vague();
    await noteOn(c, "Did your application go through?");
    eq("when the site doesn't say, it asks before saving", (await rows()).length, 0);
    await c.screenshot({ path: join(RESULTS, "auto-ask.png") });
    await c.locator("#callback-note button", { hasText: "Yes" }).click();
    await noteOn(c, "Saved to your Callback board");
    eq("...and Yes saves it", (await rows())[0].company, "Vague");
    await wipe();

    const infoPanel = await open("https://job-boards.greenhouse.io/acme/jobs/2");
    await infoPanel.panel.locator("#tabInfo").click();
    await infoPanel.panel.evaluate(() => { document.querySelector('[data-setting="autoSave"]').closest("details").open = true; });
    await infoPanel.panel.locator('[data-setting="autoSave"]').uncheck();
    await infoPanel.panel.waitForFunction(() => chrome.storage.local.get("settings").then((r) => r.settings.autoSave === false));
    await vague();
    await c.waitForTimeout(7500);
    check("turned off, it leaves you alone", !(await c.locator("#callback-note").count()) && (await rows()).length === 0);
    await c.close();
    await sw.evaluate(() => chrome.storage.local.remove("settings"));
    await mine.close();
    const opens = context.waitForEvent("page");
    await infoPanel.panel.locator("#myBoard").click();
    const boardTab = await opens;
    await boardTab.waitForURL(at + "**");
    check("Open my board is at the top of the panel, on every tab", true);
    await infoPanel.panel.bringToFront();
    await infoPanel.panel.locator("#tabFill").click();
    await infoPanel.panel.locator("#myBoard").click();
    await infoPanel.panel.waitForTimeout(400);
    check("...and goes to the board that's already open", await sw.evaluate(async (u) => { const t = await chrome.tabs.query({ url: u + "*" }); return t.length === 1 && t[0].active; }, at));
    await boardTab.close();
    await infoPanel.panel.setViewportSize({ width: 320, height: 700 });
    check("...and fits a narrow panel", await infoPanel.panel.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await infoPanel.panel.setViewportSize({ width: 380, height: 700 });
    await infoPanel.panel.screenshot({ path: join(RESULTS, "panel-top.png") });
    await closeAll(infoPanel);
    const menus = await sw.evaluate(() => new Promise((ok) => chrome.contextMenus.update("board", {}, () => ok(!chrome.runtime.lastError))));
    check("the toolbar icon's right-click menu has it as well", menus);
  }

  section("Autofill: other pages");
  const custom = await open("https://careers.custom.example/apply");
  check("the script isn't on other sites by itself, and the panel can add it where it's allowed", await custom.panel.evaluate(() => Panel.state.access === "ok"));
  await startForm(custom.panel);
  await onField(custom.panel, "Email");
  check("...and it works there", true);
  await closeAll(custom);

  const framed = await open("https://careers.embedded.example/job");
  await framed.panel.waitForSelector("#startBtn");
  await framed.panel.locator("#startBtn").click();
  await onField(framed.panel, "Email");
  await clickTop(framed.panel);
  await framed.panel.waitForFunction(() => Panel.state.atEnd);
  eq("a form embedded in a frame fills", await framed.form.frameLocator("#f").locator("#e").inputValue(), "testa@example.com");
  await closeAll(framed);

  const nothing = await open("https://careers.selected.example/job");
  await nothing.panel.waitForSelector("#noFormCard");
  check("a page with no form says so", true);
  await closeAll(nothing);

  const settings = await context.newPage();
  await settings.goto("chrome://version");
  const stab = await sw.evaluate(async () => (await chrome.tabs.query({})).find((t) => t.url === "chrome://version/")?.id);
  const sp = await context.newPage();
  await sp.goto(`chrome-extension://${extId}/panel.html?tab=${stab}`);
  await sp.waitForFunction(() => window.Panel && Panel.state.access === "blocked");
  check("Chrome's own pages are left alone", true);
  await sp.close();
  await settings.close();

  section("Autofill: turning on a site");
  const site = await open("https://careers.custom.example/apply");
  await site.panel.evaluate(() => { Panel.state.access = "none"; Panel.showView("fill"); });
  await site.panel.locator("#turnOn").click();
  await site.panel.waitForFunction(() => Panel.state.access === "ok");
  const scripts = await sw.evaluate(() => chrome.scripting.getRegisteredContentScripts());
  check("Turn on registers the form script for that site only", scripts.length === 1 && scripts[0].matches[0] === "https://careers.custom.example/*", scripts);
  await site.panel.locator("#tabInfo").click();
  await site.panel.locator('details[data-part="sites"] summary').click();
  await site.panel.locator('details[data-part="sites"] .btn').click();
  await site.panel.waitForFunction(() => !document.querySelector('details[data-part="sites"]'));
  eq("My info can turn it off again", (await sw.evaluate(() => chrome.scripting.getRegisteredContentScripts())).length, 0);

  section("Autofill: your info as a file");
  await site.panel.locator('details[data-part="self"]').waitFor();
  const grab = async (id) => {
    const d = site.panel.waitForEvent("download");
    await site.panel.locator(id).click();
    const file = await d;
    const { readFileSync } = await import("node:fs");
    return { name: file.suggestedFilename(), path: await file.path(), json: JSON.parse(readFileSync(await file.path(), "utf8")) };
  };
  const plain = await grab("#backupInfo");
  eq("a copy downloads", plain.name, "callback-my-info.json");
  check("...and leaves out self-ID answers", plain.json.profile.answers.veteran === undefined && plain.json.profile.answers.workAuth === "yes");
  const whole = await grab("#backupAll");
  eq("...unless you ask for them", whole.json.profile.answers.veteran, "no");
  await site.panel.locator("#eraseInfo").click();
  await site.panel.waitForTimeout(300);
  check("Erase clears everything", (await saved()).basics.email === "" && Object.keys((await saved()).answers).length === 0);
  await site.panel.locator("#backupFile").setInputFiles(whole.path);
  await site.panel.waitForFunction(() => Panel.profile().basics.email === "testa@example.com");
  eq("Restore brings it back", (await saved()).answers.veteran, "no");
  await closeAll(site);

  section("Autofill: opening the panel");
  const opener = await context.newPage();
  await opener.goto("https://careers.custom.example/apply");
  const wired = await sw.evaluate(async () => {
    const opts = await chrome.sidePanel.getOptions({});
    return { path: opts.path, enabled: opts.enabled };
  });
  check("the side panel is set up", wired.path === "panel.html", wired);
  const menu = await sw.evaluate(() => new Promise((ok) => chrome.contextMenus.update("fill", {}, () => ok(!chrome.runtime.lastError))));
  check("the right-click menu has Fill this application", menu);
  await opener.close();
}
