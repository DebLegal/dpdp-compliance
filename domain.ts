import { fingerprint } from "./review.ts";
export const prompts = [
  [
    "Collection purpose",
    "Compare the purpose shown with each field requested",
    "Dated screen and field inventory",
  ],
  [
    "Choice withdrawal",
    "Trace a test withdrawal into downstream tools",
    "Test record and resulting state",
  ],
  [
    "Retention",
    "Follow one synthetic record past its deletion trigger",
    "Schedule, deletion run and exception",
  ],
  [
    "Privileged access",
    "Sample access and confirm the last review",
    "Access export and reviewer decision",
  ],
  [
    "Incident response",
    "Walk through escalation and unresolved handoffs",
    "Exercise log and actions",
  ],
  [
    "Recovery",
    "Review a restore exercise against intended scope",
    "Restore result and approval",
  ],
  [
    "Individual requests",
    "Trace intake, identity checks and completion",
    "Redacted case history",
  ],
  [
    "Grievance handling",
    "Test published routes and internal ownership",
    "Contact screen and ticket",
  ],
  [
    "Children",
    "Review how age-related decisions are applied",
    "Product decision and test path",
  ],
  [
    "Vendors",
    "Compare instructions with actual service access",
    "Contract extract and system map",
  ],
  [
    "Overseas access",
    "Reconcile support access with declared locations",
    "Access records and hosting configuration",
  ],
  [
    "AI processing",
    "Trace prompt data, provider retention and permitted use",
    "Configuration, review and test trace",
  ],
];
import { createHash, randomUUID } from "node:crypto";
export type R = Record<string, any>;
export const id = () => randomUUID(),
  now = () => new Date().toISOString(),
  day = (zone = "Asia/Kolkata", date = new Date()) =>
    date.toLocaleDateString("sv-SE", { timeZone: zone }),
  digest = (data: string | Buffer) =>
    createHash("sha256").update(data).digest("hex");
