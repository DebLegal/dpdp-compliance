import type { R } from "./domain.ts";
import { createHash } from "node:crypto";
const digest = (s: string) => createHash("sha256").update(s).digest("hex");

// Opt-in operational tests. Only a reviewer determines regulatory applicability.
export const modules: Record<string, string[][]> = {
  Infrastructure: [
    [
      "Tenant separation",
      "System",
      "Compare two test workspaces with different membership. Confirm each list and export stays inside its workspace.",
      "Redacted test results and access matrix",
    ],
    [
      "Data protection",
      "System",
      "Trace an example record through storage, replication and backup. Record who can read each copy.",
      "Configuration extract and key access review",
    ],
    [
      "Traceability",
      "System",
      "Follow a test administrative edit from request to event history and verify retention.",
      "Redacted event trail and retention settings",
    ],
  ],
  Payments: [
    [
      "Transaction records",
      "Activity",
      "Separate reconciliation fields from support and analytics records. Check each retention trigger.",
      "Field inventory and sample deletion run",
    ],
    [
      "Provider oversight",
      "Vendor",
      "Trace a disputed transaction across support boundaries. Check access and escalation ownership.",
      "Redacted support trace and contract extract",
    ],
  ],
  Healthcare: [
    [
      "Care team access",
      "System",
      "Compare role assignments with a test care relationship and review emergency access.",
      "Role review and emergency access log",
    ],
    [
      "Secondary use",
      "Activity",
      "Trace the fields reused for research or analytics to a documented decision.",
      "Field lineage and approval record",
    ],
  ],
  Education: [
    [
      "Learner records",
      "Activity",
      "Check who can view progress and what happens at the end of enrolment.",
      "Synthetic learner journey and exit test",
    ],
  ],
  Workforce: [
    [
      "Staff departures",
      "System",
      "Follow one test departure through downstream access, archives and exceptions.",
      "Revocation ticket and access export",
    ],
  ],
};
export function gaps(w: R): R[] {
  return w.checks
    .filter(
      (t: R) =>
        t.active &&
        t.app !== "No" &&
        ["Gap", "Waiting", "Recheck"].includes(t.decision),
    )
    .map((t: R) => {
      const a = w.actions.find((x: R) => x.check === t.id);
      return {
        ...t,
        score: t.rating?.score || 0,
        actionStatus: a?.status || "Unassigned",
        actionId: a?.id,
      };
    })
    .sort((a: R, b: R) => b.score - a.score || a.title.localeCompare(b.title));
}
export function issues(w: R): R[] {
  const items: R[] = [];
  for (const t of w.checks)
    if (t.active && t.app === "Unknown")
      items.push({
        title: t.title,
        reason:
          t.subject === "pending"
            ? "Add the missing subject"
            : "Confirm applicability and reconcile the map",
        route: "scope",
        owner: w.scope.owner,
      });
  for (const f of w.flows) {
    const missing = [
      "owner",
      "purpose",
      "system",
      "destination",
      "retention",
      "deletion",
    ].filter((k) => !f[k]);
    if (missing.length)
      items.push({
        title: f.title,
        reason: "Confirm " + missing.join(", "),
        owner: f.owner,
        route: "map/" + f.id,
      });
  }
  for (const x of w.requests)
    if (!["Received", "Rejected"].includes(x.status))
      items.push({
        title: x.question,
        reason: x.status,
        owner: x.owner,
        due: x.due,
        route: "requests/" + x.id,
      });
  for (const x of w.queries || [])
    if (!x.closed) items.push({ ...x, route: "questions/" + x.id });
  return items;
}
export function register(w: R) {
  return [
    [
      "Finding",
      "State",
      "Business priority",
      "Owner",
      "Target",
      "Likelihood (1–3)",
      "Impact (1–3)",
      "Score (1–9)",
      "Escalation",
      "Next step",
      "Remediation",
    ],
    ...gaps(w).map((t) =>
      [
        t.title,
        t.decision,
        t.priority,
        t.owner,
        t.due,
        t.rating?.likelihood,
        t.rating?.impact,
        t.score || "Unrated",
        t.rating?.escalation,
        t.next,
        t.actionStatus,
      ].map((v) => String(v || "")),
    ),
  ];
}
export function fingerprint(w: R) {
  return digest(
    JSON.stringify([
      register(w),
      gaps(w).map((t) => [t.id, t.at, t.rating?.at, t.rating?.reason]),
      (w.queries || []).filter((x: R) => !x.closed).map((x: R) => x.id),
    ]),
  );
}
export function stages(w: R) {
  const checks = w.checks.filter((x: R) => x.active && x.app === "Yes");
  const verified = checks.filter((t: R) => t.decision === "Verified").length;
  const approved = w.questions.filter((q: R) => q.state === "Approved").length;
  const buyer = [
    "trust",
    "Buyer responses",
    approved + " / " + w.questions.length + " approved",
  ];
  const readiness = [
    ["scope", "Confirm scope", w.scope.owner ? "Recorded" : "Start here"],
    ["map", "Map processing", w.flows.length + " activities"],
    [
      "assessment",
      "Test controls",
      verified + " / " + checks.length + " verified",
    ],
    ["results", "Resolve findings", gaps(w).length + " open"],
  ];
  return [
    ...(w.service === "Enterprise trust response"
      ? [buyer, ...(w.scope.owner ? readiness : [])]
      : [...readiness, ...(w.questions.length ? [buyer] : [])]),
    [
      "reports",
      "Handover",
      w.releases.filter((r: R) => !r.flag && r.status === "Released").length +
        " current",
    ],
  ];
}
