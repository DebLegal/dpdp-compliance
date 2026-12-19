import { runDue } from "./domain.ts";
import express from "express";
import session from "express-session";
import passport from "passport";
import { Strategy } from "passport-local";
import { randomBytes, timingSafeEqual } from "node:crypto";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import multer from "multer";
import { z } from "zod";
import { hash, sql, read, save, close } from "./db.ts";
import { need, id, now, digest, refresh, sample } from "./domain.ts";
import { page, auth, escape } from "./view.ts";
import { change } from "./commands.ts";
import { example } from "./files.ts";
const app = express(),
  port = Number(process.env.PORT || 3000);
// Only embedded, single-operator databases can run without accounts.
await read();
const accounts = await sql("select id,role from accounts");
const solo =
  !process.env.DATABASE_URL &&
  !process.env.COMPLIRA_ACCOUNTS &&
  (accounts.length === 0 ||
    (accounts.length === 1 && accounts[0].role === "Owner"));
const operator = solo
  ? {
      id: accounts[0]?.id || "local-operator",
      role: "Owner",
      login: "Local operator",
      solo: true,
    }
  : null;
passport.use(
  new Strategy(async (login, p, done) => {
    try {
      const [a] = await sql("select * from accounts where login=$1", [login]);
      done(
        null,
        a &&
          timingSafeEqual(
            Buffer.from(a.digest),
            Buffer.from(hash(p, a.digest.split(":")[0])),
          )
          ? a
          : false,
      );
    } catch (e) {
      done(e);
    }
  }),
);
passport.serializeUser((a: any, done) => done(null, a.id));
passport.deserializeUser(async (id: string, done) => {
  try {
    done(
      null,
      (
        await sql("select id,login,role,client from accounts where id=$1", [id])
      )[0] || false,
    );
  } catch (e) {
    done(e);
  }
});
app.use(
  helmet({
    referrerPolicy: { policy: "same-origin" },
    strictTransportSecurity: false,
    contentSecurityPolicy: {
      directives: { "upgrade-insecure-requests": null },
    },
  }),
  express.static("public"),
  rateLimit({ windowMs: 60000, limit: 300 }),
  express.urlencoded({ extended: false, limit: "256kb" }),
  session({
    secret: randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    cookie: { sameSite: "strict", httpOnly: true, maxAge: 4 * 3600000 },
  }),
  passport.initialize(),
  passport.session(),
);
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (
    !["localhost:" + port, "127.0.0.1:" + port].includes(
      req.headers.host || "",
    ) ||
    (req.method === "POST" &&
      req.headers.origin !== "http://" + req.headers.host)
  )
    return res.sendStatus(403);
  next();
});
app.use((req, res, next) => {
  if (req.path === "/") return res.redirect(303, "/today");
  if (!operator) return next();
  if (
    ["/setup", "/login", "/logout"].includes(
      req.path.toLowerCase().replace(/\/+$/, ""),
    )
  )
    return res.redirect(303, "/today");
  req.user = operator;
  next();
});
app.get("/login", async (req, res) =>
  res.send(auth(!(await sql("select id from accounts limit 1")).length)),
);
const limit = rateLimit({ limit: 12, windowMs: 60000 });
app.post(
  "/login",
  limit,
  passport.authenticate("local", {
    successRedirect: "/today",
    failureRedirect: "/login?failed=1",
  }),
);
async function account(b: any, first = false) {
  const login = z.string().trim().min(2).max(80).parse(b.username);
  const role = first
    ? "Owner"
    : z.enum(["Analyst", "Reviewer", "Viewer"]).parse(b.role);
  const rows = await sql(
    "insert into accounts select $1::uuid,$2,$3,$4,$5 where " +
      (first ? "not exists(select 1 from accounts)" : "true") +
      " returning id",
    [
      id(),
      login,
      hash(z.string().min(12).max(128).parse(b.password)),
      role,
      first ? "" : b.client,
    ],
  );
  need(rows.length);
}
app.post(
  "/setup",
  limit,
  async (req, res, next) => {
    await account(req.body, true);
    next();
  },
  passport.authenticate("local", {
    successRedirect: "/today",
    failureRedirect: "/login",
  }),
);
app.post("/logout", (req, res) =>
  req.session.destroy(() => res.redirect("/login")),
);
app.use((req, res, next) => (req.user ? next() : res.redirect("/login")));
app.get("/example.xlsx", async (req, res) =>
  res.attachment("Example.xlsx").send(await example()),
);
app.use(
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2000000, fields: 60, files: 1 },
  }).single("file"),
);
app.use(async (req, res) => {
  const u: any = req.user,
    session: any = req.session,
    s = await read(),
    d = s.body;
  const sampleMode = !!session.sample;
  const [, root, cid, , wid, tab = "overview", key] = req.path.split("/");
  const clients = d.clients.filter(
    (c: any) =>
      c.sample === sampleMode && (u.role === "Owner" || u.client === c.id),
  );
  const c = clients.find((c: any) => c.id === cid),
    w = c?.work.find((x: any) => x.id === wid);
  if ((cid && !c) || (wid && !w)) return res.sendStatus(404);
  const viewer = u.role === "Viewer";
  if (viewer && req.method !== "GET") return res.sendStatus(403);
  if (viewer && root !== "file" && req.path !== "/today")
    return res.redirect("/today");
  let dirty = false;
  for (const a of clients)
    for (const b of a.work) {
      const before = JSON.stringify(b);
      refresh(a, b);
      if (before !== JSON.stringify(b)) {
        dirty = true;
        d.audit.push({
          at: now(),
          actor: "System",
          client: a.id,
          work: b.id,
          op: "Freshness review",
        });
      }
    }
  if (dirty) {
    await save(s);
    return res.redirect(303, req.originalUrl);
  }
  if (root === "file") {
    if (!w || req.method !== "GET") return res.sendStatus(404);
    const r = w.releases.find(
      (x: any) =>
        x.id === tab &&
        x.status === "Released" &&
        !x.flag &&
        (!viewer || (x.shared && x.audience === "Client")),
    );
    if (!r) return res.sendStatus(403);
    return res.attachment(r.filename).send(Buffer.from(r.data, "base64"));
  }
  const ctx: any = {
    u,
    d,
    c,
    w,
    tab,
    key,
    clients,
    sampleMode,
    revision: s.revision,
    path: req.path,
    query: req.query,
  };
  if (req.method === "POST") {
    need(!viewer);
    const b = z
      .record(z.string(), z.string().trim().max(30000))
      .parse(req.body);
    need(
      b.revision === String(s.revision) && b.workspace === String(sampleMode),
      "This page is out of date. Reload before saving.",
    );
    const owner = u.role === "Owner";
    if (b.op === "switch") {
      need(owner);
      session.sample = !sampleMode;
      if (session.sample) {
        sample(d);
        await save(s);
      }
      return res.redirect(303, "/today");
    }
    if (b.op === "invite" || b.op === "revoke") {
      need(!solo && owner && !sampleMode);
      if (b.op === "invite") {
        need(clients.some((x: any) => x.id === b.client));
        await account(b);
      } else
        await sql("delete from accounts where id=$1 and role!='Owner'", [
          b.account,
        ]);
      return res.redirect(303, "/settings");
    }
    if (solo)
      need(
        !b.shared && b.independent !== "Yes",
        "Sharing and independent review require accounts.",
      );
    const stamp = digest(
      JSON.stringify([
        s.revision,
        req.path,
        w ? new Date().toLocaleDateString("sv-SE", { timeZone: w.zone }) : "",
        b.op === "release" ? "prepare" : b.op,
        b.type,
        b.mapping,
        b.selected,
        req.file?.originalname,
        req.file && digest(req.file.buffer),
      ]),
    );
    if (
      b.op === "release" ||
      (["import", "migration"].includes(b.op) && b.confirm)
    )
      need(
        session.preview === stamp,
        "Preview this exact file or selection first.",
      );
    if (b.op === "purge")
      need(
        c &&
          !(await sql("select id from accounts where client=$1", [c.id]))
            .length,
        "Revoke client access before deletion.",
      );
    const result = await change(ctx, b, req.file);
    if (result.preview) session.preview = stamp;
    if (result.preview) return res.send(page(ctx, result.preview));
    if (
      w &&
      ![
        "release",
        "prepare",
        "recall",
        "approve",
        "review",
        "retest",
        "sign",
        "resolve",
      ].includes(b.op)
    )
      w.by = u.id;
    d.audit.push({
      at: now(),
      actor: u.login,
      client: c?.id,
      work: w?.id,
      object: key,
      revision: s.revision + 1,
      op: b.op,
      reason: b.reason || b.note,
    });
    await save(s);
    return res.redirect(303, result.path || req.path);
  }
  if (!solo && root === "settings" && u.role === "Owner")
    ctx.accounts = await sql("select id,login,role from accounts");
  res.send(page(ctx));
});
app.use((err: any, req: any, res: any, next: any) => {
  res
    .status(400)
    .send(
      "<h2>Could not complete this step</h2>" +
        escape(
          err instanceof z.ZodError && ["/setup", "/login"].includes(req.path)
            ? "Enter a username of 2–80 characters and a password of 12–128 characters."
            : err.constructor === Error
              ? err.message
              : "Check the fields, file format and unique login.",
        ) +
        '<p>Go back to correct your entry or <a href="/today">reload work</a>.</p>',
    );
});
const server = app.listen(port, "127.0.0.1", () =>
  console.log(
    "Complira running on",
    port,
    "http://127.0.0.1:" + port,
    solo
      ? "Single user, no password. Keep this PC private."
      : "Accounts enabled",
  ),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () =>
    server.close(async () => {
      await close();
      process.exit();
    }),
  );

async function scheduled() {
  try {
    const s = await read();
    if (runDue(s.body)) await save(s);
  } catch {
    console.warn("Daily review deferred until next tick");
  }
}
setInterval(scheduled, 60000).unref();
