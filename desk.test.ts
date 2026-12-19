import { test, expect } from "vitest";
import {
  client,
  initial,
  work,
  expand,
  coverage,
  day,
  refresh,
  valid,
  flags,
  totals,
  type R,
} from "./domain.ts";
import { change } from "./commands.ts";
import { load, headers, output, sheet } from "./files.ts";
import { legacy } from "./legacy.ts";
import Excel from "exceljs";
function fixture() {
  const c = client("Example"),
    d = initial(),
    w = work(d, {
      product: "A",
      environment: "Production",
      region: "IN",
      buyer: "One",
    });
  d.clients.push(c);
  c.work.push(w);
  w.flows.push({ id: "flow", title: "Register" });
  w.vendors.push({ id: "vendor", title: "One" });
  w.scope = { children: "No", ai: "Yes", vendors: "Yes", overseas: "Yes" };
  expand(w);
  for (const k of ["a", "b"])
    c.proof.push({
      id: k,
      kind: "Operational",
      product: "A",
      region: "IN",
      environment: "Production",
      refresh: k === "a" ? "2026-12-19" : "2099-01-01",
    });
  return { c, w, d, u: { role: "Owner", login: "Owner", id: "owner" } };
}
test("coverage, midnight and immutable history", () => {
  const { c, w } = fixture();
  w.checks
    .filter((x: R) => x.app === "Yes")
    .forEach((x: R, i: number) => {
      x.groups = [[i ? "b" : "a"]];
      x.decision =
        i < 6 ? "Verified" : i < 8 ? "Gap" : i < 10 ? "Waiting" : "Unreviewed";
    });
  const frozen = coverage(w);
  expect(frozen).toEqual({ display: "6/11 · 55%", pending: 0, open: 4 });
  for (const minute of [29, 30]) {
    const date = day(w.zone, new Date("2026-12-19T18:" + minute + ":00Z"));
    refresh(c, w, date);
    expect(coverage(w).open).toBe(minute === 29 ? 4 : 5);
  }
  expect(coverage(w).display).toBe("5/11 · 45%");
  expect(frozen.open).toBe(4);
});
for (let n = 0; n < 16; n++)
  test("scope " + n, () => {
    const { w } = fixture();
    flags.forEach((k, i) => (w.scope[k] = n & (1 << i) ? "Yes" : "No"));
    expand(w);
    expect(coverage(w).display).toContain(
      "0/" + (8 + n.toString(2).replaceAll("0", "").length) + " ",
    );
    expect(coverage(w).pending).toBe(n & 2 ? 0 : 1);
  });
