/* How well a job description fits your saved experience.

   Built-in: free and instant. Each line is read for the skills it asks for (concepts.js) and
   compared with the skills your experience shows, quoting the part of it that counts.
   Claude: optional, with your own API key. It reads for meaning, line by line, and its
   verdicts replace the built-in ones. Pay and location always come from the rules here. */
(function (root) {
  "use strict";

  // ---------- words ----------
  var STOP = words("a an and or the of in on at to for with by from as is are be been being this that these those it its our your you we they their them us i me my will would can could should may might must shall do does did have has had not no nor but if than then so such into over under about across within per via etc eg ie e.g i.e also both each any all more most other some own same very just only who whom which what when where why how while");
  var GENERIC = words("build builds building production engineers engineer users user customers customer tool tools improve improving available full-time designed foster program programs partner partnering collaborate collaborating closely cross-functional cross-functionally stakeholder stakeholders experience experienced years year ability able strong strongly excellent exceptional work working worked team teams teammate skills skill knowledge understanding including include includes plus preferred required require requirement requirements responsibilities responsibility role roles position candidate candidates proven track record demonstrated demonstrate familiarity familiar proficiency proficient expertise expert solid deep good great well highly high level levels new across using use used based related relevant similar equivalent field fields environment fast paced help helping make making ensure ensuring support supporting provide providing drive driving deliver delivering minimum qualifications qualification bonus nice ideal ideally someone people company business opportunity opportunities day days week weeks month months time join looking seeking want love passion passionate join");
  // Same thing, said differently: both sides are rewritten to the right-hand words
  var ALIASES = {
    "ml": "machine learning", "ai": "artificial intelligence", "genai": "generative ai", "gen ai": "generative ai",
    "llm": "large language models", "llms": "large language models", "nlp": "natural language processing",
    "bi": "business intelligence", "k8s": "kubernetes", "js": "javascript", "ts": "typescript",
    "postgres": "postgresql", "gcp": "google cloud", "aws": "amazon web services", "pm": "product management",
    "a/b": "ab testing", "a/b testing": "ab testing", "go-to-market": "gtm", "go to market": "gtm", "ci/cd": "continuous integration", "okrs": "okr", "kpis": "kpi"
  };
  var TECH = ["python", "sql", "java", "javascript", "typescript", "react", "node", "golang", "rust", "c++", "c#", "scala", "kotlin", "swift", "ruby", "php", "r",
    "amazon web services", "azure", "google cloud", "kubernetes", "docker", "terraform", "linux", "git", "api", "apis", "rest", "graphql", "microservices", "continuous integration",
    "spark", "airflow", "dbt", "snowflake", "databricks", "bigquery", "redshift", "kafka", "hadoop", "etl", "data pipelines", "data warehouse", "postgresql", "mysql", "mongodb",
    "tableau", "power bi", "looker", "excel", "pandas", "numpy", "pytorch", "tensorflow", "scikit-learn", "machine learning", "deep learning", "large language models",
    "generative ai", "artificial intelligence", "natural language processing", "computer vision", "rag", "embeddings", "statistics", "statistical", "modeling", "algorithms",
    "data science", "ab testing", "experimentation", "backend", "frontend", "full stack", "distributed systems", "infrastructure", "security", "cloud", "devops", "sre"];
  // Everyday words that say nothing about a skill: left out so they can't count as gaps
  var COMMON = words("develop develops developing development deliver delivers evaluate evaluating integrate integrating integration solution solutions enterprise build-out buying buy wide-ranging able about above accept access according account achieve acquire act action active actively activities activity actual add added adding address adjust advance advantage affect after again against ahead aim allow almost along already always among amount another answer anticipate anyone anything apply approach approaches appropriate area areas around arrive ask aspects assess assist assume attend attention available avoid aware away back balance balancing bar based basis become becoming before begin behalf behind believe benefit best better between beyond big billion billions bit bold both bottom breadth break breaking bring broad broader brings bring call care career carry case cases cause center central certain challenge challenges challenging chance change changing check choose clarity clear clearly close closely come comes comfort comfortable coming commit commitment common complete complex comprehensive concept concepts concrete confidence confident connect consider consistent constantly contribute contribution core correct could create creating creative creativity critical curious current currently daily deal decide decisions deep deeply define defining degree deliver depth desire detail detailed details determine different difficult direction discover diverse done down drive driven due during dynamic each early ease easily easy effective effectively efficient effort efforts either else embrace emerging enable enabling encourage end ends energy enjoy enough entire equally especially essential establish even ever every everyone everything evolve evolving exactly example excel exceptional excited exciting exist existing expand expect expected explain explore extend extensive extremely face fact fair far fast feel few find finding first fit flexible focus focused follow following form forward foster free fresh front full fully fun future gain general get getting give given global goal goals going grow growing growth guide hand handle happen hard help here hold huge idea ideas identify impact impactful important improve include individual influence information initial innovative inside insight instead interest interested internal introduce involve involved issue issues itself job join just keep key kind know known large largely last late latest launch lead learn least leave less level life like likely limited line little live long look looking lot love low main maintain major make makes making many matter maximize mean meaningful means measure meet member members mind minimum mission mix model modern moment more move moving much multiple must name natural nature navigate near necessary need needed needs never next nice none normal note nothing number numerous objective offer often once ongoing open order organization organizations others outcome outcomes outside overall own pace part particular particularly party passion past path people perform period person personal perspective pick place plan play plenty plus point positive possible potential power practical practice prefer present pressure pretty previous primary prior proactive proactively problem problems process produce progress project projects promote proud prove provide purpose push put quality question questions quick quickly quite range rapid rapidly rate rather reach read ready real really reason receive recent recognize reduce regular related relevant rely remain repeat require required resolve respond responsible rest result results right rigorous rise risk role run safe same scale second see seek seen select sense serve set setting several shape share short show significant similar simple since single situation size small smart solid solve something sometimes soon sort space speak special specific speed spend stand standard start state stay step still stop strong structure stuff success successful such sure surface take taking talent task tasks term terms thing things think thoughtful thrive through throughout together top toward towards track true trust try turn type types typical understand unique unit unlock until update upon urgency usually value valued values variety various view vision visible want way ways whole wide wider willing win wish without wonderful word works world worth write year yes yet");

  var CODING = /\b(write|writing|ship|shipping)\s+(production\s+)?code\b|\bcoding\b|\bprogramming\b|\bsoftware engineer|\bhands-on (technical|coding|engineering)\b|\bcode reviews?\b/;

  function words(s) { var o = Object.create(null); s.split(/\s+/).forEach(function (w) { if (w) o[w] = true; }); return o; }
  function lower(s) { return String(s == null ? "" : s).toLowerCase(); }
  function clean(s) { return lower(s).replace(/[“”"’']/g, "").replace(/[^a-z0-9+#/.\s-]/g, " ").replace(/\s+/g, " ").trim(); }
  var IRREGULAR = { built: "build", ran: "run", led: "lead", wrote: "write", written: "write", grew: "grow", grown: "grow", drove: "drive", driven: "drive", made: "make", taught: "teach", thought: "think", won: "win" };
  function stem(w) {
    if (IRREGULAR[w]) return IRREGULAR[w];
    if (w.length > 8 && /ations?$/.test(w)) return w.replace(/ations?$/, "");
    if (w.length > 5 && /ing$/.test(w)) return w.slice(0, -3);
    if (w.length > 4 && /ed$/.test(w)) return w.slice(0, -2);
    if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + "y";
    if (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1);
    return w;
  }
  function aliased(text) {
    var t = " " + clean(text) + " ";
    Object.keys(ALIASES).forEach(function (k) {
      t = t.split(" " + k + " ").join(" " + ALIASES[k] + " ");
    });
    return t;
  }
  // The terms in a line worth checking: known multi-word terms first, then single words.
  // Each is compared by its stem; shown keeps a word as written, for notes.
  var shown = Object.create(null);
  function terms(text) {
    var t = aliased(text);
    var found = [];
    TECH.forEach(function (p) {
      if (p.indexOf(" ") < 0) return;
      if (t.indexOf(" " + p + " ") >= 0) { found.push(p); t = t.split(" " + p + " ").join(" "); }
    });
    t.split(/[\s/.,-]+/).forEach(function (w) {
      w = w.replace(/^[.#/]+|[./]+$/g, "");
      if (!w || STOP[w] || GENERIC[w] || COMMON[w] || /^\d+\+?$/.test(w)) return;
      if (w.length < 3 && TECH.indexOf(w) < 0) return;
      var key = stem(w);
      if (!shown[key]) shown[key] = w;
      found.push(key);
    });
    return found.filter(function (w, i) { return found.indexOf(w) === i; });
  }
  // ---------- you ----------
  function monthsBetween(a, b) {
    var x = /^(\d{4})(?:-(\d{2}))?/.exec(a || ""), y = /^(\d{4})(?:-(\d{2}))?/.exec(b || "");
    if (!x || !y) return 0;
    return (+y[1] - +x[1]) * 12 + ((+y[2] || 1) - (+x[2] || 1));
  }
  function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); }
  // Saved years if you gave a number, otherwise your jobs' dates with overlaps counted once
  function yourYears(p) {
    var said = /(\d+(?:\.\d+)?)/.exec((p.texts && p.texts.yearsExp) || "");
    if (said) return +said[1];
    return yearsIn(p.jobs);
  }
  function yearsIn(jobs) {
    var spans = jobs.map(function (j) { return [j.start, j.current || !j.end ? today() : j.end]; })
      .filter(function (s) { return /^\d{4}/.test(s[0] || ""); }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
    var months = 0, endAt = "";
    spans.forEach(function (s) {
      var from = endAt && endAt > s[0] ? endAt : s[0];
      if (s[1] > from) months += monthsBetween(from, s[1]);
      if (s[1] > endAt) endAt = s[1];
    });
    return Math.round(months / 12 * 10) / 10;
  }
  // Your experience in pieces, one per bullet, so a match can point at the one that shows it
  function experienceOf(p) {
    var chunks = [];
    function add(text, from, quote, job) { if (String(text || "").trim()) chunks.push({ text: String(text).trim(), from: from, quote: quote, job: job }); }
    p.jobs.forEach(function (j) {
      var from = [j.title, j.company].filter(Boolean).join(", ");
      add(j.title, from, false, j);
      String(j.description || "").split(/\n+|(?<=[a-z)]\.)\s+(?=[A-Z])/).forEach(function (l) { add(l.replace(/^[\s•\-–*]+/, ""), from, true, j); });
    });
    add(p.texts && p.texts.skills, "your skills", false);
    if (chunks.length && chunks[chunks.length - 1].from === "your skills") chunks[chunks.length - 1].list = true;
    String((p.texts && p.texts.summary) || "").split(/(?<=[a-z)]\.)\s+(?=[A-Z])/).forEach(function (l) { add(l, "your summary", true); });
    p.education.forEach(function (e) { add([e.degree, e.field].filter(Boolean).join(", "), e.school || "your education", false); });
    (p.saved || []).forEach(function (s) { if ((s.a || "").length > 80) add(s.a, "a saved answer", true); });
    var you = Concepts.profileOf(chunks);
    you.words = Object.create(null);
    chunks.forEach(function (c) { terms(c.text).forEach(function (w) { if (!you.words[w]) you.words[w] = c; }); });
    return you;
  }
  function degreeLevel(s) {
    var t = lower(s);
    if (/ph\.?d|doctor/.test(t)) return 4;
    if (/master|m\.?s\.?\b|mba|m\.?eng/.test(t)) return 3;
    if (/bachelor|b\.?s\.?\b|b\.?a\.?\b|undergraduate|b\.?eng|bcomm?|degree/.test(t)) return 2;
    return 0;
  }

  // ---------- the description ----------
  // "role" is a write-up of the job: only its lines about you are duties. It comes before "about".
  var HEADINGS = [
    ["role", /^(about (the|this|your) (role|job|position|opportunity)|(an )?overview of (the|this) role|(role|job|position) (overview|summary|description))\b/],
    ["pref", /^(preferred( qualifications)?|what we value|exceptional candidates|what makes you stand out|(while )?(it's )?not required\b.*\bplus|helpful experience|nice[- ]to[- ]haves?|bonus( points)?|pluses|it('s| is|'d be) (a )?(plus|great|bonus)|extra credit|preferred skills|strong candidates (may|might) also|you might also|ideally you('ll)? also|even better)\b/],
    ["req", /^(requirements?|qualifications?|(minimum|basic|key|core|job|role) (qualifications?|requirements?)|required|if (the below|the following|this) (describes|sounds like) you|we'd love to hear from you if|what we require|what we'd (love|like) to see|non-negotiables|your (expertise|background|experience|skills|qualifications)|must[- ]haves?|what you('ll| will)? (bring|need|have)|who you are|you have|you are|about you|skills|what we('re| are)? look(ing)? for|who we('re| are) looking for|what we need|(ideally,? )?you('ll| will| should)? have|you may be a good fit|you('ll| will)? (be|are)? ?a (great|good) fit|you might thrive|ideal candidate|the ideal candidate|you should|we('d| would) love|we('re| are) looking for)\b/],
    ["resp", /^((core |main |primary )?responsibilities|what you('ll| will)? (do|be doing|achieve|accomplish)|a typical day|the (impact|difference) you('ll| will)? (have|make)|what success looks like|the role|your role|in this role|day[- ]to[- ]day|key responsibilities|what you will do|duties|the job|you will|you'll|what you'll work on|what you'll own|your impact|the opportunity)\b/],
    ["skip", /^(benefits|(our |company |employee )?(benefits|perks)\b|a note (on|about)|referrals?\b|other notices|(united states|canada|united kingdom)$|compliance$|to apply\b|how .{2,30} (supports?|will support)\b|how we('ll| will)? (take care of|support)|what we (believe|do)$|what we're about|what to know before|the community you|learn more|mission$|application (process|instructions|limits)|accommodations?\b|what we offer|compensation|salary|pay|annual salary|about\b|who we are|our (mission|values|culture|team|story|commitment|principles|benefits|tech)|equal (employment )?opportunity|eeo|diversity|how to apply|location|logistics|the team|why join|why (you'll love|work|be a)|life at|how we('re| are) different|come work with us|visa|deadline|role[- ]specific (policy|location)|interview process)\b/]
  ];
  // Legal text, and where the job is (the Location tile covers that)
  var BOILER = /equal opportunity|regardless of (race|age)|reasonable accommodation|e-?verify|privacy (policy|notice)|background check|at[- ]will|\b(is|are) based in\b|\bthis role is (located|based)|\b(days|times) (a|per) week in (the|our) office|\brelocation\b|^\W*location\s*:|^read (more )?about\b/i;
  // What you'd get, what it pays, and how applying works. A line asking for experience with these still counts.
  var OFFER = /\b401\s?\(?k\)?|\b(medical|health|dental|vision|life|disability|travel) (and \w+ )?(insurance|coverage|benefits)\b|\bmedical, dental\b|\b(paid|flexible|unlimited) (time off|pto|vacation|holidays?|parental)\b|\bunlimited pto\b|\b(parental|maternity|paternity) leave\b|\bstipends?\b|\bemployee assistance\b|\b(workplace pension|retirement plan)\b|\bemployee stock purchase\b|\bequity compensation\b|\b(fertility|wellness) (benefits?|hra|stipend)\b|\b(compensation|salary|pay|base pay) (range|band)s?\b|\bcash compensation\b|\bon[- ]target earnings\b|\bcompetitive (salary|compensation|pay|benefits)\b|\bfree (lunch|meals|snacks)\b|\bcommuter benefits?\b/i;
  var PROCESS = /\b(cash|total) compensation\b|\b(compensation|salary|pay|base pay) (range|band)s?\b.*\b(for|is|role)\b|\bon target earnings\b|\bcompensation offered\b|^\W*holding interviews|\bclosed captioning on video|\bcompatible with screen readers\b|\bformat of interviews\b|\bour hiring process\b|\bapplication limits?\b|\bwelcome to apply\b|\bfair chance\b|\b(arrest|criminal) (and|or|record|histor)|\brecruit(ing|ment) (scam|fraud)|\b(being|been|are) referred\b|\bmeets? the minimum requirements\b|\bpreferred qualifications are a bonus\b|\baccommodations? (include|request|during)|\bvisa sponsorship\b|^\W*interview process\b|\breapply\b|\bsubmit up to\b|\bearn commissions?\b|\bsales commission\s*:|\b(protected|veteran) (class|status|characteristic)|\bencourage you to apply\b/i;
  var ASKS = /\b(experience (with|in|of|managing|administering|designing|working|building|leading)|years|proficien|knowledge of|benefits programs?|administer\w*|familiar|expertise|background in|you have|you('ve| have)|looking for|seeking)\b/i;
  // "Acme is on a mission...", "At Acme, we...", "We believe...": about them unless it speaks to you or asks for something
  function aboutThem(text, name) {
    var t = lower(text).replace(/[‘’]/g, "'").replace(/^[^a-z0-9]+/, "");
    if (/\byou(r|rself|'ll|'re|'ve)?\b/.test(t) || ASKS.test(t) || YEARS.test(t)) return false;
    name = lower(name).trim();
    if (name.length > 1 && (t.indexOf("at " + name) === 0 || (t.indexOf(name + " ") === 0 && /^(is|was|are|has|builds?|makes?|helps?|believes?|offers?|provides?|will)\b/.test(t.slice(name.length + 1))))) return true;
    return /^(we|we're|we've|our (mission|company|culture|values|investors|customers|team|products?|platform))\b/.test(t);
  }
  var ABOUT_THEM = /^(about|who we are|our|the team|life at)\b/;
  // "Requirements" or "What you'll bring:" - short, or ending in a colon, never a sentence
  function headingOf(line) {
    var raw = line.replace(/^[•\-–*\s]+/, "").trim();
    // "✅ You have..." and "Come work with us!" are headings too
    var t = lower(raw).replace(/[‘’]/g, "'").replace(/^[^a-z0-9]+/, "").replace(/\s*(\.\.\.|…|[:!])\s*$/, "").trim();
    var colon = /:\s*$/.test(raw);
    if (t.length > 60 || /[.!?]/.test(t) || (!colon && t.split(/\s+/).length > (/^(benefits|perks|how|if|while|what|you may|you might|exceptional)\b/.test(t) ? 9 : 5))) return "";
    for (var i = 0; i < HEADINGS.length; i++) if (HEADINGS[i][1].test(t)) return HEADINGS[i][0];
    return "";
  }
  // A paragraph that ends by introducing a list: "...our platform. Ideally, you will have:"
  function leadIn(line) {
    if (!/:\s*$/.test(line)) return "";
    var last = line.split(/[.!?]\s*(?=[A-Z])/).pop();
    return last === line ? "" : headingOf(last);
  }
  function splitLines(jd) {
    return String(jd || "").split(/\n+/).map(function (l) { return l.replace(/\s+/g, " ").trim(); }).filter(Boolean).slice(0, 240);
  }
  var YEARS = /(\d{1,2})\s*\+?\s*(?:-|–|to)?\s*(?:\d{1,2}\s*)?\+?\s*years?/i;
  var CUES = /\b(experience|proficien|knowledge of|familiar|degree|background in|expertise|track record|fluent|skilled)/i;

  function readLines(jd, p, posting) {
    var lines = judgeLines(jd, p, posting, false);
    // Nothing to judge: the headings weren't ones we know, so an "About us" may have swallowed the rest.
    // Read again, picking out lines that sound like requirements. Benefits and the like stay skipped.
    return lines.some(function (l) { return WEIGHT[l.kind]; }) ? lines : judgeLines(jd, p, posting, true);
  }
  var knownStems = null;
  // Words this job keeps coming back to, or has in its title, that aren't skills we know by name
  // ("merchants", "genomics"). They're its subject, so they count; a word used once doesn't.
  function subjectsOf(lines, posting, company) {
    var count = Object.create(null), title = Object.create(null);
    // "science" is the "sciences" of "life sciences": compare the way terms() does
    if (!knownStems) { knownStems = Object.create(null); Object.keys(Concepts.KNOWN).forEach(function (k) { knownStems[k] = knownStems[stem(k)] = true; }); }
    function unknown(w) { return !company[w] && w.indexOf(" ") < 0 && !/\d/.test(w) && w.length > 3 && !FILLER[w] && !FILLER[shown[w]] && !knownStems[w] && !knownStems[shown[w]]; }
    terms((posting && posting.title) || "").forEach(function (w) { if (unknown(w)) title[w] = true; });
    lines.forEach(function (l) { if (WEIGHT[l.kind]) terms(l.text).forEach(function (w) { if (unknown(w)) count[w] = (count[w] || 0) + 1; }); });
    var out = Object.create(null);
    Object.keys(count).filter(function (w) { return count[w] >= 4 || (title[w] && count[w] >= 2); })
      .sort(function (a, b) { return count[b] - count[a]; }).slice(0, 4).forEach(function (w) { out[w] = shown[w] || w; });
    return out;
  }
  // Words that turn up all over postings without being what the job is about
  var FILLER = words("account accounts engagement engagements capability capabilities motion motions site sites relationship relationships independently directly alongside hands youll youve were weve theyll professional professionals technical technically technology technologies system systems manager management manage managing senior lead leader leaders leadership specialist associate analyst strategist architect director staff principal customers global north south east west americas emea apac amer industry industries segment segments function functions functional audience audiences service services standard standards framework frameworks component components feedback deliverable deliverables expansion optimization optimize optimizing complexity scaling scaled scalable judgment written verbal external culture communities community priority expertise technique techniques methodology methodologies practices platform platforms engineering engineer data tooling digital software model models quality design designing test testing strategic process processes post custom tech layer layers domain domains operator operators metric physical suite product products credible stories story today others hours applied emerging advanced");
  // Names of things we don't know, written as names: CISSP, 3PAO, NetSuite. Not places, regions or everyday acronyms.
  var EVERYDAY = words("us usa uk eu nyc sf la emea apac amer latam noram ceo cfo cto cio coo cao chro vp svp evp avp it pm pms pmo sme smes csm csms qa rfp rfps pr faq okr okrs kpi kpis roi ui ux id na am est pst et pt bs ba ms ma mba phd stem fde fdes si sis svp+ vp+ gdp asap hq tv pc pdf aka eod pto loe b2b b2c smb gtm sla slas mbb b4 iv ii iii lob npi nda");
  function namesIn(text, company) {
    var out = [];
    String(text).replace(/^[\s•\-–*]+/, "").split(/[\s,()/;:]+/).forEach(function (raw) {
      var w = raw.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9+#]+$/g, "").replace(/[’']s$/, "");
      if (!/^[A-Z0-9]*[A-Z][A-Z0-9]{2,}$|^[A-Z][a-z]+[A-Z]\w*$/.test(w)) return;
      var k = w.toLowerCase();
      if (EVERYDAY[k] || company[k] || company[stem(k)] || STOP[k] || GENERIC[k] || COMMON[k] || Concepts.KNOWN[k] || out.indexOf(w) >= 0) return;
      out.push(w);
    });
    var letters = String(text).replace(/[^A-Za-z]/g, "");
    return letters.replace(/[^A-Z]/g, "").length > letters.length / 2 ? [] : out.slice(0, 4); // a line in capitals names nothing
  }
  function lowestDegree(text) {
    var t = lower(text).replace(/[‘’]/g, "'");
    if (/\bbachelor|\bundergraduate degree|\bb\.?[sa]\.?\b(?=[ /,]+(degree|in |or |m\.?s))/.test(t)) return 2;
    if (/\bmaster'?s\b|\bmba\b|\bmaster of\b/.test(t)) return 3;
    if (/\bph\.?d\b|\bdoctorate\b/.test(t)) return 4;
    return /\bdegree (in|or|from|required|preferred)\b|\b(college|university|advanced) degree\b/.test(t) ? 2 : 0;
  }
  var DEGREES = { 2: "a bachelor's", 3: "a master's", 4: "a doctorate" };
  function list(names) { return names.filter(function (n, i) { return names.indexOf(n) === i; }).slice(0, 3).join(", "); }
  function clip(s, n) { return s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, "") + "…"; }

  // One line against your experience
  function judge(text, you, years, level, company, subjects, core) {
    var out = { verdict: "", note: "" };
    var parts = Concepts.asks(text).map(function (unit) {
      var each = unit.ids.map(function (id) { var c = Concepts.cover(id, you); return { id: id, name: Concepts.ALL[id].name, weight: Concepts.ALL[id].weight, credit: c.credit, via: c.via && Concepts.ALL[c.via].name, viaId: c.via, chunk: c.chunk }; })
        .filter(function (e) { return !company[lower(e.name)]; }) // "Asana" on a job at Asana isn't a tool to know
        // Between equals, the tool: "BI tools such as Tableau" is best answered by Tableau
        .sort(function (a, b) { return b.credit - a.credit || !!Concepts.ALL[b.id].tool - !!Concepts.ALL[a.id].tool; });
      // "a software engineer, product manager or AI founder" isn't answered by having used AI
      if (each.length > 1) each = each.filter(function (e) { return e.id !== "ai"; });
      if (!each.length) return { weight: 0 };
      var isTool = function (e) { return Concepts.ALL[e.id].tool; };
      // "GRC platforms such as Vanta or Drata": knowing GRC isn't knowing the platforms
      var part = unit.examples && each.some(isTool) && !isTool(each[0]) ? 0.6 : 1;
      // Any one of these will do; having more of them helps a little
      var mean = each.reduce(function (n, e) { return n + e.credit; }, 0) / each.length;
      return { best: each[0], each: each, weight: Math.max.apply(null, each.map(function (e) { return e.weight * (core[e.id] ? 1.8 : 1); })), credit: part * (each[0].credit * 0.85 + mean * 0.15) };
    });
    // How you work ("communicates well") only ever counts for you: not having written it down isn't a gap
    parts = parts.filter(function (u) { return u.weight > 0 && (u.weight >= 0.5 || u.credit >= 0.5); });
    function word(name, chunk) { parts.push({ best: { name: name, credit: chunk ? 1 : 0, chunk: chunk }, weight: 1.2, credit: chunk ? 1 : 0 }); }
    terms(text).forEach(function (w) { if (subjects[w]) word(subjects[w], you.words[w]); });
    var names = namesIn(text, company);
    if (names.length) {
      var had = names.filter(function (n) { return you.words[stem(n.toLowerCase())]; });
      parts.push({ best: { name: list(had.length ? had : names), credit: had.length ? 1 : 0, chunk: had.length ? you.words[stem(had[0].toLowerCase())] : null }, weight: 1.2, credit: had.length / names.length });
    }

    var total = parts.reduce(function (n, u) { return n + u.weight; }, 0);
    var credit = total ? parts.reduce(function (n, u) { return n + u.weight * u.credit; }, 0) / total : null;
    var hits = parts.filter(function (u) { return u.credit >= 0.35; }).sort(function (a, b) { return b.weight * b.credit - a.weight * a.credit; });
    var gaps = parts.filter(function (u) { return u.credit < 0.35; }).sort(function (a, b) { return b.weight - a.weight; });
    // What you have, what you have something close to, and what's missing, each said as what it is
    var own = hits.filter(function (u) { return u.best.credit >= 0.8 || (!u.best.via && u.best.credit >= 0.5); });
    var near = hits.filter(function (u) { return own.indexOf(u) < 0; });
    var said = [];
    if (own.length) said.push("You have " + list(own.map(function (u) { return u.best.name; })) + ".");
    near.slice(0, own.length ? 1 : 2).forEach(function (u) { said.push(u.best.via ? "Your experience with " + u.best.via + " is close to " + u.best.name + "." : "You've touched on " + u.best.name + "."); });
    var lack = list(gaps.map(function (u) { return u.each && u.each.length > 1 ? u.each.slice(0, 3).map(function (e) { return e.name; }).join(" or ") : u.best.name; }));

    var asked = YEARS.exec(text), degree = lowestDegree(text);
    out.years = asked ? +asked[1] : 0;
    out.weight = Math.min(1, Math.max(total, asked || degree ? 0.8 : 0));
    var short = asked ? +asked[1] - years : 0;
    if (asked && short > Math.max(1, 0.15 * +asked[1])) {
      out.verdict = "gap"; out.credit = 0;
      out.note = "Asks for " + asked[1] + "+ years; you have about " + years + ".";
      return out;
    }
    if (degree) {
      var met = level >= degree;
      if (!asked && (met || !/\bequivalent\b/i.test(text))) {
        out.verdict = met ? "strong" : level ? "partial" : "gap";
        out.credit = met ? 1 : level ? 0.5 : 0;
        out.note = met ? "Your education covers this." : "Asks for " + DEGREES[degree] + " degree" + (level ? "; yours is " + DEGREES[level] + "." : ".");
        return out;
      }
    }
    if (credit == null) {
      if (asked) { out.verdict = short > 0.5 ? "partial" : "strong"; out.credit = short > 0.5 ? 0.6 : 1; out.note = short > 0.5 ? "Asks for " + asked[1] + "+ years; you're close, with about " + years + "." : "You have about " + years + " years."; }
      return out;
    }
    if (credit >= 0.7) { out.verdict = "strong"; out.note = said.join(" "); }
    else if (credit >= 0.35) { out.verdict = "partial"; out.note = (said.join(" ") || "Only loosely related.") + (lack ? " Missing: " + lack + "." : ""); }
    else { out.verdict = "gap"; out.note = "Not in your saved experience: " + (lack || list(parts.map(function (u) { return u.best.name; }))) + "."; }
    out.credit = credit;
    // Years asked for are years of this, not years of working
    var shows = asked && yearsOf(parts, you);
    if (asked && out.verdict !== "gap" && short <= 0.5 && shows != null && shows < +asked[1] * 0.6) {
      out.verdict = "partial"; out.credit = Math.min(credit, 0.55);
      out.note = "Asks for " + asked[1] + "+ years of this; your jobs show about " + shows + ". " + out.note;
    }
    if (short > 0.5 && out.verdict !== "gap") {
      out.verdict = "partial"; out.credit = Math.min(credit, 0.7);
      out.note = "Asks for " + asked[1] + "+ years; you're close, with about " + years + ". " + out.note;
    }
    if (out.verdict !== "gap") out.evidence = evidenceFor(hits, you);
    return out;
  }
  // Years in the jobs that show any of these skills. Unknown (null) when one is only on your skills list.
  function yearsOf(parts, you) {
    var ids = {}, jobs = [], loose = false;
    parts.forEach(function (u) { if (u.weight >= 0.6) (u.each || []).forEach(function (e) { if (e.credit >= 0.5) { ids[e.id] = true; if (e.chunk && e.chunk.job && jobs.indexOf(e.chunk.job) < 0) jobs.push(e.chunk.job); else if (e.chunk && e.chunk.list) loose = true; } }); });
    you.chunks.forEach(function (c) { if (c.ids.some(function (id) { return ids[id]; })) { if (c.list) loose = true; else if (c.job && jobs.indexOf(c.job) < 0) jobs.push(c.job); } });
    return loose || !jobs.length ? null : yearsIn(jobs);
  }
  // The one piece of your experience that shows most of what the line asks. Nothing is better than
  // a quote that misses the point, so it has to show a good part of it.
  function evidenceFor(hits, you) {
    var main = hits.filter(function (u) { return u.weight >= 0.5; });
    var all = main.reduce(function (n, u) { return n + u.weight; }, 0), best = null, most = 0;
    you.chunks.forEach(function (c) {
      if (!c.quote) return;
      var often = 0, shows = main.reduce(function (sum, u) {
        var ids = (u.each || []).filter(function (e) { return e.credit >= 0.35; }).map(function (e) { return e.viaId || e.id; });
        var there = ids.filter(function (id) { return c.ids.indexOf(id) >= 0; });
        there.forEach(function (id) { often += Concepts.times(id, c.text); });
        return sum + (there.length || (!u.each && u.best.chunk === c) ? u.weight : 0);
      }, 0);
      if (shows >= all * 0.4 && shows + often * 0.1 > most) { most = shows + often * 0.1; best = c; }
    });
    return best ? { text: clip(best.text, 150), from: best.from } : null;
  }
  function judgeLines(jd, p, posting, loose) {
    shown = Object.create(null);
    var company = {};
    terms((posting && posting.company) || "").forEach(function (w) { company[w] = true; });
    lower((posting && posting.company) || "").split(/\s+/).forEach(function (w) { company[w] = true; });
    var section = "", offers = 0;
    // First what each line is, then how you do against the ones that ask for something
    var lines = splitLines(jd).map(function (text, i) {
      var head = headingOf(text);
      if (loose && head === "skip" && ABOUT_THEM.test(lower(text))) section = "";
      else if (head) section = head;
      if (head) return { i: i, text: text, kind: "heading", verdict: "", note: "" };
      // "What we'll offer Our package includes...": a heading run into its paragraph
      if (/^\W*what we( will|['’]ll)? offer\b/i.test(text)) section = "skip";
      var kind = section === "role" ? (/\byou(r|rself)?\b/i.test(text) ? "resp" : "") : section;
      section = leadIn(text) || section;
      if (BOILER.test(text) || text.length < 20) kind = "skip";
      if (PROCESS.test(text) || aboutThem(text, posting && posting.company)) kind = "skip";
      // Two benefits in a row is a benefits list, whatever its heading was: skip to the next heading
      if (OFFER.test(text) && !ASKS.test(text)) { kind = "skip"; if (++offers > 1) section = "skip"; }
      else offers = 0;
      if (/^\W*did you know\b|\bwe believe\b/i.test(text) && !/\byou('ll| will)\b/i.test(text)) kind = "skip";
      // Outside a known section, only short or bulleted lines that ask for something
      if (!kind) kind = (CUES.test(text) || YEARS.test(text)) && (/^[•\-–*]/.test(text) || text.length < 220) ? "req" : "other";
      return { i: i, text: text, kind: kind, verdict: "", note: "" };
    });
    var you = experienceOf(p), years = yourYears(p);
    var level = Math.max.apply(null, [0].concat(p.education.map(function (e) { return degreeLevel(e.degree); })));
    var subjects = subjectsOf(lines, posting, company);
    // What the job is about counts for more: the skills in its title, and those most of its lines ask for
    var title = (posting && posting.title) || "", core = Object.create(null), often = Object.create(null);
    var asking = lines.filter(function (l) { return WEIGHT[l.kind]; });
    Concepts.find(title).forEach(function (id) { core[id] = true; });
    asking.forEach(function (l) { Concepts.find(l.text).forEach(function (id) { often[id] = (often[id] || 0) + 1; }); });
    Object.keys(often).forEach(function (id) { if (Concepts.ALL[id].weight >= 0.8 && often[id] >= 4 && often[id] >= asking.length * 0.35) core[id] = true; });
    lines.forEach(function (l) { if (WEIGHT[l.kind]) Object.assign(l, judge(l.text, you, years, level, company, subjects, core)); });
    // The title is judged too: every line can suit you on a job that isn't yours
    lines.role = judge(title, you, years, 0, company, subjects, {});
    return lines;
  }

  // ---------- pay ----------
  function amount(s) {
    var m = /([\d,.]+)\s*([kK])?/.exec(s);
    if (!m) return 0;
    var n = parseFloat(m[1].replace(/,/g, ""));
    return m[2] ? n * 1000 : n;
  }
  function parsePay(text) {
    var t = String(text || "");
    var m = /([$£€])\s?([\d,.]+\s?[kK]?)\s*(?:-|–|—|to)\s*(?:[$£€]|USD|CAD|GBP|EUR)?\s?([\d,.]+\s?[kK]?)(?:\s*(?:\/|per|an?)\s*(hour|hr|year|yr|annum|month))?/i.exec(t);
    var single = !m && /([$£€])\s?([\d,.]+\s?[kK]?)(?:\s*(?:\/|per|an?)\s*(hour|hr|year|yr|annum|month))/i.exec(t);
    if (!m && !single) return null;
    var cur = (m || single)[1];
    var low = amount((m || single)[2]);
    var high = m ? amount(m[3]) : low;
    var per = lower((m ? m[4] : single[3]) || "");
    if (!per && high < 1000) per = "hour";
    var times = /hour|hr/.test(per) ? 2080 : /month/.test(per) ? 12 : 1;
    if (!low || !high) return null;
    return { low: low * times, high: high * times, currency: { "$": "USD", "£": "GBP", "€": "EUR" }[cur], hourly: times === 2080 };
  }
  function payVerdict(pay, prefs) {
    var min = Number(prefs.payMin) || 0, max = Number(prefs.payMax) || 0;
    if (!pay) return { state: "unknown", text: "Not listed" };
    if (!min && !max) return { state: "unknown", text: "Set your range in My info to compare" };
    if (pay.currency && prefs.currency && pay.currency !== prefs.currency) return { state: "unknown", text: "Listed in " + pay.currency + ", your range is " + prefs.currency };
    if (min && pay.high < min) return { state: "bad", text: "Below your range" };
    if (min && pay.low >= min) return { state: "good", text: max && pay.low > max ? "Above your range" : "In your range" };
    return { state: "warn", text: "Overlaps your range: the top end reaches it" };
  }

  // ---------- where ----------
  function styleOf(text) {
    var t = lower(text);
    if (/\bhybrid\b/.test(t)) return "hybrid";
    if (/\b(fully |100% )?remote\b/.test(t) && !/\bnot (a )?remote\b|\bno remote\b/.test(t)) return "remote";
    if (/\bon-?site\b|\bin[- ]office\b|\bin person\b|\bdays (a|per) week in\b/.test(t)) return "onsite";
    return "";
  }
  function placeVerdict(location, jd, prefs) {
    var style = styleOf(location) || styleOf(jd);
    var styles = prefs.styles || {};
    var places = String(prefs.places || "").split(/[,;\n]/).map(function (s) { return lower(s).trim(); }).filter(Boolean);
    var where = lower(location);
    var inPlace = places.some(function (p) { return where.indexOf(p.split(/\s+/)[0]) >= 0; });
    var label = (style ? { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" }[style] : "") + (location && style !== "remote" ? (style ? ", " : "") + location : "");
    if (!label) label = location || "Not stated";
    if (!style && !location) return { state: "unknown", label: label, text: "Not stated" };
    if (style === "remote") return styles.remote === false ? { state: "bad", label: label, text: "You'd rather not be remote" } : { state: "good", label: label, text: "Remote suits you" };
    if (style && styles[style] === false) return { state: "bad", label: label, text: (style === "hybrid" ? "Hybrid" : "On-site") + " isn't one of your work styles" };
    if (!places.length) return { state: "unknown", label: label, text: "Add the places you'd work in My info" };
    return inPlace ? { state: "good", label: label, text: "Where you want to be" } : { state: "bad", label: label, text: "Not one of your places" };
  }

  // ---------- level ----------
  var LEVELS = ["Entry", "Mid", "Senior", "Lead", "Director+"];
  function titleLevel(title) {
    var t = lower(title);
    if (/\b(vp|vice president|chief|head of|director)\b/.test(t)) return 5;
    if (/\b(principal|staff|lead|manager)\b/.test(t)) return 4;
    if (/\b(senior|sr\.?)\b/.test(t)) return 3;
    if (/\b(intern|junior|jr\.?|graduate|entry|associate|assistant)\b/.test(t)) return 1;
    return 2;
  }
  function yearsLevel(y) { return y >= 12 ? 5 : y >= 8 ? 4 : y >= 5 ? 3 : y >= 2 ? 2 : 1; }

  // ---------- together ----------
  var WEIGHT = { req: 1, pref: 0.5, resp: 0.6 };
  var SCORE = { strong: 1, partial: 0.5, gap: 0 };
  function scoreLines(lines) {
    var total = 0, got = 0;
    lines.forEach(function (l) {
      if (!l.verdict || !WEIGHT[l.kind]) return;
      var w = WEIGHT[l.kind] * (l.weight || 1);
      total += w;
      got += w * (l.credit == null ? SCORE[l.verdict] : l.credit);
    });
    // The title counts as much as two requirements
    if (total && lines.role && lines.role.verdict) { total += 2; got += 2 * lines.role.credit; }
    return total ? Math.round(100 * got / total) : null;
  }
  function technicalOf(lines, jd) {
    var counted = lines.filter(function (l) { return l.kind !== "heading" && l.kind !== "skip"; });
    if (!counted.length) return 0;
    var techy = counted.filter(function (l) {
      var t = aliased(l.text);
      return TECH.some(function (w) { return t.indexOf(" " + w + " ") >= 0; });
    }).length;
    var score = Math.min(1, techy / counted.length * 1.25) * 100 + (CODING.test(lower(jd)) ? 15 : 0);
    return Math.round(Math.min(100, score));
  }
  function technicalLabel(n) { return n < 25 ? "Light" : n < 50 ? "Some" : n < 75 ? "Technical" : "Deeply technical"; }
  function callbackOf(fit, levelGap, placeBad, yearsGap) {
    if (fit == null) return null;
    var s = fit - (levelGap >= 2 ? 20 : levelGap === 1 ? 8 : levelGap <= -1 ? 5 : 0) - (placeBad ? 10 : 0) - (yearsGap ? 10 : 0);
    return s >= 75 ? "high" : s >= 55 ? "medium" : "low";
  }

  // posting: { title, company, location, pay, jd, url }
  // Whether the posting says it sponsors visas. Sponsoring also means events and executives, so a
  // sentence only counts when it's clearly about working there.
  var VISA = /\bvisas?\b|\bimmigration\b|\bh-?1-?b\b|\bwork (permit|authori[sz]ation)|\bemployment authori[sz]ation|\bauthori[sz](ed|ation) to work|\bright to work|\b(employer|company|employment)[- ]sponsor/i;
  var SPONSOR = /\bsponsor(s|ed|ing|ship)?\b/i;
  var REFUSES = [
    /\b(no|not|cannot|can't|won't|don't|doesn't|unable|neither|nor|never)\b[^.;]{0,70}\bsponsor(s|ing|ship)?\b/i,
    /\bwithout\b[^.;,]{0,60}\bsponsorship\b/i,
    /\bsponsorship\b[^.;?]{0,60}\b(not|isn't|unavailable|cannot|can't|won't)\b/i,
    /\bsponsorship( is)?( available| offered| provided)?\s*[:\u2013\u2014-]\s*(no|none|not|n\/a)\b/i,
    /\bno visas?\b/i
  ];
  // Plain enough to count even when the sentence doesn't mention visas
  var PLAINLY = /\b(no sponsorship\b(?! (fees?|packages?|experience))|(does not|do not|doesn't|don't|will not|won't|cannot|can't|not able to|unable to) (currently |presently )?((offer|provide) (any )?sponsorship\b|sponsor (candidates|applicants|employees|individuals|anyone))|sponsorship (is )?(not|unavailable)\b( (available|offered|provided))?)/i;
  var NOT_ALWAYS = /\b(every|all|most|certain|some)\b[^.;]{0,30}\b(roles?|positions?|candidates?|applicants?|cases|locations?)\b|\b(may|might) not\b|\bcase[- ]by[- ]case\b|\bguarantee/i;
  var OFFERS = /\b(we|do|does|will|can|happy to|able to) (\w+ )?sponsor\b|\b(offers?|provides?|offering|providing)\b[^.;]{0,40}\bsponsorship\b|\bsponsorship\b[^.;?]{0,25}\b(is |are )?(available|offered|provided|yes)\b/i;
  var CITIZENS = /\b(restricted|limited|only open|open only) to\b[^.;]{0,30}\b(citizens|nationals|(us|united states) persons)\b|\bmust (be|hold)\b[^.;]{0,25}\b(citizens?|citizenship|(us|united states) persons?)\b|\bcitizenship\b( is)? \(?required\b|\b(requires?|required:?) (us|united states) citizenship\b|\b(citizens|green card holders) only\b/i;
  function sponsorship(jd) {
    var text = String(jd || "").replace(/[\u2018\u2019]/g, "'").replace(/\bU\.S\.(A\.)?(?=\s+[A-Z])(?!\s+(Citizen|Person|National|Permanent|Government|Work|Visa))/g, "US.").replace(/\bU\.S\.(A\.)?/g, "US")
      .replace(/^([^\n]{0,20}\bsponsorship)\s*:?[ \t]*\n+(?=\s*(no|not|none|yes|available|unavailable)\b)/gim, "$1: ");
    var found = {};
    text.split(/\n|(?<=[.!?])\s+/).forEach(function (s) {
      s = s.replace(/^[\u2022*\u2013\s-]+/, "").trim();
      if (!s || /\?$/.test(s)) return;
      var state = "";
      if (SPONSOR.test(s) || /\bno visas?\b/i.test(s)) {
        if (PLAINLY.test(s) || (VISA.test(s) && REFUSES.some(function (re) { return re.test(s); }))) state = NOT_ALWAYS.test(s) ? "maybe" : "no";
        else if (VISA.test(s) && OFFERS.test(s) && !/^if\b/i.test(s)) state = NOT_ALWAYS.test(s) ? "maybe" : "yes";
      }
      if (!state && CITIZENS.test(s) && !/regardless|without regard|prefer|discriminat|\bnot (be )?(required|limited|restricted)|a plus/i.test(s)) state = "citizens";
      if (state && !found[state]) found[state] = s.length > 260 ? s.slice(0, 257).trim() + "\u2026" : s;
    });
    var first = ["no", "citizens", "maybe", "yes"].filter(function (k) { return found[k]; })[0];
    if (first === "maybe" && found.yes) return { state: "some", quote: found.yes + " " + found.maybe };
    return first ? { state: first, quote: found[first] } : null;
  }

  function analyze(posting, p) {
    var prefs = p.prefs || {};
    var lines = readLines(posting.jd, p, posting);
    var years = yourYears(p);
    var asked = Math.max.apply(null, [0].concat(lines.map(function (l) { return l.years || 0; })));
    // The title leads; years asked can lift it one step, or set it when the title doesn't say
    var named = titleLevel(posting.title);
    var fromYears = asked ? yearsLevel(asked) : 0;
    var jobLevel = Math.min(5, named === 2 ? Math.max(2, fromYears) : Math.max(named, Math.min(fromYears, named + 1)));
    var latest = p.jobs[0] ? titleLevel(p.jobs[0].title) : 1;
    var youLevel = Math.min(5, Math.max(yearsLevel(years), Math.min(latest, yearsLevel(years) + 1)));
    var fit = scoreLines(lines);
    var place = placeVerdict(posting.location, posting.jd, prefs);
    var pay = parsePay(posting.pay) || parsePay(posting.jd);
    var technical = technicalOf(lines, posting.jd);
    var yearsGap = lines.some(function (l) { return l.verdict === "gap" && l.years; });
    return {
      source: "built-in",
      posting: { title: posting.title, company: posting.company, location: posting.location, url: posting.url },
      lines: lines,
      role: lines.role,
      fit: fit,
      years: { asked: asked, yours: years },
      level: { job: jobLevel, you: youLevel, gap: jobLevel - youLevel },
      technical: technical,
      pay: pay, payVerdict: payVerdict(pay, prefs), prefs: { payMin: Number(prefs.payMin) || 0, payMax: Number(prefs.payMax) || 0 },
      place: place,
      sponsor: sponsorship(posting.jd),
      callback: callbackOf(fit, jobLevel - youLevel, place.state === "bad", yearsGap)
    };
  }

  // ---------- Claude ----------
  var MODELS = {
    "claude-opus-5-5": { name: "Claude Opus 5.5", input: 4, output: 20, fallbacks: true },
    "claude-sonnet-5-5": { name: "Claude Sonnet 5.5", input: 2, output: 10, fallbacks: true },
    "claude-haiku-5-5": { name: "Claude Haiku 5.5", input: 0.1, output: 0.5, fallbacks: false }
  };
  var DEFAULT_MODEL = "claude-opus-5-5";
  // A typical posting: about 5,000 tokens in, 4,000 out once thinking is counted
  function estimate(model) {
    var m = MODELS[model] || MODELS[DEFAULT_MODEL];
    return (5000 * m.input + 4000 * m.output) / 1e6;
  }
  function money(d) { return d < 0.01 ? "under 1¢" : d < 1 ? Math.round(d * 100) + "¢" : "$" + d.toFixed(2); }

  var SCHEMA = {
    type: "object", additionalProperties: false,
    required: ["fit", "callback", "callbackWhy", "level", "technical", "summary", "lines"],
    properties: {
      fit: { type: "integer", description: "0 to 100: how well the candidate's experience covers what the job asks, weighting must-haves most. Judge only requirements, qualifications and responsibilities: company background, benefits, pay and legal text never raise or lower it." },
      callback: { type: "string", enum: ["low", "medium", "high"], description: "Candid chance a recruiter would call back, from fit, seniority and must-haves." },
      callbackWhy: { type: "string", description: "One sentence on the main reason for that callback chance." },
      level: { type: "integer", description: "The job's seniority: 1 entry, 2 mid, 3 senior, 4 lead or manager, 5 director or above." },
      technical: { type: "integer", description: "0 to 100: how hands-on technical the job is. 0 is no technical skill, 100 is deep engineering." },
      summary: { type: "string", description: "Two sentences: the strongest match and the biggest gap." },
      lines: {
        type: "array", description: "One entry per line that states a requirement, qualification or responsibility. Leave out headings, company background, benefits and legal text.",
        items: {
          type: "object", additionalProperties: false, required: ["i", "verdict", "note"],
          properties: {
            i: { type: "integer", description: "The line's number from the list." },
            verdict: { type: "string", enum: ["strong", "partial", "gap"] },
            note: { type: "string", description: "Under 15 words: the evidence from the candidate's history, or what's missing." }
          }
        }
      }
    }
  };
  var SYSTEM = "You compare a job description with one candidate's work history and give a candid, specific read. " +
    "Judge by meaning, not keywords: experience that does the same job under other words counts. " +
    "Call a line a gap only when nothing in the history supports it, and partial when some of it is covered. " +
    "Be honest about stretches; the candidate uses this to decide where to apply. Notes are short and plain.";

  function digest(p) {
    var out = [];
    out.push("Years of experience: about " + yourYears(p));
    p.jobs.forEach(function (j) {
      out.push("\n" + [j.title, j.company].filter(Boolean).join(" at ") + " (" + [j.start || "?", j.current ? "present" : j.end || "?"].join(" to ") + ")" + (j.location ? ", " + j.location : ""));
      if (j.description) out.push(j.description);
    });
    if (p.education.length) {
      out.push("\nEducation:");
      p.education.forEach(function (e) { out.push("- " + [e.degree, e.field, e.school].filter(Boolean).join(", ")); });
    }
    if (p.texts && p.texts.skills) out.push("\nSkills: " + p.texts.skills);
    if (p.texts && p.texts.summary) out.push("\nSummary: " + p.texts.summary);
    return out.join("\n");
  }
  // Sends only work history, education, skills and summary: never contact details or self-ID answers
  // One request to Claude on your key. Errors come back in plain words.
  async function send(body, settings) {
    var headers = {
      "content-type": "application/json",
      "x-api-key": settings.claudeKey,
      "anthropic-version": "2026-10-21",
      "anthropic-dangerous-direct-browser-access": "true"
    };
    if (MODELS[body.model] && MODELS[body.model].fallbacks) { body = Object.assign({ fallbacks: "default" }, body); headers["anthropic-beta"] = "server-side-fallback-2026-07-01"; }
    var res;
    try {
      res = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: headers, body: JSON.stringify(body) });
    } catch (e) {
      throw new Error("Couldn't reach Claude. Check your connection.");
    }
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      var why = data.error && data.error.message;
      if (res.status === 401) throw new Error("Claude didn't accept that API key. Check it in My info.");
      if (res.status === 429) throw new Error("Claude is rate limiting this key. Try again in a minute.");
      throw new Error("Claude returned an error" + (why ? ": " + why : " (" + res.status + ")."));
    }
    return data;
  }
  function costOf(data, model) {
    var used = MODELS[data.model] || MODELS[model];
    return data.usage ? ((data.usage.input_tokens || 0) * used.input + (data.usage.output_tokens || 0) * used.output) / 1e6 : 0;
  }
  async function askClaude(posting, p, settings) {
    var model = MODELS[settings.claudeModel] ? settings.claudeModel : DEFAULT_MODEL;
    var lines = splitLines(posting.jd).map(function (l, i) { return i + ". " + l.slice(0, 500); });
    var text = "<candidate>\n" + digest(p) + "\n</candidate>\n\n<job title=\"" + (posting.title || "").replace(/"/g, "'") + "\" company=\"" + (posting.company || "").replace(/"/g, "'") + "\">\n" + lines.join("\n") + "\n</job>";
    var body = {
      model: model,
      max_tokens: 16000,
      system: SYSTEM,
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      messages: [{ role: "user", content: text }]
    };
    var data = await send(body, settings);
    if (data.stop_reason === "refusal") throw new Error("Claude declined to analyze this posting.");
    if (data.stop_reason === "max_tokens") throw new Error("The analysis ran too long. Try a shorter selection of the description.");
    var block = (data.content || []).filter(function (b) { return b.type === "text"; }).pop();
    var parsed;
    try { parsed = JSON.parse(block.text); } catch (e) { throw new Error("Claude's answer couldn't be read."); }
    return { result: parsed, cost: costOf(data, model), model: data.model || model };
  }
  // Claude's reading in place of the built-in one, keeping pay and location from the rules
  function merge(base, ai) {
    var r = ai.result;
    var byLine = {};
    (Array.isArray(r.lines) ? r.lines : []).forEach(function (l) {
      if (l && typeof l.i === "number" && SCORE[l.verdict] != null) byLine[l.i] = l;
    });
    var lines = base.lines.map(function (l) {
      var x = byLine[l.i];
      if (l.kind === "heading") return l;
      return Object.assign({}, l, { verdict: x ? x.verdict : "", note: x ? String(x.note || "").slice(0, 200) : "", evidence: null, kind: x ? (l.kind === "skip" || l.kind === "other" ? "req" : l.kind) : l.kind });
    });
    var level = Math.max(1, Math.min(5, Math.round(Number(r.level) || base.level.job)));
    return Object.assign({}, base, {
      source: "claude",
      model: ai.model, cost: ai.cost,
      lines: lines,
      role: null,
      fit: Math.max(0, Math.min(100, Math.round(Number(r.fit)))),
      technical: Math.max(0, Math.min(100, Math.round(Number(r.technical)))),
      level: { job: level, you: base.level.you, gap: level - base.level.you },
      callback: ["low", "medium", "high"].indexOf(r.callback) >= 0 ? r.callback : base.callback,
      callbackWhy: String(r.callbackWhy || "").slice(0, 300),
      summary: String(r.summary || "").slice(0, 600)
    });
  }

  root.Fit = {
    analyze: analyze, askClaude: askClaude, send: send, costOf: costOf, merge: merge, parsePay: parsePay, sponsorship: sponsorship, yourYears: yourYears, terms: terms,
    LEVELS: LEVELS, MODELS: MODELS, DEFAULT_MODEL: DEFAULT_MODEL, estimate: estimate, money: money, technicalLabel: technicalLabel, splitLines: splitLines
  };
})(typeof window !== "undefined" ? window : globalThis);
