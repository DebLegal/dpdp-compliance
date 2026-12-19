import { stages, modules, issues, gaps, fingerprint } from "./review.ts";
import { localTools } from "./assistant.ts";
import { day, coverage, totals, freshness, valid, type R } from "./domain.ts";
import { types, headers } from "./files.ts";
export const escape = (x: any) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const h = escape,
  head =
    '<!doctype html><html lang="en-IN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Complira</title><link rel="stylesheet" href="/style.css"><script defer src="/app.js"></script><body>',
  logo = "<strong><i></i>Complira</strong>";
const label = (x: string) =>
  h(x.charAt(0).toUpperCase() + x.slice(1).replaceAll("_", " "));
const link = (url: string, x: string) =>
  '<a href="' + h(url) + '">' + h(x) + "</a>";
const box = (title: string, body: string) =>
  "<section><h2>" + h(title) + "</h2>" + body + "</section>";
const pill = (s: string) => "<span>" + h(s) + "</span>";
const table = (titles: string, rows: any[][]) =>
  rows.length
    ? '<div class="scroll"><table><thead><tr>' +
      titles
        .split("|")
        .map((t) => "<th>" + h(t) + "</th>")
        .join("") +
      "</tr></thead><tbody>" +
      rows
        .map(
          (row) =>
            "<tr>" +
            row.map((x) => "<td>" + (x ?? "") + "</td>").join("") +
            "</tr>",
        )
        .join("") +
      "</tbody></table></div>"
    : "<p>No records yet</p>";
const grid = (rows: any[][]) =>
  table(
    rows[0].map(() => "Field").join("|"),
    rows.map((r) => r.map(h)),
  );
const list = (rows: R[], keys: string, url = "") =>
  table(
    keys.split(" ").map(label).join("|"),
    rows.map((x) =>
      keys
        .split(" ")
        .map((k, i) => (url && !i ? link(url + x.id, x[k]) : h(x[k]))),
    ),
  );
const date = (x: string) =>
  x
    ? new Date(x + "T00:00:00Z").toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "Not recorded";
const hidden = (k: string, v: any) =>
  '<input type="hidden" name="' + k + '" value="' + h(v) + '">';
const choices = (k: string, values: any[], v = "") =>
  "<label>" +
  label(k) +
  '<select name="' +
  k +
  '">' +
  values
    .map((x) => {
      const [a, b] = Array.isArray(x) ? x : [x, x];
      return (
        '<option value="' +
        h(a) +
        '" ' +
        (v === a ? "selected" : "") +
        ">" +
        h(b) +
        "</option>"
      );
    })
    .join("") +
  "</select></label>";
const fields = (names: string, values: R = {}) =>
  names
    .split(" ")
    .filter(Boolean)
    .map((k) => {
      const type = [
        "date",
        "due",
        "refresh",
        "review",
        "start",
        "end",
        "revisit",
      ].includes(k)
        ? "date"
        : ["password", "file"].includes(k)
          ? k
          : "text";
      if (["ai", "children", "overseas", "vendors", "independent"].includes(k))
        return choices(
          k,
          k === "independent" ? ["No", "Yes"] : ["Unknown", "Yes", "No"],
          values[k],
        );
      return (
        "<label>" +
        label(k) +
        ([
          "question",
          "answer",
          "note",
          "observation",
          "qualification",
          "reason",
          "steps",
          "quote",
          "text",
        ].includes(k)
          ? '<textarea name="' + k + '">' + h(values[k]) + "</textarea>"
          : '<input name="' +
            k +
            '" type="' +
            type +
            '" value="' +
            h(values[k]) +
            '">') +
        "</label>"
      );
    })
    .join("");
const check = (k: string, x: string) =>
  '<label><input type="checkbox" name="' + k + '"> ' + h(x) + "</label>";
const button = (s: string) => "<button>" + h(s) + "</button>";
export const auth = (first: boolean) =>
  head +
  '<main class="auth">' +
  logo +
  box(
    first ? "Create owner account" : "Sign in",
    '<h1>Private workspace</h1><p>Use a password with at least 12 characters.</p><form method="post" action="/' +
      (first ? "setup" : "login") +
      '">' +
      fields("username password") +
      button(first ? "Create account" : "Sign in") +
      "</form>",
  ) +
  "</main>";
