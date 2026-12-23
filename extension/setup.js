/* The setup guide: a few short steps, inside My info, that fill in what Fill and Fit work from.
   Everything saves as you go, any step can be skipped, and it can be reopened later. */
(function () {
  "use strict";
  var h = Panel.h;
  var view = document.getElementById("infoView");
  var G = { open: false, step: 0, said: "", dismissed: false };

  // What counts as ready, for the guide's last step and the card in My info
  var CHECKS = [
    { step: "about", name: "Contact details", ok: function (p) { return p.basics.firstName && p.basics.email && p.basics.phone; }, why: "Goes on nearly every form" },
    { step: "jobs", name: "Work history, with what you did", ok: function (p) { return p.jobs.length && p.jobs.every(function (j) { return (j.description || "").trim().length > 40; }); }, why: "Fit compares postings with these descriptions" },
    { step: "skills", name: "Skills", ok: function (p) { return (p.texts.skills || "").trim(); }, why: "Tools you don't list show up as gaps" },
    { step: "questions", name: "Work authorization and sponsorship", ok: function (p) { return p.answers.workAuth && p.answers.sponsorship; }, why: "Asked on most forms" },
    { step: "prefs", name: "Pay and places", ok: function (p) { return p.prefs.payMin && p.prefs.places.trim(); }, why: "So Fit can judge pay and location" }
  ];
  function missing(p) { return CHECKS.filter(function (c) { return !c.ok(p); }); }

  function inside(part) { return part.querySelector(".part-body"); } // a My info section, without its fold
  function count(n, one, many) { return n + " " + (n === 1 ? one : many || one + "s"); }

  var STEPS = [
    { id: "resume", title: "Start with your resume", draw: function (p, box) {
      var text = h("textarea", { rows: 9, id: "resumeText", placeholder: "Open your resume, select all, copy, and paste it here", "aria-label": "Your resume's text" });
      var status = h("p", { cls: "status", role: "status", id: "setupStatus" });
      box.append(
        h("p", { cls: "muted", text: "This fills in most of your info at once. You'll check it in the next steps. It's read here in your browser and isn't sent anywhere." }),
        h("label", { cls: "field" }, h("span", { text: "Your resume's text" }), text),
        h("div", { cls: "row" }, h("button", { cls: "btn solid", type: "button", id: "readResume", text: "Read my resume", onclick: function () {
          if (!text.value.trim()) { status.textContent = "Paste your resume above first."; text.focus(); return; }
          var found = Profile.fromText(text.value);
          if (!found.experience.length && !found.education.length && !found.email) { status.textContent = "Couldn't make out any jobs in that. Check it's the whole resume, or skip this step and type them in."; return; }
          brought(Profile.importResume(p, found));
        } })),
        status,
        h("p", { cls: "divider", text: "Or bring it in another way" }),
        h("div", { cls: "row" },
          h("button", { cls: "btn", type: "button", id: "setupImport", text: "Import from my Projects site", onclick: async function () {
            status.textContent = "Fetching your resume…";
            try { brought(await Info.fetchResume()); } catch (e) { status.textContent = "Couldn't fetch your resume. Check your connection and try again."; }
          } }),
          h("button", { cls: "btn", type: "button", text: "Restore a saved copy", onclick: function () { document.getElementById("backupFile").click(); } })));
    } },
    { id: "about", title: "How to reach you", draw: function (p, box) {
      box.append(h("p", { cls: "muted", text: "Fill puts these on application forms. Only what you click goes in." }),
        h("div", { cls: "two" }, Info.basic(p, "firstName", "First name"), Info.basic(p, "lastName", "Last name")),
        Info.basic(p, "email", "Email", { type: "email" }), Info.basic(p, "phone", "Phone", { type: "tel" }),
        Info.basic(p, "location", "Where you live, such as New York, NY"),
        Info.basic(p, "linkedin", "LinkedIn"), Info.basic(p, "portfolio", "Portfolio or website"));
    } },
    { id: "jobs", title: "What you've done", draw: function (p, box) {
      box.append(h("div", { cls: "note" }, h("b", { text: "This is what Fit reads. " }), "For each job, say what you did, one thing per line, naming the tools, who it was for and how big it was. “Rolled out ChatGPT to 1,000 people, with training” matches far more than “Responsible for AI tools”."),
        inside(Info.parts.jobs(p)));
    } },
    { id: "skills", title: "Skills and education", draw: function (p, box) {
      box.append(h("p", { cls: "muted", text: "List every tool you could talk about in an interview, separated by commas. The summary is a few sentences on what you do." }),
        Info.bound(p.texts, "skills", "Skills", { long: true, rows: 4, name: "texts.skills" }),
        Info.bound(p.texts, "summary", "Summary", { long: true, rows: 4, name: "texts.summary" }),
        h("p", { cls: "divider", text: "Education" }), inside(Info.parts.edu(p)));
    } },
    { id: "questions", title: "Questions every form asks", draw: function (p, box) {
      box.append(h("p", { cls: "muted", text: "Answer once and Fill reuses it, whatever the wording." }),
        Info.choice(p, "workAuth"), Info.choice(p, "sponsorship"),
        Info.bound(p.texts, "salary", "Pay expectations, as you'd write it"),
        Info.bound(p.texts, "availability", "When you can start, or your notice period"),
        Info.bound(p.texts, "yearsExp", "Years of experience (leave empty to count from your jobs)"));
    } },
    { id: "prefs", title: "What you're looking for", draw: function (p, box) {
      box.append(h("p", { cls: "muted", text: "Fit checks each posting's pay, location and company against this." }), inside(Info.parts.prefs(p)));
    } },
    { id: "done", title: "You're set up", draw: function (p, box) {
      var left = missing(p);
      if (left.length) box.append(h("p", { cls: "muted", text: "Callback works now. Adding these would make it better:" }));
      var rows = h("div", { cls: "setup-list", id: "setupChecks" });
      CHECKS.forEach(function (c) {
        var ok = left.indexOf(c) < 0;
        rows.append(h("div", { cls: "verdict " + (ok ? "good" : "warn") }, h("span", { cls: "v-icon", "aria-label": ok ? "Done" : "To add", text: ok ? "✓" : "!" }),
          h("span", { cls: "grow" }, h("b", { text: c.name }), ok ? null : h("div", { cls: "small muted", text: c.why })),
          ok ? null : h("button", { cls: "btn", type: "button", "data-fix": c.step, text: "Add", onclick: function () { go(at(c.step)); } })));
      });
      box.append(rows, h("p", { cls: "divider", text: "Using it" }),
        h("ul", { cls: "setup-use" },
          h("li", {}, h("b", { text: "On a job posting: " }), "the Fit tab shows how it matches you, line by line."),
          h("li", {}, h("b", { text: "On an application form: " }), "the Fill tab fills in what it knows. You check it and submit."),
          h("li", {}, h("b", { text: "To save a job: " }), "right-click the posting and choose Add to Callback.")),
        h("p", { cls: "small muted", text: "Optional, in My info: a Claude key for a closer reading of each posting, self-ID answers, and a downloaded copy of all this. It lives only in this browser, so a copy is worth having." }));
    } }
  ];
  function at(id) { return STEPS.map(function (s) { return s.id; }).indexOf(id); }

  function brought(added) {
    Panel.saveProfile();
    G.said = added.jobs || added.education || added.basics || added.texts
      ? "Added " + count(added.jobs, "job") + ", " + count(added.education, "school") + " and " + count(added.basics, "contact detail") + ". Check each step as you go."
      : "Nothing new in there: you already have it all.";
    go(1, true);
  }
  function remember() { chrome.storage.local.set({ setup: { step: G.step, open: G.open, dismissed: G.dismissed } }); }
  function go(n, keepNote) {
    if (!keepNote) G.said = "";
    G.step = Math.max(0, Math.min(STEPS.length - 1, n));
    G.open = true;
    remember();
    Info.render();
    window.scrollTo(0, 0);
    var title = document.getElementById("setupTitle");
    if (title) title.focus({ preventScroll: true });
  }
  // Restored from a file: straight to what's still missing
  function restored(name) { if (!G.open) return; G.said = "Restored from " + name + "."; go(at("done"), true); }
  // Somewhere else in My info was asked for by name
  function leave() { G.open = false; remember(); }
  function close() { G.open = false; G.dismissed = true; G.said = ""; remember(); Info.render(); window.scrollTo(0, 0); }
  function open() {
    var p = Panel.profile(), first = missing(p)[0];
    var n = Profile.isEmpty(p) ? 0 : first ? at(first.step) : at("done");
    Panel.showView("info");
    go(n);
  }

  function render() {
    var p = Panel.profile(), step = STEPS[G.step], last = G.step === STEPS.length - 1;
    var box = h("div", { cls: "card setup", id: "setupCard", "data-step": step.id });
    box.append(
      h("div", { cls: "row spread" }, h("span", { cls: "small muted", text: "Step " + (G.step + 1) + " of " + STEPS.length }),
        last ? null : h("button", { cls: "btn ghost", type: "button", id: "setupClose", text: "Finish later", onclick: close })),
      h("div", { cls: "setup-bar", "aria-hidden": "true" }, h("div", { style: "width:" + Math.round((G.step + 1) / STEPS.length * 100) + "%" })),
      h("h2", { id: "setupTitle", tabindex: "-1", text: last && missing(p).length ? "Almost there" : step.title }));
    if (G.said) box.append(h("div", { cls: "note", role: "status", id: "setupSaid", text: G.said }));
    step.draw(p, box);
    box.append(h("div", { cls: "nav" },
      h("button", { cls: "btn ghost", type: "button", id: "setupBack", text: "Back", disabled: G.step === 0, onclick: function () { go(G.step - 1); } }),
      h("span", { cls: "grow" }),
      last ? h("button", { cls: "btn solid", type: "button", id: "setupDone", text: "Done", onclick: close })
        : h("button", { cls: "btn" + (G.step ? " solid" : ""), type: "button", id: "setupNext", text: G.step ? "Next" : "Skip, I'll type it in", onclick: function () { go(G.step + 1); } })));
    view.append(box);
  }
  // The way back in, at the top of My info
  function card(p) {
    var left = missing(p), ready = CHECKS.length - left.length;
    return h("div", { cls: "card", id: "setupReopen" },
      h("h2", { text: left.length ? "Setup: " + ready + " of " + CHECKS.length + " ready" : "You're set up" }),
      left.length ? h("p", { cls: "muted small", text: "Still to add: " + left.map(function (c) { return c.name.charAt(0).toLowerCase() + c.name.slice(1); }).join("; ") + "." }) : null,
      h("div", { cls: "row" }, h("button", { cls: "btn" + (left.length ? " solid" : ""), type: "button", id: "openSetup", text: left.length ? "Continue setup" : "Go through setup again", onclick: function () { if (left.length) open(); else go(0); } })));
  }

  window.Setup = {
    // Opens by itself only when there's nothing saved and you haven't put it off
    active: function () { return G.open || (!G.dismissed && Profile.isEmpty(Panel.profile())); },
    render: render, open: open, leave: leave, restored: restored, card: card, missing: missing, state: G
  };
  chrome.storage.local.get("setup").then(function (r) {
    var s = r.setup || {};
    if (G.open) return; // you've already started it
    G.dismissed = !!s.dismissed;
    if (s.open) { G.open = true; G.step = Math.max(0, Math.min(STEPS.length - 1, Number(s.step) || 0)); }
    if (Panel.state.view === "info") Info.render();
  });
})();
