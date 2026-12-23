// The Fit tab's line matching, and reading a pasted resume, on their own: no browser, so it's quick.
//
//   node tests/fit.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
for (const f of ["profile", "concepts", "fit"]) require("../extension/" + f + ".js");
const { Profile, Fit, Concepts } = globalThis;

let passed = 0;
const failures = [];
function check(name, ok, detail) {
  if (ok) { passed++; console.log("  ok   " + name); }
  else { failures.push(name); console.log("  FAIL " + name + (detail !== undefined ? "\n       got: " + JSON.stringify(detail) : "")); }
}
const section = (s) => console.log("\n" + s);

// Someone who rolled out AI tools, after some years in audit analytics. Made up.
const you = Profile.blank();
you.jobs = [
  { title: "AI Program Manager", company: "Globex", start: "2024-01", end: "2025-12", description: "• Led the rollout of ChatGPT to 1,000 people, with onboarding, training and support\n• Wrote the policy for responsible AI use with legal and compliance\n• Collected use cases from executives and built prototypes with agents\n• Cleaned up Python code for a data tool" },
  { title: "Audit Analytics Analyst", company: "Initech", start: "2018-01", end: "2023-12", description: "• Built Tableau dashboards on compliance trends for audit leaders\n• Automated reconciliations and quarterly reporting with Alteryx and SQL" }
];
you.education = [{ school: "Somewhere University", degree: "Bachelor of Commerce", field: "Finance" }];
you.texts.skills = "ChatGPT, Tableau, Alteryx, SQL, Python, UiPath";
const line = (text, title = "Specialist", company = "Acme") => {
  const r = Fit.analyze({ title, company, location: "", pay: "", jd: "Requirements\n• " + text }, you);
  return r.lines[1];
};
const is = (want, list) => list.forEach((t) => { const l = line(t); check(want + ": " + t, l.verdict === want, [l.verdict, l.note]); });

section("Said in other words, it still counts");
is("strong", [
  "Experience leading change management for new technology",
  "Drive user adoption and enablement of generative AI tools",
  "Design and deliver workshops that teach non-technical teams",
  "Track record of process improvement and workflow automation",
  "Turn data into insights and reporting for senior leaders",
  "Help shape our approach to AI ethics and responsible AI"
]);

section("Filler isn't a requirement");
const plain = line("Experience with SQL and dashboards"), padded = line("You'll favor working hands-on alongside colleagues, ideally with useful experience of SQL and dashboards");
check("the same ask, padded out, gets the same verdict", plain.verdict === "strong" && padded.verdict === "strong", [plain, padded]);
check("notes never list filler as missing", !/alongside|favor|useful|hands/i.test(padded.note), padded.note);
check("lines about temperament aren't judged", line("A knack for bringing order to chaos and rolling up your sleeves").verdict === "");

section("One of several is enough");
is("strong", ["Proficiency in SQL, R, or Scala", "Experience with BI tools such as Looker, Tableau or Qlik", "Background in audit, investment banking, or nursing"]);
check("...but two things asked for together both count", line("Experience with SQL and Kubernetes").verdict === "partial", line("Experience with SQL and Kubernetes"));

section("Close is close, not the same");
const looker = line("Experience building in Looker");
check("a tool of the same kind is close, and says what it's close to", ["strong", "partial"].includes(looker.verdict) && /Tableau is close to Looker/.test(looker.note), looker);
check("a passing mention of code doesn't make a software engineer", line("Strong software engineering skills and production backend code").verdict !== "strong", line("Strong software engineering skills and production backend code"));

section("Real gaps stay gaps");
is("gap", ["Experience with Kubernetes and Terraform", "Experience running physical security operations and guard forces", "Closing deals against a sales quota", "Experience in clinical care or nursing", "CISSP or CISM certification", "Fluent in German, spoken and written"]);
check("the company's own product isn't a tool you lack", !/Asana/.test(line("Know Asana inside out and train customers on workflows", "Trainer", "Asana").note));

section("Years");
check("well short is a gap", line("12+ years of experience in audit").verdict === "gap");
check("just short is close, not a gap", line("9+ years of experience in data analysis").verdict === "partial", line("9+ years of experience in data analysis"));
const ai = line("6+ years of experience in change management and AI adoption");
check("years asked for are years of that, not of working", ai.verdict === "partial" && /your jobs show about/.test(ai.note), ai);
check("a degree you have is a fit", line("Bachelor's degree in finance or a related field").verdict === "strong");
check("a higher one than yours is partly there", line("Master's degree in finance").verdict === "partial", line("Master's degree in finance"));

section("The evidence");
const rollout = line("Lead the rollout of AI tools, with training for every team");
check("it quotes the part of your history that counts", rollout.evidence && rollout.evidence.text.includes("rollout of ChatGPT") && rollout.evidence.from === "AI Program Manager, Globex", rollout);
check("...and nothing for a gap", !line("Experience with Kubernetes and Terraform").evidence);

