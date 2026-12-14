/* ============================================================
   router.js — situations, guidance cards, cross-trigger rules,
   and the door-puller. Part 1 of 3.
   Vanilla JS. No build step. No external calls. No invented fields.
   Record shape (do not extend): id, name, category, subcategory,
   town, address, phone, website, description, verified, cross-lists.
   Where the guidance needs a field the record does not carry,
   the code marks it TODO rather than inventing it.

   DESK MERGE — Nov 25, 2026 (graded against the desk's record):
   DeepSeek wrote this against the PDF brief's record shape
   (name / category / subcategory / town / description / verified /
   cross-lists). The real master (master-r49) carries a different
   shape: title / what / lane / sub / address / phone / hours /
   website / email / apply / cost / status / cross / who.
   Section 2b below (DESK-ADDED) normalizes real records into the
   shape this file expects and translates DeepSeek's category
   names into the site's real lane names, so doorsFor() runs on
   the real data unchanged. Guidance prose (Section 1) is
   DeepSeek's, verbatim. Rules (Section 2) are DeepSeek's 23
   sourced rules; the designed-29 verdict is in INTEGRATE.md.
   ============================================================ */
(function () {
  "use strict";

  /* ------------------------------------------------------------
     1. THE 7 SITUATIONS — guidance data, prose kept exactly.
     Each: id, plain title, short line, do-first steps,
     what to gather, the traps, the door that may close.
     ------------------------------------------------------------ */
  var SITUATIONS = [
    {
      id: "hospital-sober",
      title: "Just out of the hospital, or just sober, or both",
      short: "Recovery, medical follow-up, and a person who answers the phone.",
      doFirst: [
        "Get one person who answers the phone. Not a program — a person. Ask at the treatment program, the hospital discharge desk, or the recovery center for a peer advocate by name, and get their direct number.",
        "Write down the next seven days of appointments on paper. Not in the phone — the phone may be the thing that fails.",
        "Go to one recovery meeting this week and keep going to the same one.",
        "Ask about outpatient treatment, not just meetings.",
        "Do not drop a service because the load is too much without telling someone first."
      ],
      gather: [
        "Picture ID.",
        "Insurance card, or Medicaid/Medicare card, or a note that there is none.",
        "The discharge papers from the hospital, if there was a stay.",
        "A list of every medicine, with doses, and who prescribed each one.",
        "The name and number of one person who will answer the phone."
      ],
      traps: [
        "The Medicaid work-rule letter: open every letter the day it arrives; the real danger is a follow-up letter going unanswered and coverage ending by mail.",
        "The authorization window: a medical authorization can expire on a date; write the expiration date next to the appointment.",
        "The phone about to shut off: if the phone is about to go off, that is a first-order emergency, not a side note."
      ],
      doorMayClose:
        "A referral to a disability agency may come back as a no. Ask the person who closed it: \"What is the lane that replaces this?\" Write that answer down. It is information, not a dead end."
    },
    {
      id: "eviction",
      title: "Facing eviction, or already behind on rent",
      short: "Legal help, rent help, and the exact document list — up front.",
      doFirst: [
        "Get the exact number owed, in writing, from the landlord. Not \"about two months\" — the exact figure.",
        "Call legal aid before calling the landlord back.",
        "Ask about rent-share programs and the documents they need — up front.",
        "Collect the four documents before the next call: the lease, the DSS landlord form, the landlord's W-9, and a written statement of the arrears.",
        "Ask what ends, and when. Write the end date down."
      ],
      gather: [
        "The lease.",
        "The exact amount owed, in writing, from the landlord.",
        "A statement of the arrears.",
        "The landlord's W-9.",
        "The DSS landlord form, if DSS is involved in the rent.",
        "Any letter from the landlord, the court, or DSS about the rent."
      ],
      traps: [
        "\"Already approved in principle\" is not approved. Ask: \"What is still owed, by whom, and by what date?\"",
        "Every rent program ends. The end date is part of the help, not a footnote.",
        "The summary email that never comes: if a worker promises to send something, ask when, and write the date down."
      ],
      doorMayClose:
        "A referral can stall at a help desk for weeks and nobody calls. When a referral stalls, ask for the escalation path by name: \"Who is above the person I am talking to, and how do I reach them?\""
    },
    {
      id: "no-food",
      title: "No food this week",
      short: "Food today, then the benefits that take longer.",
      doFirst: [
        "Use the food that is available today, not the food that requires an application. A pantry, a blessing box, a community meal.",
        "Apply for SNAP if not already on it, and ask about expedited SNAP by name.",
        "Ask the pantry what else they know about. Pantries are often the front door to other help.",
        "If a pet is in the home, ask about pet food.",
        "If food benefits were lost or stolen, ask about replacement before assuming."
      ],
      gather: [
        "Picture ID (some pantries ask, some do not — bring it anyway).",
        "Proof of address, if the pantry asks for it.",
        "A bag to carry food.",
        "The SNAP case number, if there is one.",
        "A list of any food allergies or medical diets in the household."
      ],
      traps: [
        "SNAP is not the same as food. A person can need both; the application for one does not fill the other.",
        "The phone number on a pantry listing may be a person's phone, not the pantry's. Going in person is not a failure; it is the next step.",
        "The pantry may be open fewer hours than a person works. Ask the hours before planning around them."
      ],
      doorMayClose:
        "A food program may have a residency, income, or service-area limit. That is a closed door to that program, not to food. Ask: \"What program serves this address?\""
    },
    {
      id: "no-ride",
      title: "A medical appointment is coming and there is no way to get there",
      short: "The ride rules, the round trip, and a backup.",
      doFirst: [
        "Book the ride as soon as the appointment is made — not the day before.",
        "Book the ride for 30 minutes after the real appointment time. Drivers arrive early.",
        "Ask for the round trip, and confirm both legs on the provider's side.",
        "Ask which ride programs cover this destination. Every destination has its own exception.",
        "Write the verification code down on paper."
      ],
      gather: [
        "The appointment date, time, and address.",
        "The phone number of the place the person is going to.",
        "The Medicaid or insurance card, if using a medical ride.",
        "Any ride-account number the person already has.",
        "A backup plan: the bus route, a neighbor, a family member, a volunteer ride."
      ],
      traps: [
        "A missed appointment counts against the patient, not the ride system. Build in a backup before the appointment day.",
        "The booking that looks done and is not: confirm on the ride provider's side.",
        "The early driver: a driver arriving early and leaving can count as a no-show. The 30-minute buffer is the fix."
      ],
      doorMayClose:
        "A ride program can say the destination is not covered. That is a fact about the program, not the person. Ask: \"What ride program covers this address to this destination?\""
    },
    {
      id: "benefits-letter",
      title: "Benefits are on the line — a letter arrived, or a renewal is due",
      short: "Open the letter the day it arrives. Find the deadline. Call before it.",
      doFirst: [
        "Open the letter the day it arrives, and write the date on it.",
        "Find the deadline in the letter. Circle it.",
        "Call the number on the letter before the deadline, even if not sure what it means.",
        "Ask: \"What do you need from me, by when, and in what form?\" Write the answer down.",
        "If a renewal is coming, ask what counts as an approved activity for any work requirement."
      ],
      gather: [
        "The letter itself.",
        "The benefits card or case number.",
        "Picture ID.",
        "Any documents the letter mentions.",
        "A written record of every call: date, who was spoken to, what was said, what was promised."
      ],
      traps: [
        "The follow-up letter is the dangerous one, because it arrives after the person has relaxed. Open every letter, every time.",
        "Coverage can end without a phone call, just by a letter going unanswered.",
        "An exemption may exist and the letter may not say so. Ask."
      ],
      doorMayClose:
        "A benefit can be denied. There is an appeal and usually a deadline to appeal. Ask on the same call as the denial: \"How do I appeal, by when, and what do I send?\""
    },
    {
      id: "back-to-school",
      title: "Going back to school or training as an adult",
      short: "The adult-return program first, then aid, then vocational rehab — in that order.",
      doFirst: [
        "Talk to the school's adult-return program first, before applying anywhere else.",
        "Get the school codes for financial aid and write them down. School codes matter and nobody hands them to you.",
        "File FAFSA first; then TAP; then vocational rehabilitation. The order matters.",
        "Apply to vocational rehabilitation with the school's program in hand.",
        "Open a file with the school's accessibility office early, and ask what activates the plan."
      ],
      gather: [
        "GED or high school records (be ready to chase a mislabeled record).",
        "The Certificate of Residency from the home county.",
        "FAFSA and TAP confirmation numbers.",
        "Disability documentation, if applying to vocational rehabilitation.",
        "A written list of what the training plan needs: computer, internet, books, software.",
        "A calendar of every deadline: registration, aid, residency, accessibility plan."
      ],
      traps: [
        "The yearly residency certificate is real, yearly, and easy to miss.",
        "The closed door that costs weeks: ask the person who closed the door what the replacement lane is.",
        "The old student loan that starts when classes start. Ask about it.",
        "The accessibility plan that sits queued: qualified is not the same as active."
      ],
      doorMayClose:
        "A disability agency may say a learning disability alone does not qualify. That is a fact about that agency, not the person. Ask: \"What is the lane that replaces this one?\""
    },
    {
      id: "load-too-much",
      title: "The load is too much and something has to give",
      short: "Name the thing that is about to give, to one person, out loud.",
      doFirst: [
        "Name the thing that is about to give, out loud, to one person.",
        "Ask for a care manager or peer advocate who can hold the whole list, not one piece of it.",
        "Ask what can be paused and what cannot. Sort them.",
        "Ask for one thing to be taken off the list this week. Not forever — this week.",
        "Write down what was taken off, and by whom, and when it comes back."
      ],
      gather: [
        "A written list of every appointment, deadline, and service, in one place.",
        "The names and numbers of every worker already involved.",
        "The next three deadlines, and what each one is for.",
        "One person who will answer the phone."
      ],
      traps: [
        "The service dropped in silence marks a person non-compliant; the service named is recorded as a choice. Same outcome, different record.",
        "When a referral fails, nobody calls you. Ask at every appointment: \"Is every referral still live?\"",
        "A care-manager transfer needs a written confirmation. Follow up until it arrives."
      ],
      doorMayClose:
        "A care manager can leave, a program can end, a transfer can stall. Ask for the record in writing before the door closes — what was done, by whom, and what is still open."
    }
  ];

  /* ------------------------------------------------------------
     2. CROSS-TRIGGER RULES — as data.
     Each: { from, pull: { category, subcategory? }, reason, source }
     `category` and `subcategory` are matched against the record's
     own `category` and `subcategory` fields (case-insensitive).
     `source` says where the rule comes from, so nothing here is
     invented.
     ------------------------------------------------------------ */
  var CROSS_TRIGGER_RULES = [
    /* Hospital / sober */
    { from: "hospital-sober", pull: { category: "recovery" },                 reason: "Outpatient treatment, meetings, peer recovery.", source: "brief §4 example; Dan's road (ACBC, VOICES)" },
    { from: "hospital-sober", pull: { category: "mental health" },            reason: "Counseling and psychiatric care run alongside recovery.", source: "Dan's road (UHS CBT, ACBC counseling)" },
    { from: "hospital-sober", pull: { category: "health & medical care" },    reason: "Primary care and specialists, on the same calendar.", source: "Dan's road (UHS Vestal, neurology)" },
    { from: "hospital-sober", pull: { category: "transportation & vehicle services" }, reason: "Every appointment needs a ride that was booked.", source: "Dan's road (MAS, ACBC rides)" },

    /* Eviction — the brief's own example, plus what Dan's road adds */
    { from: "eviction", pull: { category: "legal help, rights & safety" },    reason: "Legal aid before calling the landlord back.", source: "brief §4 example" },
    { from: "eviction", pull: { category: "housing & shelter" },              reason: "Shelter and rent-share programs.", source: "brief §4 example" },
    { from: "eviction", pull: { category: "clothing, household goods & shopping", subcategory: "storage" }, reason: "Somewhere to keep belongings if a move happens.", source: "brief §4 example" },
    { from: "eviction", pull: { category: "transportation & vehicle services", subcategory: "school" }, reason: "School transport for the kids if the home changes.", source: "brief §4 example" },
    { from: "eviction", pull: { category: "money, benefits & insurance" },    reason: "Rent-share, utility help, and benefits that hold the household.", source: "Dan's road (1115 waiver, DSS)" },

    /* No food */
    { from: "no-food", pull: { category: "food access & groceries" },         reason: "Pantries, blessing boxes, community meals today.", source: "brief §4; Dan's road" },
    { from: "no-food", pull: { category: "money, benefits & insurance" },     reason: "SNAP and expedited SNAP.", source: "Dan's road" },

    /* No ride */
    { from: "no-ride", pull: { category: "transportation & vehicle services" }, reason: "Medical, senior, and volunteer rides.", source: "Dan's road (MAS)" },
    { from: "no-ride", pull: { category: "health & medical care" },           reason: "The appointment the ride is for.", source: "Dan's road" },

    /* Benefits letter */
    { from: "benefits-letter", pull: { category: "money, benefits & insurance" }, reason: "The office that sent the letter.", source: "Dan's road (Medicaid work-rule notice)" },
    { from: "benefits-letter", pull: { category: "legal help, rights & safety" }, reason: "Appeal help, if the benefit is denied.", source: "brief §4" },

    /* Back to school */
    { from: "back-to-school", pull: { category: "education, libraries & learning" }, reason: "The school and its adult-return program.", source: "Dan's road (SUNY Broome, ReConnect)" },
    { from: "back-to-school", pull: { category: "jobs & employment" },        reason: "Vocational rehabilitation and the training plan.", source: "Dan's road (ACCES-VR)" },
    { from: "back-to-school", pull: { category: "disability & accessibility" }, reason: "The accessibility office and the plan that activates.", source: "Dan's road (ARO)" },
    { from: "back-to-school", pull: { category: "money, benefits & insurance" }, reason: "FAFSA, TAP, and old loans waking up.", source: "Dan's road (Nelnet)" },
    { from: "back-to-school", pull: { category: "transportation & vehicle services" }, reason: "Getting to class, or to the campus that hosts it.", source: "brief §4" },

    /* Load too much */
    { from: "load-too-much", pull: { category: "mental health" },             reason: "Counseling, when the load is the reason.", source: "Dan's road" },
    { from: "load-too-much", pull: { category: "disability & accessibility" }, reason: "A care manager or independent-living center that holds the list.", source: "Dan's road (STIC)" },
    { from: "load-too-much", pull: { category: "older adults & caregivers" }, reason: "Caregiver support, if the load includes caring for someone.", source: "brief §4" }
  ];

  /* ------------------------------------------------------------
     3. THE DOOR-PULLER.
     doorsFor(situationId, listings, { town }) → { direct, cross, missing }
     - direct: listings whose category matches the situation's own category
       (filled by the caller; if the caller does not pass one, direct is []).
     - cross:  listings matched by CROSS_TRIGGER_RULES for this situation.
     - missing: plain-words notes for any rule whose category matched no door.
     Dedupes by record id. Never invents a record.
     ------------------------------------------------------------ */
  function norm(s) { return String(s == null ? "" : s).toLowerCase().trim(); }

  /* ------------------------------------------------------------
     2b. DESK-ADDED — real-data adapter (Nov 25, 2026).
     The site's real lanes (master-r49 `lane` field) are not the
     category names the rules above were written against. This
     table translates rule category -> real lane(s). A rule whose
     name is already a real lane passes through unchanged.
     ------------------------------------------------------------ */
  var LANE_ALIASES = {
    /* r49 lane names kept; Pass-3 lane names added Nov 30, 2026
       (watch room matcher repair) — the master now files under
       the Pass-3 category names, so every rule category and every
       direct category from situation.html needs its Pass-3 lanes. */
    "recovery": ["Recovery", "Addiction & Recovery", "Meetings & Support Groups"],
    "mental health": ["Mental Health"],
    "health & medical care": ["Health", "Healthcare", "Dental, Vision & Hearing", "Medication & Coverage"],
    "transportation & vehicle services": ["Transportation", "Transportation & Getting Around", "Automotive & Vehicles"],
    "legal help, rights & safety": ["Legal", "Legal Help & Rights", "Safety & Crisis Help"],
    "housing & shelter": ["Housing/Shelter", "Housing", "Emergency Shelter", "Housing Vouchers & Application Help"],
    "clothing, household goods & shopping": ["Local Businesses & Services", "Everyday Essentials", "Shopping & Retail"],
    "money, benefits & insurance": ["Money & Bills", "Money, Bills & Benefits"],
    "food access & groceries": ["Food", "Food Assistance", "Community Meals", "Groceries & Food Stores"],
    "education, libraries & learning": ["Work & Education", "Community Organizations & Connections", "Education & Learning", "Community Organizations, Leaders & Groups"],
    "jobs & employment": ["Work & Education", "Employment & Careers"],
    "disability & accessibility": ["Disability", "Disability & Accessibility", "Peer Advocates, Care Managers & Navigators"],
    "older adults & caregivers": ["Seniors"],
    /* direct categories named by situation.html's mount config */
    "housing/shelter": ["Housing/Shelter", "Housing", "Emergency Shelter", "Housing Vouchers & Application Help"],
    "food": ["Food", "Food Assistance", "Community Meals", "Groceries & Food Stores"],
    "transportation": ["Transportation", "Transportation & Getting Around", "Automotive & Vehicles"],
    "money & bills": ["Money & Bills", "Money, Bills & Benefits"],
    "work & education": ["Work & Education", "Education & Learning", "Employment & Careers"]
  };

  function categoryMatches(recCategory, wantedCategory) {
    var lanes = LANE_ALIASES[norm(wantedCategory)] || [wantedCategory];
    for (var i = 0; i < lanes.length; i++) {
      if (norm(recCategory) === norm(lanes[i])) return true;
    }
    return false;
  }

  /* Town has no field of its own in the real record; it lives in
     the address ("550 Martin Hill Rd, Harpursville, NY 13787"). */
  function townFromAddress(address) {
    var m = /[,]\s*([A-Za-z][A-Za-z .'-]*?),\s*NY\b/.exec(String(address || ""));
    return m ? m[1].trim() : "";
  }

  /* Real shape -> the shape this file (and the Part 2 front-end)
     reads. Records already in the brief shape pass through. */
  function normalizeRecord(r) {
    /* Nov 30, 2026 (watch room): the union listings.json carries BOTH
       the brief shape (name) and the real shape (title/lane) — the old
       name-check passed those records through raw, so category stayed
       the app category ("Food pantry") and no rule ever matched.
       Normalize whenever a real-shape field is present; lane wins. */
    if (!r || (r.title === undefined && r.name === undefined)) return r;
    if (r._real) return r;
    var cross = [];
    if (r.cross) {
      cross = String(r.cross).split(";").map(function (x) { return x.trim(); })
        .filter(function (x) { return x.length > 0; });
    }
    return {
      id: r.id,
      name: r.title || r.name || "",
      category: r.lane || r.category || "",
      subcategory: r.sub || r.subcategory || "",
      town: townFromAddress(r.address),
      address: r.address || "",
      phone: r.phone || "",
      website: r.website || "",
      description: r.what || r.description || "",
      verified: /^(CONFIRMED|LIVE)/i.test(String(r.status || "")),
      "cross-lists": cross,
      hours: r.hours || "",
      cost: r.cost || "",
      _real: r
    };
  }

  function matchesRule(rec, rule) {
    var p = rule.pull || {};
    if (p.category && !categoryMatches(rec.category, p.category)) return false;
    if (p.subcategory && norm(rec.subcategory || "").indexOf(norm(p.subcategory)) === -1) return false;
    return true;
  }

  function inTown(rec, town) {
    if (!town) return true;
    return norm(rec.town) === norm(town);
  }

  function doorsFor(situationId, listings, opts) {
    opts = opts || {};
    listings = (listings || []).map(normalizeRecord);
    var town = opts.town || null;
    var out = { direct: [], cross: [], missing: [] };
    var seen = {};

    function add(bucket, rec) {
      if (!rec || !rec.id || seen[rec.id]) return;
      seen[rec.id] = true;
      bucket.push(rec);
    }

    if (opts.directCategory) {
      listings.forEach(function (r) {
        if (categoryMatches(r.category, opts.directCategory) && inTown(r, town)) add(out.direct, r);
      });
    }

    var rules = CROSS_TRIGGER_RULES.filter(function (r) { return r.from === situationId; });
    rules.forEach(function (rule) {
      var hits = listings.filter(function (r) {
        return matchesRule(r, rule) && inTown(r, town);
      });
      if (hits.length === 0) {
        out.missing.push(
          "We didn't find a listed " + rule.pull.category +
          (rule.pull.subcategory ? " (" + rule.pull.subcategory + ")" : "") +
          (town ? " in " + town : "") + " for: " + rule.reason
        );
      } else {
        hits.forEach(function (r) { add(out.cross, r); });
      }
    });

    return out;
  }

  window.hubRouter = {
    normalizeRecord: normalizeRecord,
    situations: function () { return SITUATIONS.slice(); },
    getSituation: function (id) {
      for (var i = 0; i < SITUATIONS.length; i++) if (SITUATIONS[i].id === id) return SITUATIONS[i];
      return null;
    },
    crossTriggerRules: function () { return CROSS_TRIGGER_RULES.slice(); },
    doorsFor: doorsFor
  };
})();