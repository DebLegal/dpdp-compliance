import { modules, gaps, fingerprint, register } from "./review.ts";
import {
  id,
  need,
  client,
  work,
  add,
  now,
  day,
  valid,
  expand,
  supported,
  digest,
  refresh,
  type R,
} from "./domain.ts";
import { output, render, load, templateCopy } from "./files.ts";
import { legacy } from "./legacy.ts";
export async function change(
  ctx: R,
  b: Record<string, string>,
  file?: Express.Multer.File,
): Promise<R> {
  const { u, d, c, w, key, sampleMode = false } = ctx,
    owner = u.role === "Owner",
    actor = u.login;
  const pick = (names: string, required = "") => {
    const p: R = {};
    for (const k of names.split(" ")) {
      p[k] = b[k] || "";
      if (
        p[k] &&
        [
          "due",
          "refresh",
          "date",
          "revisit",
          "review",
          "start",
          "end",
        ].includes(k)
      )
        need(
          /^\d{4}-\d\d-\d\d$/.test(p[k]) &&
            new Date(p[k]).toISOString().startsWith(p[k]),
        );
    }
    for (const k of required.split(" ").filter(Boolean))
      need(p[k], "Enter " + k);
    return p;
  };
  const find = (list: R[], k = key) => {
    const x = list.find((r) => r.id === k);
    need(x, "Record not found");
    return x!;
  };
  const decide = (by?: string) => {
    need(owner || u.role === "Reviewer", "Reviewer access required");
    need(
      !by || by !== u.id || (owner && w.independent !== "Yes"),
      "A different reviewer is required",
    );
    return { reviewer: actor, at: now(), self: by === u.id };
  };
  switch (b.op) {
    case "profile":
      need(owner && !sampleMode);
      day(b.zone);
      Object.assign(d, pick("name role firm zone footer signoff", "name zone"));
      return {};
    case "definition":
      need(owner && !sampleMode && d.library[+b.index]);
      (d.versions ??= []).push({
        at: now(),
        actor,
        definition: structuredClone(d.library[+b.index]),
      });
      d.library[+b.index] = {
        ...d.library[+b.index],
        ...pick(
          "steps proof level criteria owner frequency",
          "steps proof level criteria",
        ),
      };
      return {};
    case "source":
      need(owner && !sampleMode);
      d.sources.push({
        id: id(),
        version:
          d.sources.filter(
            (x: R) => x.instrument === b.instrument && x.section === b.section,
          ).length + 1,
        ...pick(
          "instrument authority section url date start end quote interpretation scope review status",
          "instrument section status",
        ),
        actor,
        at: now(),
      });
      return {};
    case "migration": {
      need(owner && file);
      const rows = legacy(file!.buffer);
      for (const row of rows)
        need(
          !d.clients.some(
            (x: R) =>
              x.sample === sampleMode &&
              x.name.toLowerCase() === row.name.toLowerCase() &&
              x.origin !== digest(JSON.stringify(row)),
          ),
          "Conflicting client name. Resolve before migration.",
        );
      if (!b.confirm)
        return {
          preview: rows.map((r) => [
            r.name,
            r.map.length + " activities",
            "Unverified drafts",
          ]),
        };
      for (const row of rows) {
        const hash = digest(JSON.stringify(row));
        if (
          d.clients.some((x: R) => x.origin === hash && x.sample === sampleMode)
        )
          continue;
        const a = client(row.name, sampleMode);
        Object.assign(a, {
          origin: hash,
          sector: row.sector,
          owner: row.owner,
          legacy: row,
        });
        const e = work(d, {
          service: "DPDP readiness review",
          product: "Imported",
          environment: "Unknown",
          region: "Unknown",
        });
        for (const [
          title,
          data,
          owner,
          system,
          provider,
          destination,
          retention,
        ] of row.map) {
          const y = { id: id(), title: system },
            v = { id: id(), title: provider };
          if (system) e.systems.push(y);
          if (provider) e.vendors.push(v);
          e.flows.push({
            id: id(),
            title,
            data,
            owner,
            system: system ? y.id : "",
            provider: provider ? v.id : "",
            destination,
            retention,
          });
        }
        expand(e);
        e.scope.model = row.scope || "";
        for (const t of e.checks) t.imported = row.reviews[t.index] || "";
        row.trust.forEach((q: any) => {
          add(e, { question: q.question, answer: q.answer });
          e.questions.at(-1).state = "Draft";
        });
        a.work.push(e);
        d.clients.push(a);
      }
      return { path: "/clients" };
    }
    case "client": {
      need(owner);
      const a = Object.assign(
        client(pick("name", "name").name, sampleMode),
        pick("sector owner contact"),
      );
      d.clients.push(a);
      return { path: "/clients/" + a.id };
    }
  }
  need(c);
  if (b.op === "archive") {
    need(owner);
    c.archived = !c.archived;
    return {};
  }
  if (b.op === "purge") {
    need(
      owner && c.archived && b.confirm === "on" && b.exact === c.name,
      "Archive first and confirm the exact name.",
    );
    d.clients = d.clients.filter((x: R) => x.id !== c.id);
    for (const event of d.audit) if (event.client === c.id) delete event.reason;
    return { path: "/clients" };
  }
  need(!c.archived, "Restore this client first.");
  if (b.op === "engagement") {
    const x = work(
      d,
      pick(
        "service product environment region buyer owner due review independent",
        "service product environment region owner",
      ),
    );
    x.by = u.id;
    x.asOf = day(x.zone);
    expand(x);
    c.work.push(x);
    return { path: "/clients/" + c.id + "/work/" + x.id };
  }
  if (b.op === "money") {
    need(["Fee", "Payment", "Invoice"].includes(b.kind));
    need(owner && /^\d{1,10}(\.\d{1,2})?$/.test(b.amount));
    need(
      !c.money.some((x: R) => x.ref === b.ref && x.kind === b.kind),
      "Reference already recorded.",
    );
    c.money.push({
      ...pick("kind ref date", "kind ref date"),
      amount: Math.round(+b.amount * 100),
      id: id(),
    });
    return {};
  }
  need(w);
  const base = "/clients/" + c.id + "/work/" + w.id + "/",
    date = day(w.zone);
  const groups = () => {
    const all = ((b.support || "") + (b.extra || ""))
      .split(",")
      .filter(Boolean)
      .map((x) => x.split("|").filter(Boolean));
    for (const g of all)
      for (const k of g) {
        const e = find(c.proof, k);
        need(
          e.product === w.product &&
            e.environment === w.environment &&
            e.region === w.region,
          "Outside engagement scope",
        );
      }
    return all;
  };
  const dirty = (x: R) => {
    for (const r of w.releases) if (r.ids.includes(x.id)) r.flag = true;
  };
  switch (b.op) {
    case "module": {
      need(
        Object.hasOwn(modules, b.module) &&
          b.reason &&
          !w.library.some((d: R) => d.module === b.module),
        "Choose a new module and explain the scope decision.",
      );
      w.library = [
        ...w.library,
        ...modules[b.module].map(([title, level, steps, proof]) => ({
          title,
          level,
          steps,
          proof,
          criteria: "Confirm the full test with current operational evidence",
          owner: w.owner,
          frequency: "At each engagement review",
          module: b.module,
          reason: b.reason,
          ...decide(w.by),
        })),
      ];
      expand(w);
      break;
    }
    case "query": {
      (w.queries ??= []).push({
        ...pick("title owner due reason", "title owner due reason"),
        id: id(),
        by: u.id,
        status: "Open",
      });
      break;
    }
    case "resolve": {
      const item = find(w.queries || []);
      need(!item.closed && b.note, "Document the resolution.");
      Object.assign(item, {
        closed: true,
        status: "Resolved",
        note: b.note,
        ...decide(item.by),
      });
      break;
    }
    case "rate": {
      const t = find(w.checks);
      need(
        gaps(w).some((x) => x.id === t.id) &&
          ["1", "2", "3"].includes(b.likelihood) &&
          ["1", "2", "3"].includes(b.impact) &&
          b.reason &&
          ["None", "Management review", "Buyer blocker"].includes(b.escalation),
        "Record both ratings and the business reason.",
      );
      t.rating = {
        ...pick("likelihood impact escalation reason"),
        score: +b.likelihood * +b.impact,
        by: u.id,
        actor,
        at: now(),
      };
      (t.ratings ??= []).push(t.rating);
      break;
    }
    case "plan": {
      const t = find(w.checks);
      need(
        gaps(w).some((x) => x.id === t.id) &&
          !w.actions.some((x: R) => x.check === t.id),
        "Only one linked action per finding.",
      );
      const a = {
        id: id(),
        title: t.title,
        check: t.id,
        by: u.id,
        status: "Open",
        groups: t.groups,
        ...pick(
          "owner due observation consequence priority reason action test",
          "owner due observation consequence priority reason action test",
        ),
      };
      w.actions.push(a);
      return { path: base + "actions/" + a.id };
    }
    case "sign": {
      const all = gaps(w);
      need(
        all.length && all.every((t) => t.score) && b.reason && b.confirm,
        "Rate all open findings and confirm the decision.",
      );
      const own = all.some((t) => t.rating.by === u.id);
      (w.signoffs ??= []).push({
        hash: fingerprint(w),
        rows: register(w),
        reason: b.reason,
        ...decide(own ? u.id : undefined),
      });
      break;
    }
    case "reuse": {
      const q = find(w.questions),
        source = find(
          c.work
            .filter((x: R) =>
              ["product", "region", "environment", "buyer"].every(
                (k) => x[k] === w[k],
              ),
            )
            .flatMap((x: R) => x.questions),
          b.source,
        );
      need(
        source.id !== q.id &&
          source.question === q.question &&
          source.state === "Approved" &&
          valid(c, w, source),
        "No eligible match",
      );
      dirty(q);
      Object.assign(q, {
        answer: source.answer,
        qualification: source.qualification,
        reused: source.id,
        state: "Draft",
        by: u.id,
        firstDraft: q.firstDraft || now(),
      });
      break;
    }
    case "question":
      add(w, pick("question code section format", "question"));
      return { path: base + "trust/" + w.questions.at(-1).id };
    case "import": {
      need(file, "Choose a workbook");
      const f = file!,
        hash = digest(f.buffer);
      const { rows, warnings } = await load(
        f.buffer,
        f.originalname,
        b.mapping,
        b.selected,
      );
      need(
        rows.every((r) => !r.product || r.product === w.product),
        "Product must match engagement.",
      );
      if (!b.confirm)
        return {
          preview: [
            [rows.length + " rows", ...warnings],
            ...rows.map((r) => Object.values(r)),
          ],
        };
      need(!w.batches.some((x: R) => x.hash === hash), "Already imported");
      w.batches.push({
        hash,
        original: f.buffer.toString("base64"),
        at: now(),
      });
      for (const r of rows) add(w, { ...r, batch: hash });
      break;
    }
    case "claim":
    case "draft":
    case "approve":
    case "withdraw": {
      const q = find(w.questions);
      if (b.op === "approve") {
        need(
          q.state === "Ready for review" &&
            q.answer &&
            valid(c, w, q) &&
            w.buyer &&
            b.confirm,
          "Check buyer, claims, evidence and exact wording.",
        );
        need(
          !q.claims.some((t: R) => t.result === "Negative") ||
            /^no\b/i.test(q.answer),
          "Begin a negative response with No.",
        );
        need(
          !q.claims.some((t: R) => t.result !== "Confirmed") || q.qualification,
          "Include limitations.",
        );
        q.state = "Approved";
        q.versions.push({
          ...decide(q.by),
          answer: q.answer,
          qualification: q.qualification,
          claims: structuredClone(q.claims),
          audience: w.buyer,
        });
        break;
      }
      dirty(q);
      q.by = u.id;
      if (b.op === "claim") {
        const t: R = {
          ...pick("text result limit", "text result"),
          groups: groups(),
          id: id(),
        };
        need(
          ["Confirmed", "Negative", "Qualified", "Unknown"].includes(t.result),
        );
        if (b.replace) {
          find(q.claims, b.replace);
          q.claims = q.claims.filter((x: R) => x.id !== b.replace);
        }
        q.claims.push(t);
        q.state = "Draft";
      } else if (b.op === "withdraw") q.state = "Withdrawn";
      else {
        Object.assign(
          q,
          pick("answer qualification topic owner next due", "answer"),
        );
        q.firstDraft ??= now();
        q.state = valid(c, w, q) ? "Ready for review" : "Evidence needed";
      }
      break;
    }
    case "proof": {
      const prev = b.previous ? find(c.proof, b.previous) : null;
      const e = pick(
        "title system owner date locator observation limit refresh audience kind",
        "title owner date locator observation refresh kind",
      );
      need(["Policy", "Operational"].includes(e.kind));
      need(e.date <= date && e.refresh >= e.date, "Check evidence dates.");
      if (prev) {
        need(
          prev.product === w.product &&
            prev.region === w.region &&
            prev.environment === w.environment &&
            !prev.invalid,
        );
        prev.invalid = "Superseded";
      }
      c.proof.push({
        ...e,
        id: id(),
        version: (prev?.version || 0) + 1,
        previous: prev?.id,
        product: w.product,
        environment: w.environment,
        region: w.region,
        reviewer: actor,
      });
      break;
    }
    case "dispute": {
      const e = find(c.proof);
      need(
        e.product === w.product &&
          e.region === w.region &&
          e.environment === w.environment &&
          !e.invalid,
      );
      e.invalid = "Disputed";
      break;
    }
    case "scope":
      w.scope = pick(
        "model channels people geography children vendors overseas ai sector licences notices retention incident reason owner",
        "owner reason",
      );
      for (const t of w.checks)
        if (t.decision === "Verified") {
          dirty(t);
          t.decision = "Recheck";
        }
      expand(w);
      break;
    case "pin":
      need(owner && b.reason);
      w.library = [...d.library, ...w.library.filter((x: R) => x.module)];
      for (const t of w.checks) {
        dirty(t);
        t.decision = "Unreviewed";
      }
      expand(w);
      break;
    case "system":
      w.systems.push({ id: id(), ...pick("title owner location", "title") });
      expand(w);
      break;
    case "vendor":
      w.vendors.push({
        id: id(),
        ...pick(
          "title role service contract subprocessors locations exit terms review",
          "title",
        ),
      });
      expand(w);
      break;
    case "route": {
      const f = find(w.flows);
      const r = pick(
        "system provider destination",
        "system provider destination",
      );
      find(w.systems, r.system);
      find(w.vendors, r.provider);
      need(
        !(f.routes || []).some(
          (x: R) =>
            x.system === r.system &&
            x.provider === r.provider &&
            x.destination === r.destination,
        ),
        "Already mapped",
      );
      (f.routes ??= []).push({ ...r, id: id() });
      for (const t of w.checks)
        if (t.subject === f.id && t.decision === "Verified") {
          dirty(t);
          t.decision = "Recheck";
        }
      break;
    }
    case "reviseFlow":
    case "flow": {
      const f = pick(
        "title purpose team owner source channel people data ground notice recipients system provider destination retention trigger deletion backup children overseas ai",
        "title",
      );
      if (f.system) find(w.systems, f.system);
      if (f.provider) find(w.vendors, f.provider);
      if (b.op === "reviseFlow") {
        const old = find(w.flows);
        need(b.reason, "Explain the change to this activity.");
        const { versions, ...before } = old;
        old.versions = [
          ...(versions || []),
          { before, at: now(), actor, reason: b.reason },
        ];
        Object.assign(old, f);
        for (const t of w.checks)
          if (t.subject === old.id && t.decision === "Verified") {
            dirty(t);
            t.decision = "Recheck";
          }
      } else w.flows.push({ ...f, id: id(), groups: groups() });
      expand(w);
      break;
    }
    case "review": {
      const t = find(w.checks),
        p = pick(
          "decision note owner priority reason next due",
          "decision note",
        );
      need(
        t.active &&
          ["Gap", "Waiting", "Excluded", "Verified"].includes(p.decision),
      );
      delete t.rating;
      t.groups = groups();
      if (p.decision === "Verified")
        need(
          t.app === "Yes" && supported(c, w, t),
          "Current operational evidence and confirmed scope required",
        );
      else if (p.decision === "Excluded")
        need(p.reason, "Give exclusion reason");
      else
        need(
          p.owner && p.due && p.priority && p.reason && p.next,
          "Add owner, priority, reason, deadline and next step",
        );
      dirty(t);
      (t.history ??= []).push({
        ...p,
        ...decide(t.by || w.by || u.id),
        groups: t.groups,
      });
      Object.assign(t, p, t.history.at(-1));
      break;
    }
    case "request": {
      const p = pick(
        "owner question reason proof range redaction due",
        "owner question reason proof range redaction due",
      );
      need(
        !w.requests.some(
          (r: R) =>
            r.owner === p.owner &&
            r.proof === p.proof &&
            !["Received", "Rejected"].includes(r.status),
        ),
        "Outstanding request exists",
      );
      w.requests.push({ ...p, id: id(), status: "Draft" });
      break;
    }
    case "progress": {
      const t = find(w.requests);
      need(b.status !== "Rejected" || b.reason);
      t.status = b.status;
      t.response = b.reason;
      break;
    }
    case "action":
      w.actions.push({
        ...pick(
          "title observation consequence action priority reason owner due test",
          "title observation consequence action priority reason owner due test",
        ),
        id: id(),
        groups: groups(),
        status: "Open",
        by: u.id,
      });
      break;
    case "retest": {
      const t = find(w.actions);
      need(b.note && ["Closed", "Accepted", "Reopened"].includes(b.status));
      if (b.status === "Closed") need(b.proof, "Document closure proof");
      if (b.status === "Accepted") need(b.revisit > date);
      const retest = { ...pick("note proof revisit status"), ...decide(t.by) };
      (t.retests ??= []).push(retest);
      Object.assign(t, retest);
      break;
    }
    case "cycle": {
      if (w.cycles.some((x: R) => x.date === date)) break;
      const prev = w.cycles.at(-1)?.items || {},
        items: R = {},
        changes = [];
      for (const a of w.actions) {
        items[a.id] = JSON.stringify(a);
        if (prev[a.id] !== items[a.id])
          changes.push(
            a.title + " " + (!prev[a.id] ? "New " : "Changed ") + a.status,
          );
      }
      w.cycles.push({
        id: id(),
        date,
        items,
        changes: changes.join(", "),
        upcoming: c.proof
          .filter(
            (e: R) =>
              !e.invalid &&
              e.product === w.product &&
              Date.parse(e.refresh) - Date.parse(date) <= 31 * 86400000,
          )
          .map((e: R) => e.title + " " + e.refresh)
          .join(", "),
        requests: w.requests.filter((x: R) => x.status !== "Received").length,
        next: b.next,
      });
      break;
    }
    case "prepare":
    case "release": {
      if (b.type === "Gap_Register" && b.op === "release")
        need(
          w.signoffs?.at(-1)?.hash === fingerprint(w),
          "Review and sign the current register in Results first.",
        );
      const out: R =
        b.type === "Buyer_Template_Copy"
          ? await templateCopy(w)
          : output(c, w, d, b.type);
      const meta = [
        c.name,
        b.type,
        w.product,
        date,
        "Released v" + (w.releases.length + 1),
      ];
      const footer = [d.name, d.role, d.signoff, d.footer].filter(Boolean);
      if (b.op === "prepare")
        return {
          preview: [
            [out.audience, out.omitted + " withheld"],
            ...(out.ext === "pdf" ? [meta, footer] : []),
            ...out.rows,
          ],
        };
      need(
        b.confirm &&
          (!out.omitted || b.partial) &&
          out.audience &&
          out.rows.length > 1,
        "Confirm release and partial delivery where needed. Empty output cannot be released.",
      );
      const v = w.releases.length + 1,
        filename =
          b.type +
          (out.omitted ? "_Partial" : "") +
          "_v" +
          v +
          "_" +
          date +
          "." +
          out.ext;
      if (w.independent === "Yes" && b.type.startsWith("Buyer_"))
        need(
          !w.questions.some((q: R) => q.state === "Approved" && q.by === u.id),
          "Independent release required",
        );
      const bytes =
        out.bytes ||
        (await render(
          out,
          [c.name, b.type, w.product, date, "Released v" + v].join(" / "),
          [d.name, d.role, d.signoff, d.footer].join(" "),
        ));
      for (const r of w.releases)
        if (
          r.type === b.type &&
          r.status === "Released" &&
          r.audience === out.audience
        )
          r.status = "Superseded";
      w.releases.push({
        type: b.type,
        omitted: out.omitted,
        redaction: "Selected fields only",
        reviewedAt: now(),
        ...decide(w.by || u.id),
        id: id(),
        ids: out.ids,
        filename,
        audience: out.audience,
        data: bytes.toString("base64"),
        hash: digest(bytes),
        status: "Released",
        revision: ctx.revision,
        shared:
          b.shared === "on" &&
          out.audience === "Client" &&
          !b.type.startsWith("Buyer_"),
      });
      break;
    }
    case "recall":
      decide();
      find(w.releases).status = "Withdrawn";
      break;
    default:
      throw Error("Unknown operation");
  }
  const affected: Record<string, string[]> = {
    reviseFlow: ["Data_Map", "Readiness_Review"],
    flow: ["Data_Map", "Readiness_Review"],
    route: ["Data_Map", "Readiness_Review"],
    module: ["Readiness_Review"],
    scope: ["Readiness_Review"],
    plan: ["Readiness_Review", "Action_Plan"],
    action: ["Readiness_Review", "Action_Plan"],
    retest: ["Readiness_Review", "Action_Plan"],
  };
  for (const r of w.releases)
    if (affected[b.op]?.includes?.(r.type)) r.flag = true;
  for (const x of c.work) {
    refresh(c, x);
    if (x.signoffs?.length && x.signoffs.at(-1).hash !== fingerprint(x))
      for (const r of x.releases) if (r.type === "Gap_Register") r.flag = true;
  }
  return {};
}
