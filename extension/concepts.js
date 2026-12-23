/* What a job line is asking for, and where your experience shows it.

   Lines are compared by skill, not by word. Each skill below lists the ways people write it, so
   "drove org-wide rollout" can answer "change management", and words that name no skill at all
   ("alongside", "favor", "hands-on") are never held against you. Everything runs here, offline. */
(function (root) {
  "use strict";

  // id | how it's named in notes | weight | ways it's written | skills close to it, and how close
  // "*" ends a word early: automat* is automate, automated and automation. "~" is a passing mention:
  // a job asking for "code" wants an engineer, but "Python code" in your history doesn't make you one.
  var SKILLS = [
    "ai|AI|0.8|ai,artificial intelligence,genai,generative,llm*,large language model*,foundation model*,ai enabled,ai powered,ai tools,ai solutions,ai native|ml:0.6 prompt:0.8 agents:0.8",
    "agents|AI agents|1|agent,agents,agentic,multi agent,rag,retrieval augmented*,custom gpt*,assistants,chatbot*|ai:0.6 prompt:0.6",
    "mcp|Model Context Protocol|1|model context protocol,mcp|agents:0.5",
    "prompt|prompt engineering|1|prompt engineer*,prompting,prompts,prompt librar*,prompt design,prompt consult*,prompt|ai:0.7 agents:0.7",
    "evals|AI evaluation|1|evals,model evaluation*,evaluation framework*,evaluation method*,ai evaluation*|agents:0.4 ml:0.6 prompt:0.4",
    "ml|machine learning|1.2|machine learning,ml,research engineer*,research scientist*,deep learning,neural network*,model training,training data,reinforcement learning,natural language processing,nlp,computer vision,fine tun*,predictive model*|ds:0.6 agents:0.3 ai:0.3",
    "ds|data science|1.2|data scien*,statistic*,regression,causal inference,econometric*|ml:0.6 analytics:0.5",
    "aigov|responsible AI|1|ai governance,responsible ai,ai safety,ai ethics,ethical ai,ai policy,ai policies,ai risk,responsible development,responsible use|governance:0.6 ai:0.4",
    "adoption|adoption and rollout|1|adopt*,rollout*,roll out*,onboard*,enablement,enabling users,ai literacy,digital literacy,center of excellence,centre of excellence,champions,change champions|change:0.8 training:0.7",
    "change|change management|1|change management,organizational change,organisational change,organization wide change,behavior change*,change program*,transformation*,~moderniz*,~modernis*,new ways of working,ai transformation*,digital transformation*|adoption:0.85 process:0.5",
    "training|training and teaching|1|training,trainings,train the trainer,trainer,workshop*,teach*,facilitat*,curriculum,upskill*,demo,demos,learning experience*,learning program*,learning and development,educational,user education,office hours|adoption:0.7 present:0.6",
    "strategy|strategy and prioritization|0.6|strategy,strategies,roadmap*,prioriti*,strategic plan*,strategic direction,operating model*,vision|product:0.7 value:0.6 usecases:0.6",
    "value|business value|0.7|roi,value creation,business case*,value realization,value realisation,business value,business impact,measurable impact,measurable outcome*,measure adoption,progress tracking,success metrics|strategy:0.6 analytics:0.5",
    "usecases|requirements and discovery|0.8|use case*,requirements gathering,gather* requirements,business requirements,user requirements,product requirements,technical requirements,functional requirements,discovery,needs assessment*,needs analysis,business analysis,process mapping,map processes,diagnose workflows,scope,scoping,assess* viability|product:0.7 consulting:0.6",
    "product|product management|1.1|product management,product manager*,product owner*,product roadmap*,product strategy,product development,product lifecycle,product discovery,backlog*,user stories,product lead*,product vision,shaped features|usecases:0.6 program:0.5",
    "program|running programs|0.8|program management,programme management,program manager*,project management,project manager*,manage projects,managing projects,project planning,project lead*,program lead*,~programs,~initiatives,workstream*,work streams,milestones,program delivery,pmp|adoption:0.6 product:0.6 delivery:0.6",
    "delivery|delivering solutions|0.6|implement*,deploy*,proof of concept*,proofs of concept,poc,pocs,pilot,pilots,piloting,prototyp*,mvp,solution delivery,solutions delivery,solution design,delivering solutions,technical solutions,go live|process:0.6 program:0.5",
    "process|automation and process improvement|1|automat*,workflow*,process improvement*,process optimi*,process design,process excellence,business process*,streamlin*,operational efficien*,operational excellence,improve efficien*,reduce manual,manual process*,continuous improvement,lean,six sigma,reengineer*|delivery:0.5 ops:0.6",
    "ops|operations|0.5|operations,operational,business operations,technical operations,day to day operations|process:0.7 program:0.7 admin:0.7",
    "analytics|data analysis and reporting|1|analytics,analyz*,analyse*,analysis,data analy*,analytical skills,insights,business intelligence,bi,reporting,metrics,kpi*,dashboard*,visualiz*,visualis*,data driven,use data,using data,quantitative|ds:0.7 dataeng:0.6",
    "dataeng|data engineering|1.1|data engineer*,data pipeline*,etl,elt,data model*,data warehous*,data quality,data ingestion,ingestion,data transformation,data extraction,data integration*,data operations,data sources,data platform*,data remediation,data infrastructure|analytics:0.5",
    "datagov|data governance|1|data governance,metadata,data catalog*,lineage,master data,data steward*,data management|governance:0.7 dataeng:0.5",
    "governance|governance and policy|1|governance,policy,policies|compliance:0.7 aigov:0.8 risk:0.6",
    "compliance|compliance|1|complian*,regulator*,regulation*,anti bribery,ethics,grc|audit:0.8 governance:0.7 risk:0.7",
    "risk|risk and controls|1|risk,risks,risk management,risk assessment*,controls,internal control*,control framework*|audit:0.8 compliance:0.8",
    "audit|audit|1|audit,audits,auditing,auditor*,internal audit,assurance|compliance:0.7 risk:0.7",
    "security|security|1.2|security,cybersecurity,infosec,information security,threat*,vulnerabilit*,penetration test*|risk:0.3",
    "physsec|physical security|1.5|physical security,security operations,guard,guards,guard force,surveillance,badging,law enforcement|",
    "privacy|privacy|1|privacy,data protection|compliance:0.5",
    "finance|finance and accounting|1|finance,financial,fpa,accounting,budget*,forecast*,treasury,valuation*,reconcil*,accounts payable,accounts receivable,journal entr*,tax,p l|invest:0.7 audit:0.5",
    "invest|investments|1|investment*,investing,investor*,private equity,asset management,due diligence,underwriters,real estate,capital markets,hedge fund*,portfolio companies|finance:0.7",
    "credit|credit|1.3|credit,credit risk,credit operations,credit review*,lending,loans,underwriting|finance:0.3 risk:0.3",
    "payments|payments and fintech|1|payments,fintech*,card issuing,merchant*|finance:0.4",
    "fraud|fraud|1.2|fraud,anti money laundering,aml,kyc|audit:0.5 compliance:0.5",
    "legal|legal and contracts|1|~legal,~contracts,contract negotiation*,contracting,litigation,counsel,paralegal|compliance:0.4",
    "hr|HR|1|human resources,~hr,people operations,talent acquisition,recruiting,recruitment,~payroll,hris|",
    "benefits|employee benefits|1.2|benefits program*,benefits admin*,employee benefits,benefits strategy,benefits vendor*,benefits role*,benefits experience,benefits budget,benefits metrics,total rewards|hr:0.4",
    "sales|sales|1.2|sales,selling,co sell,quota,new business,prospecting,account executive*,deal,deals,revenue growth,revenue target*,closing deals,pre sales,presales|cs:0.4",
    "gtm|go-to-market|0.9|go to market,gtm|sales:0.6 product:0.4 marketing:0.6",
    "cs|customer success|1|customer success,account management,technical account manage*,account manager*,account plan*,accounts,renewal*,churn,customer retention,client relationship*,customer relationship*,client facing,customer facing,customer engagement*,client engagement*,professional services,post sales,customer enablement,customer adoption,customer operations|adoption:0.5 consulting:0.5 support:0.4",
    "consulting|consulting and advising|0.7|strategy consulting,management consulting,consult*,advis*,trusted partner,thought partner|usecases:0.6 execs:0.6 stakeholders:0.6",
    "marketing|marketing|1.2|marketing,brand,branding,campaign*,seo,content strateg*,demand gen*,copywrit*,social media|",
    "ux|design|1.2|ux,user experience,ui design,product design*,wireframe*,graphic design,interaction design,visual design|",
    "research|user research|0.9|user research,usability,user interview*,customer interview*,user feedback,gather feedback,customer feedback|usecases:0.6 product:0.5",
    "support|troubleshooting and support|0.7|troubleshoot*,technical support,help desk,customer support,support agents,call center agents,service desk,incident*,escalation*,support tickets,debug*,root cause*,resolve issues|ops:0.4",
    "docs|documentation and playbooks|0.7|documentation,documenting,document processes,runbook*,sop,sops,playbook*,knowledge base*,knowledge shar*,knowledge transfer,knowledge management,technical writing,best practices,reusable|training:0.6",
    "swe|software engineering|1.4|software engineer*,software develop*,backend,back end,frontend,front end,full stack,fullstack,~code,~coding,~programming,~programming language*,~developer,~developers,algorithms,data structures,code review*,version control,unit test*,engineering background|devtools:0.4",
    "devtools|building apps and scripts|0.8|scripting,scripts,built apps,ai assisted development,assisted development,built a streamlit app,internal tools,custom tools|swe:0.7 process:0.6",
    "distsys|distributed systems|1.4|distributed system*,microservice*,high availability,system design,systems design,site reliability,sre,observability,scalable systems,low latency|swe:0.4",
    "devops|DevOps and infrastructure|1.3|devops,ci cd,continuous integration,continuous delivery,infrastructure as code,cloud infrastructure,linux,networking|cloud:0.4 swe:0.3",
    "cloud|cloud platforms|1|cloud,cloud based,cloud platform*,cloud service*|",
    "apis|APIs and integrations|1|api,apis,graphql,rest api*,system integration*,integrations,webhooks,connectors|swe:0.6 devtools:0.5",
    "vendors|vendors and partners|0.8|vendor*,procure*,supplier*,third part*,systems integrator*,system integrator*,strategic partner*,partnerships,external partner*,partnered with,partner management|consulting:0.4",
    "admin|running enterprise platforms|0.9|admin,administer*,administration,platform management,platform owner*,enterprise platform*,enterprise software,enterprise tools,enterprise systems,system administ*,it operations,saas platform*,saas,software as a service|ops:0.4 delivery:0.4",
    "experiment|experiments|0.9|ab test*,a b test*,experimentation,controlled experiment*,hypothesis test*|analytics:0.5",
    "people|managing people|1|direct reports,people management,people manager,people leader*,manage a team,managing a team,managing teams,manage teams,led a team,lead a team,leading a team,leading teams,grow a team,build teams,building teams,mentor*,hiring,performance reviews,coach*|training:0.4 manager:0.6",
    "manager|managing|0|manager,head of,director|",
    "execs|working with executives|0.8|c suite,csuite,executive*,exec level,senior leader*,senior stakeholder*,board level,svp,vp level|stakeholders:0.7 consulting:0.6",
    "stakeholders|working across teams|0.4|stakeholder*,cross functional*,cross functionally,business leaders,business groups,business partner*,business units,team leads,across teams,partner teams,domain experts,subject matter experts|execs:1 consulting:0.8 vendors:0.6",
    "present|communication|0.4|present,presenting,presentation*,communicat*,written and verbal,verbal,storytelling,public speaking,articulate,explain,demos|training:1 stakeholders:0.7",
    "problem|problem solving|0.3|problem solv*,problem solver,solve problems,analytical,investigative,critical thinking|analytics:1",
    "learner|learning new things|0.3|curio*,learn,learning,fast learner,new technologies,emerging technolog*,evolving technolog*,adaptab*,adaptable|",
    "health|healthcare|1.2|healthcare,health care,clinical,patient,patients,nurse*,nursing,hospital*,medical|",
    "lifesci|life sciences|1.2|life sciences,pharma*,biotech*,drug development|health:0.5",
    "supply|supply chain|1.2|supply chain,logistics,inventory,fulfillment,freight|",
    "construct|construction|1.2|construction,general contractor*,building codes|invest:0.2",
    "dcs|data centers|1.3|data center*,data centre*,datacenter*,colocation,hyperscaler*|devops:0.3",
    "public|public sector|1.1|public sector,government,federal,defense|",
    "insurance|insurance|1.1|insurance,actuar*,claims processing|finance:0.4",
    "retail|retail and e-commerce|1|retail,e commerce,ecommerce,consumer goods|",
    "events|events|1|event planning,events management,conferences|",
    "assistant|administrative support|1|administrative support,administrative assistant,calendar management,travel arrangements,scheduling meetings|"
  ];
  // Phrases that contain a skill's word but aren't asking for it
  var NOT_A_SKILL = "reporting to,reports to,equal parts,learn more,risk taking,learning culture,code of conduct,customer service agents,real estate agents,at risk,in person,take risks";

  // Tools by kind: knowing one is part of the way to another of its kind.
  // kind | how close | the skill it shows, and how strongly | tools (spellings joined by "=")
  var TOOLS = [
    "bi|0.75|analytics:1|Tableau;Power BI=powerbi;Looker=looker studio;Qlik=qlikview=qlik sense;Metabase;Domo;Sigma Computing;Superset",
    "sheet|0.7|analytics:0.7|Excel=microsoft excel;Google Sheets=spreadsheets;VBA",
    "warehouse|0.65|dataeng:0.7|Snowflake;Databricks;BigQuery=big query;Redshift;Teradata",
    "db|0.7|analytics:0.7|SQL=cte=ctes=window functions;PostgreSQL=postgres;MySQL;MongoDB;Oracle Database",
    "pipe|0.6|dataeng:1|Airflow;dbt;Spark=pyspark;Kafka;Fivetran;Alteryx;Informatica;Hadoop",
    "code|0.35|swe:0.35|Python;R=rlang;Java;JavaScript;TypeScript;C++;C#;Go=golang;Scala;Kotlin;Ruby;Rust;PHP;Swift;MATLAB",
    "web|0.5|swe:1|React;Angular;Vue=vuejs;Node.js=node js=nodejs;Django",
    "mlkit|0.6|ml:1|PyTorch;TensorFlow;scikit-learn=scikit learn;Hugging Face;LangChain",
    "llm|0.85|ai:1|ChatGPT=chatgpt enterprise=openai;Claude=anthropic;Claude Code;Codex;Gemini;Copilot=github copilot;Cursor;Amazon Q=amazon q business;Glean",
    "rpa|0.75|process:1|UiPath=ui path;Automation Anywhere;Blue Prism;Power Automate;Zapier;n8n;RPA=robotic process automation;Workato",
    "lowcode|0.8|devtools:1|PowerApps=power apps=powerapp=power app;Copilot Studio;low-code tools=low code=no code;Retool;Power Platform;Streamlit",
    "cloud|0.65|cloud:1|AWS=amazon web services;Azure;Google Cloud=gcp;Bedrock=aws bedrock",
    "infra|0.5|devops:1|Kubernetes=k8s;Docker;Terraform;Ansible;Helm",
    "crm|0.65|admin:0.6|Salesforce=sfdc;HubSpot;Zendesk;Gainsight;Dynamics 365",
    "work|0.85|program:0.4|Jira;Confluence;Asana;Notion;Trello;Smartsheet;Airtable;Monday.com=monday com;ServiceNow",
    "erp|0.5|finance:0.4|SAP;NetSuite;Workday;Coupa;Oracle ERP=oracle financials;Anaplan",
    "draw|0.6|ux:0.8|Figma;Sketch;Photoshop;Illustrator;Adobe Creative Suite=creative cloud",
    "rules|0.4|compliance:0.8|SOC 2=soc2;ISO 27001=iso27001;FedRAMP;SOX=sarbanes oxley;GDPR;HIPAA;NIST;PCI=pci dss",
    "grc|0.5|compliance:0.8|Vanta;Drata;OneTrust;Archer",
    "tongue|0||Spanish;French;German;Mandarin;Japanese;Korean;Portuguese;Italian;Arabic;Hindi;Dutch;Cantonese"
  ];

  function norm(s) {
    var t = String(s || "")
      .replace(/\bGo\b(?=\s*[,)/]|\s+(or|and)\b)/g, "golang")
      .replace(/(^|[\s,(/])R(?=\s*[,)/;.]|\s+(or|and|for)\b|$)/g, "$1rlang")
      .toLowerCase().replace(/[’‘']s\b/g, "").replace(/[’‘'“”"]/g, "").replace(/fp\s?&\s?a/g, "fpa").replace(/[^a-z0-9+#]+/g, " ");
    return " " + t.trim() + " ";
  }
  function pattern(ways) {
    return new RegExp("(?<= )(?:" + ways.map(function (w) {
      return w.replace(/[+#]/g, "\\$&").replace(/\*/g, "[a-z0-9]*");
    }).sort(function (a, b) { return b.length - a.length; }).join("|") + ")(?= )", "g");
  }

  var ALL = Object.create(null), KIND = Object.create(null);
  SKILLS.forEach(function (row) {
    var f = row.split("|"), near = {};
    (f[4] || "").split(" ").filter(Boolean).forEach(function (n) { near[n.split(":")[0]] = +n.split(":")[1]; });
    var ways = f[3].split(","), firm = ways.filter(function (w) { return w[0] !== "~"; });
    ALL[f[0]] = { id: f[0], name: f[1], weight: +f[2], re: pattern(ways.map(function (w) { return w.replace("~", ""); })), firm: firm.length < ways.length ? pattern(firm) : null, near: near };
  });
  TOOLS.forEach(function (row) {
    var f = row.split("|"), shows = f[2].split(":");
    KIND[f[0]] = { near: +f[1], shows: shows[0], strength: +shows[1] || 0 };
    f[3].split(";").forEach(function (t) {
      var ways = t.split("="), id = "tool " + ways[0];
      // "go" and "r" are also a word and a letter: norm() spells them out where they're languages
      ALL[id] = { id: id, name: ways[0], weight: 1.3, tool: f[0], re: pattern(ways.filter(function (w) { return w.length > 2; }).map(function (w) { return norm(w).trim(); })), near: {} };
    });
  });
  ALL["-"] = { id: "-", re: pattern(NOT_A_SKILL.split(",")), near: {} };
  var IDS = Object.keys(ALL);

  // Every word used above, so a caller can tell a word it knows from one it doesn't
  var KNOWN = Object.create(null);
  SKILLS.concat(TOOLS).forEach(function (row) { norm(row.split("|").pop() + " " + row.split("|")[3]).split(" ").forEach(function (w) { if (w) KNOWN[w] = true; }); });

  // The skills named in some text. A longer phrase wins over a shorter one inside it, so
  // "change management" isn't also "management", nor "Claude Code" "code".
  function find(text) {
    var t = norm(text), hits = [];
    IDS.forEach(function (id) {
      var re = ALL[id].re, m;
      re.lastIndex = 0;
      while ((m = re.exec(t))) hits.push({ id: id, from: m.index, to: m.index + m[0].length });
    });
    var ids = [];
    hits.forEach(function (h) {
      if (h.id === "-" || ids.indexOf(h.id) >= 0) return;
      var inside = hits.some(function (o) { return o.to - o.from > h.to - h.from && o.from <= h.from && o.to >= h.to; });
      if (!inside) ids.push(h.id);
    });
    return ids;
  }

  // What a line asks for, as units: usually one skill, or several where any one will do
  // ("SQL, Python or R", "tools such as Tableau or Looker").
  function asks(line) {
    var units = [], seen = Object.create(null);
    function add(ids, examples) {
      ids = ids.filter(function (id) { return !seen[id]; });
      ids.forEach(function (id) { seen[id] = true; });
      if (ids.length) units.push({ ids: ids, examples: !!examples });
    }
    String(line || "").split(/[;:]\s|[.!?]\s+(?=[A-Z])|\s[–—]\s|—/).forEach(function (clause) {
      // Examples: the thing and its examples are one ask
      var such = /\b(such as|like|e\.g\.?,?|for example|including but not limited to|similar to)\s/i.exec(clause);
      if (such) {
        var before = clause.slice(0, such.index), cut = before.lastIndexOf(",", before.replace(/[\s,(]+$/, "").length - 1);
        var end = /\)/.exec(clause.slice(such.index));
        var stop = end ? such.index + end.index : clause.length;
        var intro = before.slice(cut + 1).split(/\b(?:with|and|in|of|using)\b/).pop();
        add(find(intro + ", " + clause.slice(such.index + such[0].length, stop)), true);
        clause = clause.slice(0, clause.length === stop ? such.index : stop);
      }
      // "A, B, or C": walk back from "or" through the commas
      var bits = clause.split(/(,\s*(?:and\/or|or)\s+|\s+(?:and\/or|or)\s+|,\s+|\s+and\s+|\s+&\s+)/);
      for (var i = bits.length - 2; i > 0; i -= 2) {
        if (!/or\s+$/.test(bits[i])) continue;
        var group = [bits[i + 1]], j = i - 1;
        for (;;) {
          group.push(bits[j]);
          if (j < 2 || bits[j].trim().split(/\s+/).length > 7 || !/^,\s+$|or\s+$/.test(bits[j - 1])) break;
          j -= 2;
        }
        add(find(group.join(" , ")));
      }
      find(clause).forEach(function (id) { add([id]); });
    });
    return units;
  }

  // Everything your experience shows, with the line that shows it
  function profileOf(chunks) {
    var has = Object.create(null), count = Object.create(null);
    function put(id, credit, chunk, via) {
      if (!has[id] || has[id].credit < credit) has[id] = { credit: credit, chunk: chunk, via: via };
    }
    chunks.forEach(function (c) {
      c.ids = find(c.text);
      var t = norm(c.text);
      c.ids.forEach(function (id) {
        var firm = ALL[id].firm;
        if (firm) firm.lastIndex = 0;
        count[id] = (count[id] || 0) + 1;
        put(id, firm && !firm.test(t) ? 0.4 : 1, c);
      });
    });
    // Something that comes up once is there, but it isn't what you do. A tool either is or isn't.
    Object.keys(has).forEach(function (id) { if (!ALL[id].tool && has[id].credit === 1 && count[id] === 1) has[id].credit = 0.85; });
    chunks.forEach(function (c) {
      c.ids.forEach(function (id) {
        var k = ALL[id].tool && KIND[ALL[id].tool];
        if (k && k.shows) put(k.shows, k.strength, c, id);
      });
    });
    return { has: has, chunks: chunks };
  }
  // How well you cover one skill: yourself, through something close to it, or not at all
  function cover(id, you) {
    var own = you.has[id], best = own ? { credit: own.credit, via: own.via, chunk: own.chunk } : { credit: 0 };
    if (best.credit === 1) return best;
    var c = ALL[id];
    function consider(other, how) {
      var h = you.has[other];
      if (h && h.credit * how > best.credit) best = { credit: h.credit * how, via: other, chunk: h.chunk };
    }
    Object.keys(c.near).forEach(function (n) { consider(n, c.near[n]); });
    if (c.tool) {
      var k = KIND[c.tool];
      if (k.near) IDS.forEach(function (other) { if (ALL[other].tool === c.tool) consider(other, k.near); });
      if (k.shows && k.near) consider(k.shows, 0.4 * k.strength);
    }
    return best;
  }

  // How many times some text shows a skill, to pick the line that shows it best
  function times(id, text) { return (norm(text).match(ALL[id].re) || []).length; }

  root.Concepts = { times: times, ALL: ALL, KNOWN: KNOWN, find: find, asks: asks, profileOf: profileOf, cover: cover, norm: norm };
})(typeof window !== "undefined" ? window : globalThis);
