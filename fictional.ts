import { add, client, work, expand, day, id, type R } from "./domain.ts";

export function seedDemo(s: R, clock = new Date()) {
  if (s.demoVersion) return;
  const at = clock.toISOString();
  const date = (offset: number) =>
    new Date(Date.parse(day(s.zone, clock)) + offset * 86400000)
      .toISOString()
      .slice(0, 10);
  const reviewer = "Fictional reviewer";
  for (const mango of [true, false]) {
    const name = mango ? "MangoBay Cloud" : "Pinebridge Demo";
    const existing = s.clients.find((x: R) => x.sample && x.name === name);
    const c = existing || client(name, true);
    if (!existing) s.clients.push(c);
    c.sector ||= mango ? "B2B software" : "Workforce training";
    c.owner ||= mango ? "Operations lead" : "Training lead";
    c.contact ||= mango
      ? "ops@mangobay.example"
      : "training@pinebridge.example";
    const product = mango ? "Desk" : "Learning Hub";
    const w = work(s, {
      service: mango ? "Enterprise trust response" : "DPDP readiness review",
      product,
      environment: "Production",
      region: "India",
      buyer: mango ? "Fictional buyer · Banyan Retail" : "",
      owner: c.owner,
      due: date(mango ? 1 : 10),
      review: date(25),
      asOf: date(0),
    });
    c.work.unshift(w);
    w.scope = {
      model: c.sector,
      channels: "Web portal",
      people: mango ? "Business users" : "Adult staff",
      geography: "India",
      children: "No",
      vendors: "Yes",
      overseas: mango ? "Yes" : "Unknown",
      ai: mango ? "Yes" : "No",
      owner: c.owner,
      reason: "Access limited to adult employees of client companies.",
      retention: "Review at contract end",
      incident: "Duty manager",
      sector: c.sector,
    };
    const system = {
      id: id(),
      title: mango ? "Support console" : "Course portal",
      owner: "Engineering",
      location: "Mumbai",
    };
    const vendor = {
      id: id(),
      title: mango ? "Fictional Kora Relay" : "Fictional Hillpost",
      role: "Processor",
      service: "Transactional email",
      locations: "India",
      terms: "Confirm deletion after exit",
      review: date(12),
    };
    w.systems.push(system);
    w.vendors.push(vendor);
    w.flows.push({
      id: id(),
      title: mango ? "Support intake" : "Course registration",
      purpose: mango ? "Resolve service tickets" : "Enrol staff in training",
      owner: c.owner,
      source: "User",
      channel: "Web portal",
      people: w.scope.people,
      data: "Business email and organisation",
      system: system.id,
      provider: vendor.id,
      destination: "India",
      retention: "90 days after closure",
      deletion: "Scheduled purge",
      backup: "Awaiting confirmation",
    });
    expand(w);
    const records = [
      ["Field inventory", "Only the listed business fields were collected."],
      ["Preference test", "Withdrawal reached the notification queue."],
      ["Purge log", "The sample ticket was removed from primary storage."],
      [
        "Access review",
        "A quarterly review covered all sampled console administrators and removed obsolete roles.",
      ],
      ["Incident drill", "The duty manager acknowledged the exercise."],
      ["Restore test", "A synthetic workspace was restored successfully."],
    ];
    for (const [i, [title, observation]] of records.entries()) {
      const e = {
        title,
        observation,
        id: id(),
        product,
        environment: w.environment,
        region: w.region,
        system: system.title,
        owner: "Engineering",
        kind: "Operational",
        version: 1,
        locator: "Fictional test log / entry " + (i + 1),
        date: date(-7),
        refresh: date(i === 3 ? 5 : 75),
        reviewer,
        audience: "Internal",
        limit: "Sampled production configuration only",
      };
      c.proof.push(e);
      const t = w.checks[i];
      Object.assign(t, {
        groups: [[e.id]],
        decision: "Verified",
        reviewer,
        at,
        note: observation,
        owner: e.owner,
      });
    }
    for (const [i, next] of [
      "Test a request through completion",
      "Assign a grievance deputy",
      "Obtain exit terms",
      "Confirm overseas support locations",
    ].entries()) {
      const t = w.checks[[6, 7, 9, 10][i]];
      if (t.app !== "Yes") continue;
      Object.assign(t, {
        decision: i < 2 ? "Gap" : "Waiting",
        owner: i === 0 ? "Engineering" : c.owner,
        due: date([-2, 0, 3, 7][i]),
        priority: i === 0 ? "High" : "Medium",
        next,
        note: "No current record of this step.",
        reason: "Required for client review",
        reviewer,
        at,
      });
      if (i === 0)
        w.actions.push({
          id: id(),
          check: t.id,
          title: t.title,
          action: next,
          observation: t.note,
          consequence: "Completion may be missed",
          test: "Reconcile a synthetic case with the closure log",
          owner: t.owner,
          due: t.due,
          priority: t.priority,
          status: "Open",
        });
    }
    w.requests.push({
      id: id(),
      question: "When are backup copies removed?",
      owner: "Engineering",
      proof: "Redacted backup settings and one purge log",
      range: "Last 30 days",
      redaction: "Remove names, addresses and tokens.",
      reason: "Confirm retention after closure",
      due: date(2),
      status: "Requested",
    });
    if (mango) {
      const access = c.proof.at(-3);
      for (const [i, question] of [
        "Are administrator roles reviewed quarterly?",
        "Are obsolete permissions removed?",
        "Does deletion cover all backups?",
        "Where are support tickets stored?",
      ].entries()) {
        add(w, {
          code: "00" + (i + 1),
          question,
          product,
          format: "Text",
          owner: "Engineering",
          due: w.due,
        });
        const q = w.questions.at(-1);
        if (i < 2) {
          q.answer = i
            ? "Yes, obsolete roles were removed in the sampled review."
            : "Yes, the sampled production console was reviewed quarterly.";
          q.claims = [
            {
              id: id(),
              text: q.answer,
              result: "Confirmed",
              groups: [[access.id]],
            },
          ];
          q.state = "Approved";
          q.versions.push({
            reviewer,
            at,
            answer: q.answer,
            claims: structuredClone(q.claims),
            audience: w.buyer,
          });
        } else if (i === 2) {
          q.state = "Evidence needed";
          q.next = "Confirm backup schedule";
        }
      }
    } else {
      w.queries = [
        {
          id: id(),
          title: "Does overseas support access course records?",
          owner: "Training lead",
          reason: "Confirm scope with the provider",
          due: date(4),
          status: "Open",
        },
      ];
    }
    s.audit.push({
      client: c.id,
      work: w.id,
      at,
      actor: reviewer,
      op: "Fictional training scenario",
    });
  }
  s.demoVersion = 1;
}
