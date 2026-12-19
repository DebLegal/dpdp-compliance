import { type R, topic, freshness, supported, need } from "./domain.ts";
export interface LocalTools {
  organise: (q: R) => { topic: string; claims: string[] };
  match: (q: R) => R[];
  draft: (q: R) => string;
  review: (q: R) => string[];
  request: (q: R) => string;
}
// Local suggestions only. No prompts or credentials leave this process.
export function localTools(c: R, w: R): LocalTools {
  need(c.work.some((r: R) => r.id === w.id));
  const allowed = (q: R) => {
    need(w.questions.includes(q));
    return q;
  };
  const review = (q: R) =>
    allowed(q)
      .claims.filter((x: R) => !supported(c, w, x) || x.result === "Unknown")
      .map((x: R) => "Needs evidence · " + x.text);
  return {
    organise: (q) => ({
      topic: topic(allowed(q).question),
      claims: q.question
        .split(/\band\b|[;?]/i)
        .map((s: string) => s.trim())
        .filter(Boolean),
    }),
    match: (q) =>
      c.proof
        .filter(
          (x: R) =>
            freshness(c, w, x.id) === "Current" &&
            x.kind === "Operational" &&
            x.title
              .toLowerCase()
              .split(/\s+/)
              .some(
                (k: string) =>
                  k.length > 3 && allowed(q).question.toLowerCase().includes(k),
              ),
        )
        .map((x: R) => ({
          id: x.id,
          title: x.title,
          version: x.version,
          locator: x.locator,
        })),
    draft: (q) =>
      review(q).length || !q.claims.length
        ? "Needs evidence"
        : q.claims
            .map(
              (x: R) =>
                (x.result === "Negative" ? "Not confirmed: " : "") +
                x.text +
                (x.limit ? " — " + x.limit : ""),
            )
            .join(". "),
    review,
    request: (q) =>
      "Please provide a redacted test record for " +
      allowed(q).question +
      " Include the test date and scope (" +
      w.product +
      ", " +
      w.environment +
      ", " +
      w.region +
      ").",
  };
}