export function page(ctx: R, preview?: any[][]) {
  const { d, u, c, w, clients, sampleMode, tab, key, revision, path, query } =
      ctx,
    owner = u.role === "Owner";
  const form = (op: string, title: string, body = "", extra = "") =>
    '<form method="post" ' +
    (body.includes('type="file"') ? 'enctype="multipart/form-data"' : "") +
    (["archive", "revoke", "release", "recall", "dispute"].includes(op)
      ? ' data-confirm="yes"'
      : "") +
    ">" +
    hidden("revision", revision) +
    hidden("workspace", sampleMode) +
    hidden("op", op) +
    body +
    extra +
    button(title) +
    "</form>";
  const base = (a: R, b: R) => "/clients/" + a.id + "/work/" + b.id;
  const out = (a: R, b: R, r: R) =>
    link("/file/" + a.id + "/work/" + b.id + "/" + r.id, r.filename);
  const viewer = u.role === "Viewer",
    url = w ? base(c, w) : "",
    dateNow = day(d.zone);
  const nav = (names: string) =>
    names
      .split(" ")
      .map(
        (k) =>
          '<a class="' +
          ((w && tab === k) || path === "/" + k ? "active" : "") +
          '" href="' +
          (w && !["today", "clients", "library"].includes(k)
            ? url + "/" + k
            : "/" + k) +
          '">' +
          label(k) +
          "</a>",
      )
      .join("");
  const rail =
    "<aside>" +
    logo +
    (viewer
      ? ""
      : "<small>Work</small>" +
        nav("today clients" + (w ? " overview scope map vendors" : "")) +
        "<small>Review</small>" +
        nav(
          "library" +
            (w
              ? " controls assessment evidence requests questions actions results"
              : ""),
        ) +
        "<small>Delivery</small>" +
        (w
          ? nav("trust reports history")
          : link("/clients", "Select engagement"))) +
    "<footer>" +
    h(u.login) +
    " · " +
    h(u.role) +
    (!viewer ? link("/settings", "Settings") : "") +
    (owner
      ? form(
          "switch",
          sampleMode ? "Return to private" : "Explore sample workspace",
        )
      : "") +
    (u.solo
      ? ""
      : '<form method="post" action="/logout">' +
        button("Sign out") +
        "</form>") +
    "</footer></aside>";
  const shell = (title: string, body: string) =>
    head +
    '<a class="skip" href="#main">Skip to work</a>' +
    rail +
    '<main id="main"><header><button id="menu">☰ Menu</button>' +
    (c ? link("/clients/" + c.id, c.name) : "Complira") +
    (w ? " / " + h(w.product) + " · " + h(w.service) : "") +
    pill(
      sampleMode
        ? "Fictional sample"
        : u.solo
          ? "Local · Single user"
          : "Private",
    ) +
    "</header><article><h1>" +
    h(title) +
    "</h1>" +
    body +
    "</article></main>";
  if (viewer)
    return shell(
      "Shared documents",
      clients
        .map((a: R) =>
          box(
            a.name,
            a.work
              .map((b: R) =>
                b.releases
                  .filter(
                    (r: R) =>
                      r.shared &&
                      r.audience === "Client" &&
                      !r.flag &&
                      r.status === "Released",
                  )
                  .map((r: R) => out(a, b, r))
                  .join("<br>"),
              )
              .join(""),
          ),
        )
        .join(""),
    );
  if (preview)
    return shell(
      "Review before continuing",
      grid(preview) +
        "<p>Return to the form to confirm the same selection.</p>" +
        link(path, "Return"),
    );
  if (path === "/settings")
    return shell(
      "Settings",
      box(
        "Profile",
        owner && !sampleMode
          ? form(
              "profile",
              "Save profile",
              fields("name role firm zone footer signoff", d),
            )
          : "Owner access in private workspace required",
      ) +
        (u.solo
          ? box(
              "Local access",
              "Anyone using this computer can open this workspace while the server is running. Stop it with Ctrl+C when finished.",
            )
          : owner && !sampleMode
            ? box(
                "Access",
                form(
                  "invite",
                  "Add account",
                  fields("username password") +
                    choices("role", ["Analyst", "Reviewer", "Viewer"]) +
                    choices(
                      "client",
                      clients.map((x: R) => [x.id, x.name]),
                    ),
                ) +
                  ctx.accounts
                    .map((a: R) =>
                      a.role === "Owner"
                        ? ""
                        : form(
                            "revoke",
                            "Revoke " + a.login,
                            hidden("account", a.id),
                          ),
                    )
                    .join(""),
              )
            : "") +
        box(
          "Data and recovery",
          "Stop the server before npm run backup. See the founder guide. Evidence uploads and external AI are disabled. Use redacted references.",
        ) +
        (owner
          ? box(
              "Browser backup · JSON",
              form(
                "migration",
                "Check or import",
                fields("file") +
                  check("confirm", "Confirm import after dry run"),
              ),
            )
          : ""),
    );
  if (path === "/library")
    return shell(
      "Operational library",
      "<p>Analyst prompts only. Legal sources require qualified review.</p>" +
        d.library
          .map((x: R, i: number) =>
            box(
              x.title,
              owner && !sampleMode
                ? form(
                    "definition",
                    "Update definition",
                    hidden("index", i) +
                      fields("steps proof criteria owner frequency", x) +
                      choices(
                        "level",
                        [
                          "Organisation",
                          "Product",
                          "Activity",
                          "System",
                          "Vendor",
                        ],
                        x.level,
                      ),
                  )
                : h(x.steps),
            ),
          )
          .join("") +
        box(
          "Definition history",
          list(
            (d.versions || []).map((x: R) => ({ ...x, ...x.definition })),
            "at actor title steps criteria proof level",
          ),
        ) +
        box(
          "Legal sources · excluded from conclusions",
          list(
            d.sources,
            "instrument section version authority status review actor url date start end quote interpretation scope at",
          ) +
            (owner && !sampleMode
              ? form(
                  "source",
                  "Record source revision",
                  fields(
                    "instrument authority section url date start end quote interpretation scope review",
                  ) +
                    choices("status", [
                      "Unresolved",
                      "Draft",
                      "Not effective",
                      "Effective",
                      "Superseded",
                    ]),
                )
              : ""),
        ),
    );
  if (path === "/clients") {
    const rows = clients.filter(
      (x: R) =>
        x.name.toLowerCase().includes(String(query.q || "").toLowerCase()) &&
        (!query.service || x.work.some((e: R) => e.service === query.service)),
    );
    return shell(
      "Clients",
      "<form>" +
        fields("q", query) +
        choices("service", ["", ...services], query.service) +
        button("Search") +
        "</form>" +
        box(
          "Active",
          list(
            rows.filter((x: R) => !x.archived),
            "name sector owner",
            "/clients/",
          ),
        ) +
        box(
          "Archived",
          list(
            rows.filter((x: R) => x.archived),
            "name sector owner",
            "/clients/",
          ),
        ) +
        (owner
          ? box(
              "New client",
              form(
                "client",
                "Create client",
                fields("name sector owner contact"),
              ),
            )
          : ""),
    );
  }
  if (!c) {
    const jobs: R[] = [];
    for (const a of clients)
      if (!a.archived)
        for (const b of a.work) {
          const push = (
            r: R,
            k: string,
            title: string,
            status: string,
            due: string,
          ) => {
            const group =
              due && due < dateNow
                ? 0
                : due === dateNow
                  ? 1
                  : k === "evidence"
                    ? 4
                    : ["Waiting", "Requested", "Evidence needed"].includes(
                          status,
                        )
                      ? 2
                      : 3;
            jobs.push({
              group,
              id: r.id,
              title,
              status,
              due,
              priority: r.priority || "Medium",
              owner: r.owner || b.owner,
              client: a.name,
              url: base(a, b) + "/" + k + "/" + r.id,
            });
          };
          for (const x of b.queries || [])
            if (!x.closed) push(x, "questions", x.title, "Waiting", x.due);
          push(b, "overview", b.service, "In progress", b.due);
          if (
            b.review &&
            Date.parse(b.review) - Date.parse(dateNow) <= 30 * 86400000
          )
            push(
              { ...b, id: b.id + "-review" },
              "reports",
              "Monthly review",
              "Upcoming",
              b.review,
            );
          for (const v of b.vendors)
            if (
              v.review &&
              Date.parse(v.review) - Date.parse(dateNow) <= 30 * 86400000
            )
              push(v, "vendors", v.title, "Provider review", v.review);
          for (const [k, rows] of Object.entries({
            trust: b.questions,
            assessment: b.checks.filter(
              (x: R) =>
                x.active && ["Gap", "Waiting", "Recheck"].includes(x.decision),
            ),
            actions: b.actions,
            requests: b.requests,
          }) as [string, R[]][])
            for (const r of rows) {
              const status = r.state || r.status || r.decision;
              if (
                !["Approved", "Withdrawn", "Closed", "Received"].includes(
                  status,
                )
              )
                push(
                  r,
                  k,
                  r.title || r.question,
                  status,
                  r.status === "Accepted" ? r.revisit : r.due || b.due,
                );
            }
          for (const e of a.proof)
            if (
              !e.invalid &&
              e.product === b.product &&
              e.environment === b.environment &&
              e.region === b.region &&
              Date.parse(e.refresh) - Date.parse(dateNow) <= 30 * 86400000 &&
              !jobs.some((t) => t.id === e.id)
            )
              push(e, "evidence", e.title, "Refresh proof", e.refresh);
        }
    jobs.sort(
      (a, b) =>
        (a.due || "z").localeCompare(b.due || "z") ||
        ["High", "Medium", "Low"].indexOf(a.priority) -
          ["High", "Medium", "Low"].indexOf(b.priority) ||
        a.id.localeCompare(b.id),
    );
    const hour = +new Date().toLocaleString("en-GB", {
      timeZone: d.zone,
      hour: "2-digit",
      hourCycle: "h23",
    });
    return shell(
      "Good " +
        (hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening") +
        ", " +
        d.name.split(" ")[0],
      "<p>" +
        date(dateNow) +
        " · " +
        jobs.length +
        " work items across " +
        clients.length +
        " clients</p>" +
        (jobs.length
          ? '<div class="journey">' +
            [
              "Overdue",
              "Due today",
              "Waiting on client",
              "Ready for review",
              "Expiring soon",
            ]
              .map(
                (g, i) =>
                  '<a href="#queue-' +
                  i +
                  '"><small>' +
                  h(g) +
                  "</small><b>" +
                  jobs.filter((x) => x.group === i).length +
                  "</b></a>",
              )
              .join("") +
            "</div>"
          : "") +
        (!jobs.length
          ? box(
              owner && !sampleMode && !clients.length
                ? "Welcome to Complira"
                : "Your work queue is clear",
              (owner && !sampleMode
                ? "<p>Try a review with fictional clients. Your private workspace stays separate.</p>" +
                  form("switch", "Explore sample workspace")
                : "") + link("/clients", "Start a client review"),
            )
          : [
              "Overdue",
              "Due today",
              "Waiting on client",
              "Ready for review",
              "Expiring soon",
            ]
              .map(
                (g, i) =>
                  '<div id="queue-' +
                  i +
                  '"></div>' +
                  box(
                    g,
                    table(
                      "Client|Deliverable|Owner|Due|Status|",
                      jobs
                        .filter((x) => x.group === i)
                        .map((x) => [
                          h(x.client),
                          h(x.title),
                          h(x.owner),
                          date(x.due),
                          pill(x.status),
                          link(x.url, "Continue →"),
                        ]),
                    ),
                  ),
              )
              .join("")),
    );
  }
  if (!w)
    return shell(
      c.name,
      box(
        "Profile",
        h([c.sector, c.owner, c.contact].filter(Boolean).join(" · ")) +
          (owner ? form("archive", c.archived ? "Restore" : "Archive") : "") +
          (owner && c.archived
            ? box(
                "Permanent deletion",
                "Revoke all accounts first. This removes client data and keeps audit identifiers. Backups are unaffected." +
                  form(
                    "purge",
                    "Delete permanently",
                    fields("exact") +
                      check(
                        "confirm",
                        "I entered the exact name and authorise deletion",
                      ),
                  ),
              )
            : "") +
          (c.legacy
            ? "<details><summary>Imported history · unverified</summary>" +
              h(JSON.stringify(c.legacy)) +
              "</details>"
            : ""),
      ) +
        box(
          "Engagements",
          list(
            c.work,
            "service product owner due review",
            "/clients/" + c.id + "/work/",
          ),
        ) +
        (!c.archived
          ? box(
              "New engagement",
              form(
                "engagement",
                "Start engagement",
                choices("service", services) +
                  fields(
                    "product environment region buyer owner due review" +
                      (u.solo ? "" : " independent"),
                    { owner: d.name },
                  ),
              ),
            ) +
            (owner
              ? "<details><summary>Private commercial records</summary>" +
                box(
                  "Invoiced · Collected · Outstanding",
                  c.money.length
                    ? totals(c)
                        .map((x) =>
                          new Intl.NumberFormat("en-IN", {
                            style: "currency",
                            currency: "INR",
                          }).format(x / 100),
                        )
                        .join(" · ")
                    : "Not recorded",
                ) +
                list(
                  c.money.map((x: R) => ({
                    ...x,
                    amount: (x.amount / 100).toFixed(2),
                  })),
                  "kind ref date amount",
                ) +
                form(
                  "money",
                  "Record INR",
                  choices("kind", ["Fee", "Invoice", "Payment"]) +
                    fields("ref amount date"),
                ) +
                "</details>"
              : "")
          : ""),
    );
  return shell(label(tab), workPage(ctx, url, form));
}
const services = [
  "Enterprise trust response",
  "DPDP readiness review",
  "Monthly review",
];
function workPage(ctx: R, url: string, form: Function) {
  const { w, c, d, key, tab, query } = ctx,
    root = url + "/" + tab + "/",
    cov = coverage(w);
  const select = (k: string, rows: R[]) =>
    choices(k, [
      ["", "None"],
      ...rows.map((x) => [
        x.id,
        x.title + " · " + (x.version ? "v" + x.version : ""),
      ]),
    ]);
  const proof = c.proof.filter(
    (x: R) =>
      x.product === w.product &&
      x.environment === w.environment &&
      x.region === w.region,
  );
  const refs = table(
    "Evidence|Owner|Locator|State",
    proof.map((x: R) => [
      link(url + "/evidence/" + x.id, x.title + " v" + x.version),
      h(x.owner),
      h(x.locator),
      pill(freshness(c, w, x.id)),
    ]),
  );
  const support =
    select("support", proof) +
    '<p>Operational proof required. To add more evidence, choose the links below.</p><div class="links">' +
    proof
      .map(
        (x: R) =>
          '<button type="button" data-ref="' +
          x.id +
          '">' +
          h(x.title) +
          " v" +
          x.version +
          "</button>",
      )
      .join("") +
    choices("mode", ["Mandatory", "Alternative"]) +
    "<output></output>" +
    hidden("extra", "") +
    "</div>";
  const details = (x: R, keys: string) =>
    table(
      "Field|Value",
      keys.split(" ").map((k) => [label(k), h(x[k] || "Not recorded")]),
    );
  const current = (rows: R[]) => rows.find((x) => x.id === key);
  switch (tab) {
    case "questions": {
      const item = current(w.queries || []);
      return (
        box(
          "Unresolved decisions",
          table(
            "Question|Reason|Owner|Due",
            issues(w).map((x) => [
              link(url + "/" + x.route, x.title),
              h(x.reason),
              h(x.owner || w.owner),
              date(x.due),
            ]),
          ),
        ) +
        (item
          ? box(
              item.title,
              details(item, "reason owner due status note reviewer") +
                (item.closed
                  ? ""
                  : form("resolve", "Record resolution", fields("note"))),
            )
          : "") +
        box(
          "Ask the client",
          form("query", "Add question", fields("title owner due reason")),
        ) +
        box(
          "Decision history",
          list(
            (w.queries || []).filter((x: R) => x.closed),
            "title reviewer note at",
            root,
          ),
        )
      );
    }
    case "controls": {
      const installed = w.library.filter((x: R) => x.module);
      const available = Object.keys(modules).filter(
        (m) => !installed.some((x: R) => x.module === m),
      );
      return (
        box(
          "Additional testing",
          "<p>Choose operational tests based on the actual work. Sector and licence claims require separate legal review.</p>" +
            details(w.scope, "sector licences") +
            table(
              "Module|Tests",
              Object.entries(modules).map(([m, tests]) => [
                h(m),
                tests.map((t) => h(t[0])).join(" · "),
              ]),
            ) +
            (available.length
              ? form(
                  "module",
                  "Include tests",
                  choices("module", available) + fields("reason"),
                )
              : ""),
        ) +
        box(
          "Scope decisions",
          list(installed, "module title level reviewer reason"),
        ) +
        box(
          "Tests by subject",
          table(
            "Subject|Test|Result",
            w.checks
              .filter((t: R) => t.active)
              .map((t: R) => [
                h(w.library[t.index].level),
                link(url + "/assessment/" + t.id, t.title),
                pill(
                  t.app === "Yes"
                    ? t.decision
                    : t.app === "No"
                      ? "Excluded"
                      : "Pending scope",
                ),
              ]),
          ),
        )
      );
    }
    case "results": {
      const all = gaps(w),
        t = current(all),
        signed = w.signoffs?.at(-1)?.hash === fingerprint(w);
      return (
        box(
          "Gap register",
          pill(signed ? "Reviewed" : "Review pending") +
            "<p>" +
            all.filter((x) => x.score).length +
            " / " +
            all.length +
            " rated · " +
            link(
              url + "/questions",
              issues(w).length + " unresolved questions",
            ) +
            "</p>" +
            table(
              "Finding|Decision|Owner|Due|Score|Escalation|Action",
              all.map((x) => [
                link(root + x.id, x.title),
                pill(x.decision),
                h(x.owner),
                date(x.due),
                x.score ? x.score + " / 9" : "Unrated",
                h(x.rating?.escalation),
                x.actionId
                  ? link(url + "/actions/" + x.actionId, x.actionStatus)
                  : link(root + x.id, "Assign"),
              ]),
            ),
        ) +
        (t
          ? box(
              t.title,
              link(
                url + "/assessment/" + t.id,
                "Inspect evidence and decision",
              ) +
                details(t, "note next priority owner due") +
                "<p>Rate likelihood from 1 (unlikely) to 3 (likely) and impact from 1 (limited) to 3 (severe). Their product ranks business concerns. A rating never changes the test result.</p>" +
                form(
                  "rate",
                  "Save rating",
                  choices(
                    "likelihood",
                    ["", "1", "2", "3"],
                    t.rating?.likelihood,
                  ) +
                    choices("impact", ["", "1", "2", "3"], t.rating?.impact) +
                    choices(
                      "escalation",
                      ["None", "Management review", "Buyer blocker"],
                      t.rating?.escalation,
                    ) +
                    fields("reason", t.rating),
                ) +
                list(t.ratings || [], "at actor score escalation reason") +
                (t.actionId
                  ? link(url + "/actions/" + t.actionId, "Open remediation")
                  : form(
                      "plan",
                      "Create linked action",
                      fields(
                        "owner due observation consequence reason action test",
                        { ...t, observation: t.note, action: t.next },
                      ) + priority,
                    )),
            )
          : "") +
        (all.length
          ? box(
              "Review meeting",
              signed
                ? link(url + "/reports", "Prepare Gap_Register")
                : form(
                    "sign",
                    "Sign register",
                    fields("reason") +
                      check(
                        "confirm",
                        "I reviewed all ratings and escalations. A personal review is labelled as such.",
                      ),
                  ),
            )
          : "") +
        box(
          "Sign-off history",
          list(w.signoffs || [], "at reviewer self reason"),
        )
      );
    }

    case "scope":
      return (
        box(
          "Legal review as of " + (w.asOf || day(w.zone)),
          list(
            d.sources.map((r: R) => ({
              ...r,
              asOf:
                r.status === "Effective" &&
                r.start &&
                r.start <= (w.asOf || day(w.zone)) &&
                (!r.end || r.end >= (w.asOf || day(w.zone)))
                  ? "In recorded interval · verify"
                  : "Unresolved or outside interval",
            })),
            "instrument section asOf",
          ),
        ) +
        box(
          "Scope · explain exclusions and unknowns",
          form(
            "scope",
            "Revise scope",
            fields(
              "model channels people geography children vendors overseas ai sector licences notices retention incident owner reason",
              w.scope,
            ),
          ),
        ) +
        box(
          "Next step",
          link(url + "/controls", "Tailor controls by sector and system") +
            " · " +
            link(url + "/map", "Map activities"),
        ) +
        box(
          "Catalogue changes",
          JSON.stringify(w.library.filter((x: R) => !x.module)) ===
            JSON.stringify(d.library)
            ? "Current"
            : grid(
                d.library.map((x: R, i: number) => [
                  x.title,
                  JSON.stringify(w.library[i]),
                  JSON.stringify(x),
                ]),
              ) + form("pin", "Adopt and reset decisions", fields("reason")),
        )
      );
    case "map":
      return (
        box(
          "Collection → System → Provider → Destination → Deletion",
          table(
            "Collection|System|Provider|Destination|Deletion|Questions",
            w.flows
              .flatMap((f: R) => [
                f,
                ...(f.routes || []).map((r: R) => ({ ...f, ...r, id: f.id })),
              ])
              .map((f: R) => [
                link(root + f.id, f.title),
                link(root + f.system, currentName(w.systems, f.system)),
                link(
                  url + "/vendors/" + f.provider,
                  currentName(w.vendors, f.provider),
                ),
                h(f.destination),
                h(f.deletion),
                ["owner", "destination", "retention", "system", "provider"]
                  .filter((k) => !f[k])
                  .map((k) => "Confirm " + k)
                  .join(", "),
              ]),
          ),
        ) +
        (current(w.flows)
          ? details(
              current(w.flows)!,
              "title purpose team owner source channel people data ground notice recipients destination retention trigger deletion backup",
            ) +
            box(
              "Revise this activity",
              form(
                "reviseFlow",
                "Save revision",
                fields(
                  "title purpose team owner source channel people data ground notice recipients destination retention trigger deletion backup children overseas ai reason",
                  current(w.flows),
                ) +
                  choices(
                    "system",
                    [
                      ["", "Unknown"],
                      ...w.systems.map((x: R) => [x.id, x.title]),
                    ],
                    current(w.flows)?.system,
                  ) +
                  choices(
                    "provider",
                    [["", "None"], ...w.vendors.map((x: R) => [x.id, x.title])],
                    current(w.flows)?.provider,
                  ),
              ),
            ) +
            form(
              "route",
              "Link another path",
              select("system", w.systems) +
                select("provider", w.vendors) +
                fields("destination"),
            )
          : "") +
        (current(w.systems)
          ? details(current(w.systems)!, "title owner location")
          : "") +
        box(
          "Systems",
          list(w.systems, "title owner location", root) +
            form("system", "Add system", fields("title owner location")),
        ) +
        box(
          "Processing activity",
          form(
            "flow",
            "Map activity",
            fields(
              "title purpose team owner source channel people data ground notice recipients destination retention trigger deletion backup children overseas ai",
            ) +
              select("system", w.systems) +
              select("provider", w.vendors) +
              support,
          ),
        )
      );
    case "vendors":
      return (
        box("Providers", list(w.vendors, "title role service review", root)) +
        (current(w.vendors)
          ? details(
              current(w.vendors)!,
              "title role service contract subprocessors locations exit terms review",
            )
          : "") +
        box(
          "Provider",
          form(
            "vendor",
            "Add provider",
            fields(
              "title role service contract subprocessors locations exit terms review",
            ),
          ),
        )
      );
    case "assessment": {
      const t = current(w.checks);
      return (
        "<p>Verified coverage · " +
        cov.display +
        " · " +
        cov.pending +
        " pending scope · " +
        cov.open +
        ' follow-ups</p><div class="split">' +
        box(
          "Checks",
          w.checks
            .filter((x: R) => x.active)
            .map(
              (x: R) =>
                "<p>" +
                link(root + x.id, x.title) +
                "<br>" +
                pill(
                  x.app === "Yes"
                    ? x.decision
                    : x.app === "No"
                      ? "Out of scope"
                      : "Pending scope",
                ) +
                "</p>",
            )
            .join(""),
        ) +
        (!t
          ? box("Select a check", "Open a test to inspect its evidence.")
          : box(
              t.title,
              details(
                w.library[t.index],
                "steps criteria proof frequency owner",
              ) +
                details(t, "decision note reviewer owner due") +
                (gaps(w).some((x) => x.id === t.id)
                  ? link(
                      url + "/results/" + t.id,
                      "Rate and assign this finding",
                    )
                  : "") +
                (t.imported
                  ? box("Imported history · unverified", h(t.imported))
                  : "") +
                list(t.history || [], "decision note reviewer at self") +
                form(
                  "review",
                  "Record decision",
                  choices("decision", [
                    "Waiting",
                    "Gap",
                    "Verified",
                    "Excluded",
                  ]) +
                    fields("note owner next due reason", t) +
                    priority +
                    support,
                ),
            )) +
        "<details open><summary>Evidence</summary>" +
        refs +
        "</details></div>"
      );
    }
    case "evidence": {
      const e = current(proof);
      return (
        box("References · " + w.environment + " / " + w.region, refs) +
        (e
          ? box(
              e.title,
              details(
                e,
                "version system date locator observation limit audience reviewer refresh",
              ) + form("dispute", "Dispute proof", fields("reason")),
            )
          : "") +
        box(
          "Record evidence version",
          form(
            "proof",
            "Save evidence",
            select(
              "previous",
              proof.filter((x: R) => !x.invalid),
            ) +
              fields(
                "title system owner date locator observation limit refresh",
              ) +
              choices("kind", ["Operational", "Policy"]) +
              choices(
                "audience",
                ["Internal", "Client", w.buyer].filter(Boolean),
              ),
          ),
        )
      );
    }
    case "trust": {
      const q = current(w.questions);
      const rows = w.questions.filter(
        (r: R) => !query.state || query.state === r.state,
      );
      const revised = rows.filter((x: R) => x.versions.length > 1).length,
        approved = rows.filter((x: R) => x.versions.length).length;
      const timing = (k: string) => {
        const times = rows.flatMap((r: R) => {
          const end = k === "draft" ? r.firstDraft : r.versions[0]?.at;
          return end ? [Date.parse(end) - Date.parse(r.created)] : [];
        });
        return times.length
          ? Math.round(
              times.reduce((a: number, b: number) => a + b, 0) /
                times.length /
                1000,
            ) + " s"
          : "Not recorded";
      };
      let body =
        '<p title="Means from creation for filtered rows reaching each stage. Corrections count repeat approvals among ever-approved rows.">Mean to draft ' +
        timing("draft") +
        " · approval " +
        timing("approval") +
        " · reused " +
        rows.filter((x: R) => x.reused).length +
        " · corrections " +
        revised +
        "/" +
        approved +
        " · evidence blockers " +
        rows.filter((x: R) => ["Evidence needed", "Recheck"].includes(x.state))
          .length +
        "/" +
        rows.length +
        "</p><form>" +
        choices(
          "state",
          [
            "",
            "New",
            "Draft",
            "Evidence needed",
            "Ready for review",
            "Approved",
            "Recheck",
            "Withdrawn",
          ],
          query.state,
        ) +
        button("Filter") +
        "</form>" +
        box(
          "Buyer · " + (w.buyer || "Not recorded"),
          list(rows, "question code format topic state", root),
        );
      if (!q)
        return (
          body +
          box(
            "Questionnaire",
            link("/example.xlsx", "Download sample workbook") +
              "<p>Values only · 2 MB. Default headers in order. Separate selected sheet names and mapped headers with |. Leave selection blank for all visible sheets.</p>" +
              form(
                "import",
                "Preview or import",
                fields("file selected mapping", {
                  mapping: headers.join("|"),
                }) + check("confirm", "Confirm after preview"),
              ),
          ) +
          box(
            "Manual entry",
            form(
              "question",
              "Add question",
              fields("code section question format"),
            ),
          )
        );
      const suggestions = c.work
        .filter((e: R) =>
          ["product", "region", "environment", "buyer"].every(
            (k) => e[k] === w[k],
          ),
        )
        .flatMap((e: R) =>
          e.questions.filter(
            (x: R) =>
              x.id !== q.id &&
              x.state === "Approved" &&
              x.question === q.question,
          ),
        );
      const tools = localTools(c, w);
      const assistance =
        "<details><summary>Local suggestions · no AI</summary>" +
        details(
          {
            ...tools.organise(q),
            draft: tools.draft(q),
            warnings: tools.review(q),
            request: tools.request(q),
          },
          "topic claims draft warnings request",
        ) +
        list(tools.match(q), "title version locator") +
        "</details>";
      return (
        box(
          q.question,
          pill(q.state) +
            assistance +
            details(q, "code sheet row format notes") +
            table(
              "Claim|Decision|Limit|Evidence",
              q.claims.map((t: R) => [
                h(t.text),
                h(t.result),
                h(t.limit),
                t.groups
                  .map((g: string[]) =>
                    g.map((k) => h(currentName(proof, k))).join(" or "),
                  )
                  .join(" and "),
              ]),
            ) +
            form(
              "claim",
              "Save claim",
              choices("replace", [
                ["", "New claim"],
                ...q.claims.map((x: R) => [x.id, x.text]),
              ]) +
                fields("text limit") +
                choices("result", [
                  "Unknown",
                  "Confirmed",
                  "Negative",
                  "Qualified",
                ]) +
                support,
            ) +
            refs,
        ) +
        box(
          "Buyer wording",
          list(suggestions, "question answer qualification") +
            (suggestions.length
              ? form(
                  "reuse",
                  "Copy as draft",
                  choices(
                    "source",
                    suggestions.map((x: R) => [x.id, x.answer]),
                  ),
                )
              : "") +
            "<p>Suggestions match exact question, scope and buyer. Review each claim before reuse.</p>" +
            form(
              "draft",
              "Save draft",
              fields("answer qualification topic owner next due", q),
            ) +
            (q.state === "Ready for review" && valid(c, w, q)
              ? form(
                  "approve",
                  "Approve answer",
                  check(
                    "confirm",
                    "Approve saved wording for " +
                      w.buyer +
                      " · own preparation counts as self-review",
                  ),
                )
              : "<p>Approval requires a saved draft and supported claims.</p>") +
            form("withdraw", "Withdraw answer") +
            list(q.versions, "answer qualification reviewer self at"),
        ) +
        body
      );
    }
    case "requests": {
      const r = current(w.requests);
      return (
        box(
          "Evidence requests",
          list(
            [...w.requests].sort((a, b) => a.owner.localeCompare(b.owner)),
            "question owner status due",
            root,
          ),
        ) +
        (r
          ? box(
              r.question,
              '<button data-copy="' +
                h(
                  [
                    r.owner,
                    r.question,
                    r.reason,
                    r.proof,
                    r.range,
                    r.redaction,
                    r.due,
                  ].join("\n"),
                ) +
                '">Copy request</button>' +
                form(
                  "progress",
                  "Update request",
                  choices("status", [
                    "Requested",
                    "Received",
                    "Rejected",
                    "Recheck",
                  ]) + fields("reason"),
                ),
            )
          : "") +
        box(
          "Request evidence",
          form(
            "request",
            "Create request",
            fields("owner question reason proof range redaction due", {
              redaction: "Remove personal data and secrets.",
            }),
          ),
        )
      );
    }
    case "actions": {
      const a = current(w.actions);
      return (
        box(
          "Findings",
          list(w.actions, "title priority owner due status", root),
        ) +
        (a
          ? box(
              a.title,
              details(
                a,
                "observation consequence action test note proof revisit",
              ) +
                form(
                  "retest",
                  "Save retest",
                  choices("status", ["Closed", "Accepted", "Reopened"]) +
                    fields("note proof revisit"),
                ),
            )
          : "") +
        box(
          "Record a gap",
          form(
            "action",
            "Add action",
            fields(
              "title observation consequence action owner due test reason",
            ) +
              priority +
              support,
          ),
        )
      );
    }
    case "reports":
      return (
        box(
          "Monthly review",
          list(w.cycles, "date changes upcoming requests next") +
            form("cycle", "Compare with previous", fields("next")),
        ) +
        box(
          "Prepare handover",
          "<p>Buyer_Responses is a companion. Buyer_Template_Copy rebuilds approved plain text templates, preserving sheet and row positions with fresh formatting. Originals remain private. Review the exact rows first. Release never sends a file.</p>" +
            form(
              "prepare",
              "Preview",
              choices("type", [...types, "Buyer_Template_Copy"]),
            ) +
            form(
              "release",
              "Release file",
              choices("type", [...types, "Buyer_Template_Copy"]) +
                check("partial", "Approve partial delivery") +
                (ctx.u.solo
                  ? ""
                  : check(
                      "shared",
                      "Share client report with client viewers",
                    )) +
                check("confirm", "I reviewed and approve these fields"),
            ),
        ) +
        box(
          "Frozen releases",
          table(
            "File|Status|Reviewer|Hash|",
            w.releases.map((r: R) => [
              r.flag || r.status !== "Released"
                ? h(r.filename)
                : link(
                    "/file/" + c.id + "/work/" + w.id + "/" + r.id,
                    r.filename,
                  ),
              pill(r.flag ? "Review required" : r.status),
              h(r.reviewer),
              h(r.hash),
              link(root + r.id, "Details"),
            ]),
          ),
        ) +
        (current(w.releases)
          ? form("recall", "Withdraw future access", fields("reason"))
          : "")
      );
    case "history":
      return box(
        "Review history",
        list(
          d.audit.filter((x: R) => x.work === w.id).reverse(),
          "at actor op revision reason",
        ),
      );
    default:
      return (
        '<div class="journey">' +
        stages(w)
          .map(
            ([route, title, state], i) =>
              '<a href="' +
              url +
              "/" +
              route +
              '"><small>0' +
              (i + 1) +
              "</small><b>" +
              h(title) +
              "</b>" +
              h(state) +
              "</a>",
          )
          .join("") +
        "</div>" +
        box(
          "Review priorities",
          link(url + "/questions", issues(w).length + " open questions") +
            " · " +
            link(url + "/results", gaps(w).length + " findings") +
            " · " +
            link(url + "/controls", "Choose additional tests") +
            table(
              "First to address|Owner|Deadline",
              gaps(w)
                .slice(0, 5)
                .map((t) => [
                  link(url + "/results/" + t.id, t.title),
                  h(t.owner),
                  date(t.due),
                ]),
            ),
        ) +
        box(
          "Next milestone",
          details(
            w,
            "product environment region buyer owner due review independent",
          ) +
            link(url + "/trust", "Open questionnaire") +
            " · " +
            link(url + "/scope", "Confirm scope"),
        ) +
        box(
          "Operational coverage",
          cov.display + " · " + cov.pending + " pending scope",
        ) +
        box("Delivery", link(url + "/reports", "Prepare handover"))
      );
  }
}
const priority = choices("priority", ["Medium", "High", "Low"]);
function currentName(rows: R[], id: string) {
  return rows.find((r) => r.id === id)?.title || "Unknown";
}