test("pending and empty", () => {
  const { w } = fixture();
  w.scope = {};
  expand(w);
  expect(coverage(w).pending).toBe(4);
  expect(coverage({ checks: [] }).display).toBe("No checks in scope");
});
test("claim restrictions and dependency invalidation", () => {
  const { c, w, d } = fixture();
  for (const id of ["1", "2", "3"])
    w.questions.push({
      id,
      state: "Approved",
      answer: "Yes",
      claims: [{ result: "Confirmed", groups: [[id === "3" ? "b" : "a"]] }],
    });
  const q = w.questions[0],
    date = "2026-12-19";
  expect(valid(client("Other"), w, q, date)).toBe(false);
  expect(valid(c, { ...w, environment: "All" }, q, date)).toBe(false);
  expect(valid(c, w, q, "2026-12-20")).toBe(false);
  w.releases = [{ ids: ["1", "2"], hash: "original" }, { ids: ["3"] }];
  c.proof[0].invalid = "Superseded";
  expect(refresh(c, w, date)).toEqual(["1", "2"]);
  expect(output(c, w, d, "Buyer_Responses").ids).toEqual(["3"]);
  expect(w.releases[0]).toMatchObject({ flag: true, hash: "original" });
  expect(w.releases[1].flag).toBeUndefined();
  q.claims = [{ result: "Negative", groups: [["a", "b"]] }];
  expect(valid(c, w, q, date)).toBe(false);
  q.answer = "No";
  expect(valid(c, w, q, date)).toBe(true);
  q.claims.push({ result: "Unknown", groups: [["b"]] });
  expect(valid(c, w, q, date)).toBe(false);
});
test("multisheet import and formulas", async () => {
  const b = new Excel.Workbook();
  for (const title of ["First", "Second"])
    b.addWorksheet(title).addRows([
      headers,
      ["001", "A", "अ,\nB"],
      [],
      ["001", "A", "अ,\nB"],
    ]);
  const file = Buffer.from(await b.xlsx.writeBuffer());
  const r = await load(file, "x.xlsx");
  expect(r.rows.map((x) => x.row)).toEqual([2, 4, 2, 4]);
  expect(r.warnings.length).toBe(2);
  const ctx = fixture(),
    upload = { originalname: "x.xlsx", buffer: file } as Express.Multer.File;
  await change(ctx, { op: "import", confirm: "on" }, upload);
  await expect(
    change(ctx, { op: "import", confirm: "on" }, upload),
  ).rejects.toThrow();
  expect(ctx.w.questions.length).toBe(4);
  b.worksheets[0].getCell("C2").value = { formula: "1+1", result: 2 };
  await expect(
    load(Buffer.from(await b.xlsx.writeBuffer()), "x.xlsx"),
  ).rejects.toThrow();
  await expect(load(Buffer.from("bad"), "x.xlsx")).rejects.toThrow();
  const clean = new Excel.Workbook();
  await clean.xlsx.load(
    (await sheet([
      ["id", "answer"],
      ["001", "=1+1"],
    ])) as any,
  );
  expect(clean.worksheets[0].getCell("B2").formula).toBeUndefined();
});
test("money, risk, cycle and retest", async () => {
  const ctx = fixture();
  for (const [kind, amount] of [
    ["Invoice", "10000"],
    ["Payment", "4000"],
  ])
    await change(ctx, {
      op: "money",
      kind,
      amount,
      ref: "1",
      date: "2026-01-01",
    });
  expect(totals(ctx.c)).toEqual([1000000, 400000, 600000]);
  ctx.w.actions.push({ id: "act", status: "Accepted", revisit: "2026-01-01" });
  refresh(ctx.c, ctx.w, "2026-01-02");
  expect(ctx.w.actions[0].status).toBe("Reopened");
  await expect(
    change(
      { ...ctx, key: "act" },
      { op: "retest", status: "Closed", note: "ok" },
    ),
  ).rejects.toThrow();
  for (let i = 0; i < 2; i++) await change(ctx, { op: "cycle" });
  expect(ctx.w.cycles.length).toBe(1);
});
test("legacy strict dry run", () => {
  const data = (name: string) =>
    Buffer.from(
      JSON.stringify({ clients: [{ name }], at: "2026-01-01T00:00:00Z" }),
    );
  expect(legacy(data("Test"))).toHaveLength(1);
  expect(() => legacy(data(""))).toThrow();
});
import { localTools } from "./assistant.ts";
import { render, types } from "./files.ts";
test("local tools refuse other clients and unsupported drafts", () => {
  const { c, w } = fixture(),
    q = { question: "Access and recovery?", claims: [] };
  w.questions.push(q);
  expect(() => localTools(client("Elsewhere"), w)).toThrow();
  expect(localTools(c, w).organise(q).claims).toHaveLength(2);
  expect(localTools(c, w).draft(q)).toBe("Needs evidence");
});
test("all formats open and omit financial records", async () => {
  const { c, w, d } = fixture();
  c.money.push({ kind: "Invoice", ref: "EXCLUDE-INVOICE" });
  w.questions.push({
    question: "Test",
    state: "Approved",
    answer: "=SUM(A1)\nअ",
    claims: [],
    code: "001",
  });
  w.cycles.push({ date: "2026-12-18", changes: "Test" });
  w.actions.push({ title: "Test" });
  for (const type of types) {
    const o = output(c, w, d, type);
    expect(JSON.stringify(o.rows)).not.toContain("EXCLUDE-INVOICE");
    const bytes = await render(
      o,
      "বাংলা भारत " + "Long name ".repeat(20),
      "End",
    );
    if (o.ext === "pdf") expect(bytes.toString("ascii", 0, 4)).toBe("%PDF");
    else if (o.ext === "xlsx") {
      const book = new Excel.Workbook();
      await book.xlsx.load(bytes as any);
      expect(book.worksheets[0].rowCount).toBe(o.rows.length);
    } else expect(bytes.toString()).toContain("actor");
  }
});
test("CSV quoted values", async () => {
  const result = await load(
    Buffer.from('Question ID,Question\r\n0001,"Hello,\nworld"'),
    "test.csv",
  );
  expect(result.rows[0]).toMatchObject({
    code: "0001",
    question: "Hello,\nworld",
  });
});
test("same named buyer cannot cross client boundary", async () => {
  const a = fixture(),
    b = fixture();
  a.w.questions.push({ id: "x" });
  b.w.questions.push({ id: "y", state: "Approved" });
  await expect(
    change({ ...a, key: "x" }, { op: "reuse", source: "y" }),
  ).rejects.toThrow();
});
test("independent and analyst approval denied", async () => {
  const ctx = fixture();
  ctx.w.questions.push({
    state: "Ready for review",
    id: "q",
    by: "owner",
    answer: "Yes",
    claims: [{ groups: [["b"]], result: "Confirmed" }],
  });
  ctx.w.independent = "Yes";
  for (const role of ["Owner", "Analyst"]) {
    ctx.u.role = role;
    await expect(
      change({ ...ctx, key: "q" }, { op: "approve", confirm: "on" }),
    ).rejects.toThrow();
  }
});
import { templateCopy } from "./files.ts";
test("plain template copy preserves sheets and row positions, refuses hidden content", async () => {
  const ctx = fixture(),
    book = new Excel.Workbook();
  for (const name of ["B", "A"])
    book
      .addWorksheet(name)
      .addRows([
        headers,
        [],
        ["001", "Review", "Access?", "A", "Text", "", ""],
      ]);
  const buffer = Buffer.from(await book.xlsx.writeBuffer());
  await change(ctx, { op: "import", confirm: "on" }, {
    originalname: "x.xlsx",
    buffer,
  } as Express.Multer.File);
  await expect(templateCopy(ctx.w)).rejects.toThrow();
  for (const q of ctx.w.questions) {
    q.state = "Approved";
    q.answer = "Yes\nReviewed";
  }
  const copy = await templateCopy(ctx.w),
    out = new Excel.Workbook();
  await out.xlsx.load(copy.bytes as any);
  expect(out.worksheets.map((s) => s.name)).toEqual(["B", "A"]);
  for (const s of out.worksheets) {
    expect(s.getCell("A3").text).toBe("001");
    expect(s.getCell("F3").text).toBe("Yes\nReviewed");
  }
  book.addWorksheet("Hidden").state = "hidden";
  ctx.w.batches[0].original = Buffer.from(
    await book.xlsx.writeBuffer(),
  ).toString("base64");
  await expect(templateCopy(ctx.w)).rejects.toThrow();
});
import { runDue } from "./domain.ts";
test("daily scheduler deduplicates within local day", () => {
  const { w, d } = fixture();
  for (const t of ["18:29", "18:29", "18:30", "18:31"])
    runDue(d, new Date("2026-12-19T" + t + ":00Z"));
  expect(w.jobs.map((x: R) => x.date)).toEqual(["2026-12-19", "2026-12-20"]);
});
test("archived deletion requires exact name and owner", async () => {
  const ctx = fixture();
  ctx.c.archived = true;
  await expect(
    change(ctx, { op: "purge", confirm: "on", exact: "Other" }),
  ).rejects.toThrow();
  await change(ctx, { op: "purge", confirm: "on", exact: ctx.c.name });
  expect(ctx.d.clients).toHaveLength(0);
});
test("migration dry run, positional review and idempotent commit", async () => {
  const ctx = fixture(),
    file = {
      buffer: Buffer.from(
        JSON.stringify({
          at: "2026-01-01T00:00:00Z",
          clients: [
            {
              name: "Legacy",
              reviews: ["Old result"],
              signed: true,
              trust: [{ question: "Checked?", answer: "Yes" }],
            },
          ],
        }),
      ),
    } as Express.Multer.File;
  expect((await change(ctx, { op: "migration" }, file)).preview.length).toBe(1);
  expect(ctx.d.clients.length).toBe(1);
  for (let i = 0; i < 2; i++)
    await change(ctx, { op: "migration", confirm: "on" }, file);
  expect(ctx.d.clients.length).toBe(2);
  const w = ctx.d.clients[1].work[0];
  expect(w.checks[0].imported).toBe("Old result");
  expect(w.questions[0].state).toBe("Draft");
});
import { gaps, fingerprint, issues } from "./review.ts";
test("scoped system controls and duplicate module protection", async () => {
  const ctx = fixture();
  const b = {
    op: "module",
    module: "Infrastructure",
    reason: "Hosted service",
  };
  await change(ctx, b);
  expect(issues(ctx.w).length).toBe(4);
  await change(ctx, { op: "system", title: "Cloud" });
  expect(issues(ctx.w)).toHaveLength(1);
  expect(coverage(ctx.w).display).toContain("/14");
  await expect(change(ctx, b)).rejects.toThrow();
});
test("ratings require review and become stale on edits", async () => {
  const ctx = fixture(),
    t = ctx.w.checks[0],
    row = { ...ctx, key: t.id };
  t.decision = "Gap";
  const sign = { op: "sign", reason: "Reviewed", confirm: "on" };
  await expect(change(ctx, sign)).rejects.toThrow();
  const rating = {
    op: "rate",
    likelihood: "2",
    impact: "3",
    escalation: "None",
    reason: "Missing logs",
  };
  await change(row, rating);
  expect(gaps(ctx.w)[0].score).toBe(6);
  await change(ctx, sign);
  const hash = fingerprint(ctx.w);
  const release = { op: "release", type: "Gap_Register", confirm: "on" };
  await change(ctx, release);
  await change(row, { ...rating, impact: "1" });
  expect(hash).not.toBe(fingerprint(ctx.w));
  expect(ctx.w.releases[0].flag).toBe(true);
  await expect(change(ctx, release)).rejects.toThrow();
});
import { vault } from "./vault.ts";
import { randomBytes } from "node:crypto";
test("workspace and backup protection requires the correct key and purpose", () => {
  const v = vault(randomBytes(32).toString("hex"));
  const obj = { name: "Private fixture" };
  const record = v.seal(obj, "backup/v1");
  expect(JSON.stringify(record)).not.toContain(obj.name);
  expect(v.open(record, "backup/v1")).toEqual(obj);
  expect(() => v.open(record, "workspace/v1")).toThrow();
  expect(() => vault().open(record, "backup/v1")).toThrow();
  expect(() =>
    vault(randomBytes(32).toString("hex")).open(record, "backup/v1"),
  ).toThrow();
  expect(v.open(obj, "backup/v1")).toEqual(obj);
});
test("activity revision retires the old map and reopens the linked test", async () => {
  const ctx = fixture();
  ctx.w.checks[0].decision = "Verified";
  ctx.w.releases.push({ type: "Data_Map", ids: [] });
  await change(
    { ...ctx, key: "flow" },
    {
      op: "reviseFlow",
      title: "Updated",
      reason: "Retention clarified",
      retention: "30 days",
    },
  );
  expect(ctx.w.flows[0].versions[0].before.title).toBe("Register");
  expect(ctx.w.checks[0].decision).toBe("Recheck");
  expect(ctx.w.releases[0].flag).toBe(true);
});
import { sample } from "./domain.ts";
test("fictional data stays isolated and shared evidence drives two answers", () => {
  const d = initial(),
    privateClient = client("MangoBay Cloud");
  d.clients.push(privateClient);
  sample(d);
  sample(d);
  expect(d.clients.length).toBe(3);
  expect(privateClient.work).toEqual([]);
  const c = d.clients[1],
    w = c.work[0];
  expect(coverage(w).display).toBe("6/11 · 55%");
  c.proof[3].invalid = "Disputed";
  refresh(c, w);
  expect(w.questions.filter((x: R) => x.state === "Recheck")).toHaveLength(2);
  expect(coverage(w).display).toBe("5/11 · 45%");
});