export function need(
  ok: any,
  message = "Check required fields and permissions.",
) {
  if (!ok) throw Error(message);
}
export const flags = ["children", "vendors", "overseas", "ai"];
export function initial(): R {
  return {
    name: "Debarshi Roy Choudhury",
    role: "Founder",
    zone: "Asia/Kolkata",
    clients: [],
    sources: [],
    library: prompts.map(([title, steps, proof], i) => ({
      title,
      steps,
      proof,
      level: i === 9 ? "Vendor" : i === 0 ? "Activity" : "Product",
      criteria: "Confirm the test with current operational proof",
      owner: "Product lead",
      frequency: "Quarterly",
    })),
    audit: [],
  };
}
export function client(name: string, sample = false): R {
  return { name, id: id(), sample, work: [], proof: [], money: [] };
}
export function work(s: R, p: R): R {
  return {
    ...p,
    id: id(),
    zone: s.zone,
    library: s.library,
    scope: {},
    flows: [],
    systems: [],
    vendors: [],
    questions: [],
    batches: [],
    checks: [],
    requests: [],
    actions: [],
    releases: [],
    cycles: [],
    jobs: [],
  };
}
export function expand(w: R) {
  for (const t of w.checks) t.active = false;
  w.library.forEach((d: R, i: number) => {
    const flag = flags[i - 8],
      contradiction =
        (i === 9 && w.vendors.length) ||
        w.flows.some((f: R) => flag && f[flag] === "Yes");
    const a = !flag
      ? "Yes"
      : contradiction && w.scope[flag] !== "Yes"
        ? "Unknown"
        : w.scope[flag] || "Unknown";
    const subjects: R[] = (
      { Vendor: w.vendors, Activity: w.flows, System: w.systems } as R
    )[d.level] || [
      {
        id: w.id,
        title: d.level === "Organisation" ? "Organisation" : w.product,
      },
    ];
    for (const x of subjects.length
      ? subjects
      : [{ id: "pending", title: "Subject needed" }]) {
      let t = w.checks.find((r: R) => r.index === i && r.subject === x.id);
      if (!t) {
        t = { id: id(), index: i, subject: x.id, decision: "Unreviewed" };
        w.checks.push(t);
      }
      Object.assign(t, {
        title: d.title + " · " + x.title,
        active: true,
        app: a === "No" ? a : x.id === "pending" ? "Unknown" : a,
      });
    }
  });
}
export function freshness(c: R, w: R, ref: string, date = day(w.zone)) {
  const e = c.proof.find((x: R) => x.id === ref);
  if (
    !e ||
    e.product !== w.product ||
    e.environment !== w.environment ||
    e.region !== w.region
  )
    return "Missing";
  if (e.invalid) return e.invalid;
  return e.refresh < date ? "Expired" : "Current";
}
export function supported(c: R, w: R, t: R, date = day(w.zone)) {
  return (
    !!t.groups?.length &&
    t.groups.every((g: string[]) =>
      g.some(
        (k) =>
          freshness(c, w, k, date) === "Current" &&
          c.proof.find((e: R) => e.id === k).kind === "Operational",
      ),
    )
  );
}
export function valid(c: R, w: R, q: R, date = day(w.zone)) {
  return (
    !!q.claims.length &&
    q.claims.every(
      (t: R) =>
        t.result !== "Unknown" &&
        supported(c, w, t, date) &&
        (!(t.result === "Qualified") || t.limit),
    ) &&
    (!/^\s*yes\b/i.test(q.answer) ||
      q.claims.every((t: R) => t.result === "Confirmed"))
  );
}
export function refresh(c: R, w: R, date = day(w.zone)) {
  const changed: string[] = [];
  for (const t of w.checks)
    if (
      t.decision === "Verified" &&
      (!supported(c, w, t, date) || !t.active || t.app !== "Yes")
    ) {
      t.decision = "Recheck";
      changed.push(t.id);
    }
  for (const q of w.questions)
    if (q.state === "Approved" && !valid(c, w, q, date)) {
      q.state = "Recheck";
      changed.push(q.id);
    }
  for (const a of w.actions)
    if (a.status === "Accepted" && a.revisit < date) a.status = "Reopened";
  for (const r of w.releases)
    if (
      (r.type === "Gap_Register" &&
        w.signoffs?.at(-1)?.hash !== fingerprint(w)) ||
      r.ids.some((k: string) => changed.includes(k))
    )
      r.flag = true;
  return changed;
}
export function coverage(w: R) {
  const all = w.checks.filter(
      (x: R) => x.active && x.app === "Yes" && x.decision !== "Excluded",
    ),
    n = all.length,
    v = all.filter((t: R) => t.decision === "Verified").length;
  return {
    display: n
      ? v + "/" + n + " · " + Math.round((v * 100) / n) + "%"
      : "No checks in scope",
    pending: w.checks.filter((t: R) => t.active && t.app === "Unknown").length,
    open: all.filter((t: R) =>
      ["Gap", "Waiting", "Recheck"].includes(t.decision),
    ).length,
  };
}
export function add(w: R, p: R) {
  w.questions.push({
    ...p,
    id: id(),
    state: "New",
    created: now(),
    claims: [],
    topic: topic(p.question),
    versions: [],
  });
}
export function topic(q: string) {
  return (
    [
      "Privacy",
      "Access",
      "Encryption",
      "Retention",
      "Incident",
      "Vendor",
      "Continuity",
      "AI",
    ].find((k) => new RegExp("\\b" + k.slice(0, 6), "i").test(q)) || "Other"
  );
}
export function sample(s: R) {
  if (s.clients.some((c: R) => c.sample)) return;
  for (const name of ["MangoBay Cloud", "Pinebridge Demo"]) {
    const c = client(name, true);
    s.clients.push(c);
    const w = work(s, {
      product: "Desk",
      environment: "Production",
      region: "India",
      buyer: "Fictional buyer",
      service: "Enterprise trust response",
      owner: "Engineering",
      due: day(s.zone, new Date(Date.now() + 86400000)),
    });
    c.work.push(w);
    if (name.startsWith("Mango"))
      for (const question of [
        "Is access reviewed?",
        "Are backups included in deletion?",
      ])
        add(w, { question, state: "New" });
  }
}
export function totals(c: R) {
  const sum = (kind: string) =>
    c.money
      .filter((x: R) => x.kind === kind)
      .reduce((n: number, x: R) => n + x.amount, 0);
  return [sum("Invoice"), sum("Payment"), sum("Invoice") - sum("Payment")];
}

export function runDue(s: R, clock = new Date()) {
  let count = 0;
  for (const c of s.clients)
    for (const w of c.work) {
      const date = day(w.zone, clock);
      if (w.jobs.some((j: R) => j.date === date)) continue;
      const changed = refresh(c, w, date);
      w.jobs.push({
        id: id(),
        date,
        at: clock.toISOString(),
        changed,
        status: "Completed",
      });
      s.audit.push({
        at: clock.toISOString(),
        actor: "System",
        op: "Daily freshness review",
        client: c.id,
        work: w.id,
        reason: changed.length + " decisions need review",
      });
      count++;
    }
  return count;
}