section("Whole jobs land in a sensible order");
const score = (title, jd) => Fit.analyze({ title, company: "Acme", location: "", pay: "", jd: "What you'll do\n" + jd.map((x) => "• " + x).join("\n") }, you).fit;
const own = score("AI Adoption Lead", ["Lead adoption of AI tools across the company", "Run training and workshops for business teams", "Write AI governance policy with compliance", "Report usage metrics to executives", "Strong communication skills"]);
const near = score("Customer Success Manager", ["Own renewals for a book of accounts", "Drive adoption with onboarding and training", "Report account health to executives", "Work with sales on expansion deals", "Strong communication skills"]);
const far = score("Backend Engineer", ["Build distributed systems in Go and Java", "Own production services on Kubernetes", "Write high-quality code and review others'", "Debug incidents across the stack", "Strong communication skills"]);
check("your own kind of job, then a neighboring one, then another trade", own > near + 10 && near > far + 10, { own, near, far });
check("your kind of job scores high, another trade low", own >= 80 && far < 45, { own, far });
const generic = ["Communicate with stakeholders across teams", "Analyze data and report metrics", "Improve processes and documentation", "Manage projects end to end"];
check("a job in another field doesn't pass on generic lines alone", score("Credit Operations Analyst", generic.concat("Review credit files for lending decisions")) < score("Operations Analyst", generic) - 10);
const empty = Profile.blank();
empty.jobs = [{ title: "Nurse", company: "Clinic", start: "2015-01", end: "", current: true, description: "• Cared for oncology patients on a 30-bed ward\n• Trained new nurses" }];
const nurse = Fit.analyze({ title: "Oncology Nurse", company: "Acme", location: "", pay: "", jd: "Requirements\n• 5+ years of nursing experience\n• Experience with oncology patients\n• Oncology certification preferred\n• Precept and train new nurses\n• Working knowledge of Python and SQL" }, empty);
check("it works for other professions too", nurse.lines[2].verdict === "strong" && nurse.lines[5].verdict === "gap" && nurse.fit >= 60, nurse.lines.map((l) => [l.text, l.verdict, l.note]));

section("Languages with ordinary names");
check("Go and R are languages only where they're written as ones", Concepts.find("Java, Go, or Rust").includes("tool Go") && !Concepts.find("Go to market and let it go").includes("tool Go") && Concepts.find("SQL, R, and Python").includes("tool R"));

section("Reading a pasted resume");
const r = Profile.fromText(`Sam O'Neil-Park
sam@example.com • +1 416-555-0199 • Toronto, ON • https://github.com/samop

Summary
Analyst who likes tidy data.

Work Experience
Globex Corporation                                   New York, NY
Senior Data Analyst                                  Jan 2021 - Present
- Built dashboards in Power BI for
  the sales team
- Trained 40 people
Data Analyst                                         2018 - 2020
Initech
- Wrote SQL reports

Side Projects
Trip Planner | Aug 2025 - Sep 2025
- Built a map

Education
York University, B.Sc. in Statistics, 2014 - 2018

Technical Skills
Languages: SQL, Python,
R
Tools: Power BI, Excel`);
check("skills on the heading's own line", Profile.fromText("Skills: SQL, Tableau").skills[0].items.join() === "SQL,Tableau");
check("name, email, phone and links", r.name === "Sam O'Neil-Park" && r.email === "sam@example.com" && r.phone.includes("416-555-0199") && r.links[0].url === "https://github.com/samop", r);
check("where you live", r.location === "Toronto, ON", r.location);
check("each job, with projects left out", r.experience.length === 2, r.experience);
check("title and company the right way round", r.experience[0].role === "Senior Data Analyst" && r.experience[0].org === "Globex Corporation" && r.experience[1].role === "Data Analyst" && r.experience[1].org === "Initech", r.experience);
check("dates, and the job you're in", r.experience[0].start === "Jan 2021" && r.experience[0].end === "Present" && r.experience[1].end === "2020", r.experience);
check("a bullet that wraps stays one bullet", r.experience[0].points.length === 2 && r.experience[0].points[0].endsWith("the sales team"), r.experience[0].points);
check("education", r.education.length === 1 && r.education[0].school === "York University" && /B\.Sc/.test(r.education[0].degree) && r.education[0].end === "2018", r.education);
check("skills, without their group names", r.skills[0].items.join() === "SQL,Python,R,Power BI,Excel", r.skills);
check("a title and company on one line", (({ role, org }) => role + "/" + org)(Profile.fromText("Experience\nProgram Manager, Globex\nNew York, NY | Nov 2024 - Present").experience[0]) === "Program Manager/Globex");
check("nothing is made up from nothing", !Profile.fromText("just some words").experience.length && !Profile.fromText("").email);
const p = Profile.blank();
p.basics.email = "mine@example.com";
Profile.importResume(p, r);
check("importing it keeps what you'd already filled in", p.basics.email === "mine@example.com" && p.jobs[0].start === "2021-01" && p.jobs[0].current);

console.log("\n" + passed + " passed, " + failures.length + " failed");
if (failures.length) { failures.forEach((f) => console.log(" - " + f)); process.exitCode = 1; }
