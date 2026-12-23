/* =========================================================
   Demo: a made-up job hunt for visitors from Jen's portfolio

   The welcome, the walk-through and the banner are js/demo-welcome.js, a copy of the Projects
   site's tools/demo-welcome.js (don't edit it here). This file is only what's Callback's own:
   the sample, how to clear it, and the steps. Every sample job's id starts with "demo", which
   is how clearing finds them and how Sync knows never to send them to an account.
   Nobody here is real: the companies, people and postings are all invented.
   ========================================================= */
window.Demo = (function () {
  "use strict";

  var DAY = 864e5;
  function isDemo(id) { return /^demo/.test(id || ""); }
  function dayFromNow(n) {
    var d = new Date(Date.now() + n * DAY);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function sample() {
    var now = Date.now();
    var list = [
      ["Fernhill Health", "Operations Program Manager", "Remote (US)", "$105,000–$125,000", 71, "medium", [["saved", 1]],
        { notes: "Ask Priya, who used to work there, what the team is like.", jd: "Fernhill runs community clinics. You'll lead the rollout of new scheduling software to 40 clinics, with training for every team." }],
      ["Tidewater Transit", "Service Planning Lead", "Oakland, CA", "$98,000–$118,000", 66, "medium", [["saved", 2]], {}],
      ["Paper Lantern Books", "Operations Manager", "Portland, OR", "$82,000–$95,000", 64, "medium", [["saved", 4]], {}],
      ["Copperline Energy", "Senior Data Engineer", "Denver, CO", "$140,000–$165,000", 31, "low", [["saved", 5]], { notes: "Mostly gaps. Probably skip." }],

      ["Marlowe & Finch", "Program Manager, Client Onboarding", "Chicago, IL", "$100,000–$120,000", 84, "high", [["saved", 9], ["applied", 8]], { followUp: dayFromNow(0), notes: "Follow up with Dana if there's no reply this week." }],
      ["Halcyon Labs", "Implementation Manager", "Remote", "$110,000–$130,000", 79, "high", [["saved", 7], ["applied", 5]], { followUp: dayFromNow(4) }],
      ["Orchard Street Foods", "Business Operations Lead", "Brooklyn, NY", "", 73, "medium", [["applied", 12]], {}],
      ["Bright Harbor Credit Union", "Process Improvement Manager", "Seattle, WA", "$95,000–$112,000", 69, "medium", [["saved", 41], ["applied", 38]], {}],
      ["Kestrel Logistics", "Operations Analyst", "Remote", "$78,000–$90,000", 58, "low", [["applied", 46]], {}],

      ["Willow & Stone", "Senior Program Manager", "New York, NY", "$120,000–$140,000", 86, "high", [["saved", 24], ["applied", 22], ["interviewing", 6]], { followUp: dayFromNow(2), notes: "Second call: walk them through the clinic rollout. Bring the before and after numbers." }],
      ["Northlight Museum", "Visitor Operations Manager", "Boston, MA", "$88,000–$99,000", 76, "medium", [["applied", 28], ["interviewing", 9]], {}],

      ["Juniper Schools Network", "Director of Operations", "Remote (US)", "$125,000", 82, "high", [["saved", 40], ["applied", 37], ["interviewing", 20], ["offer", 1]], { notes: "Reply by Friday. Ask about the start date." }],

      ["Quarry Software", "Project Coordinator", "Austin, TX", "$70,000–$80,000", 62, "low", [["applied", 33], ["closed", 15]], { notes: "Filled internally." }]
    ];
    return list.map(function (r, i) {
      var history = r[6].map(function (h) { return { stage: h[0], at: now - h[1] * DAY }; });
      var last = history[history.length - 1];
      return Object.assign({
        id: "demo" + String(i + 1).padStart(2, "0"), tag: "sample-" + (i + 1), company: r[0], title: r[1], location: r[2], pay: r[3],
        fit: { score: r[4], callback: r[5], source: "built-in", gaps: [], at: last.at },
        resume: last.stage === "saved" ? "" : "Resume, operations", stage: last.stage, history: history, createdAt: history[0].at, updatedAt: last.at
      }, r[7]);
    });
  }

  // showStage picks the column a phone shows
  function start(showStage) {
    if (!window.DemoWelcome) return;
    var card = function (id) { return '[data-job="' + id + '"]'; };
    DemoWelcome.init({
      id: "callback", name: "Callback", accent: "#1d6a50",
      demo: "Someone six weeks into a job hunt: 13 jobs, two interviews and an offer. All made up.",
      fresh: "An empty board. Add a job by hand, or set up the Chrome extension.",
      isEmpty: function () { return !Store.raw().length && Sync.state.status === "out"; },
      loadDemo: function () { Store.merge(sample()); },
      clear: function () { return Store.dropDemo(); },
      stillDemo: function () { return Store.all().some(function (j) { return isDemo(j.id); }); },
      tour: [
        { go: function () { showStage("saved"); }, el: "#board", title: "Your board",
          text: "Every job you're after, from Saved to Offer. Drag a card along as you hear back, or change its stage inside." },
        { go: function () { showStage("saved"); }, el: card("demo01"), title: "How well it fits",
          text: "The extension scores a posting against your experience. This one is a 71% fit; Copperline is 31%, and probably a skip." },
        { go: function () { showStage("applied"); }, el: card("demo05"), title: "Follow-ups",
          text: "Give a job a date and its card reminds you. Marlowe & Finch is due today." },
        { go: function () { showStage("applied"); }, el: "#tidy", title: "A tidy board",
          text: "Two applications have sat for over 30 days, so it offers to archive them. They keep their notes, and search still finds them." },
        { el: "#search", title: "Search everything",
          text: "Company, role, notes and the saved job description, which you keep after the posting comes down." },
        { el: "#menuBtn", title: "The Chrome extension",
          text: "It reads postings, scores them, fills in applications and puts each one here once you've sent it. Download it from this menu." },
        { title: "Over to you", text: "It all works. Open Willow & Stone to see its notes, or move a card along. Start fresh is at the bottom left." }
      ]
    });
  }
  return { start: start, isDemo: isDemo, sample: sample };
})();
