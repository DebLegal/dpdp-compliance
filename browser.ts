import { vault } from "./vault.ts";
import { chromium } from "playwright";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import { once } from "node:events";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { example } from "./files.ts";
import Excel from "exceljs";
fs.mkdirSync("private", { recursive: true });
const dir = fs.mkdtempSync("private/qa-"),
  env = {
    ...process.env,
    DESK_DIR: dir,
    PORT: "3157",
    COMPLIRA_ACCOUNTS: "",
    DATABASE_URL: "",
    COMPLIRA_KEY: randomBytes(32).toString("hex"),
  };
const start = async () => {
  const proc = spawn(process.execPath, ["--import", "tsx", "server.ts"], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  await Promise.race([
    once(proc.stdout, "data"),
    once(proc, "exit").then(() => {
      throw Error("server failed");
    }),
  ]);
  return proc;
};
let proc = await start();
const stop = async () => {
  proc.kill();
  await once(proc, "exit");
};
const browser = await chromium.launch({
  executablePath: fs.existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
const p = await (await browser.newContext()).newPage();
p.setDefaultTimeout(12000);
p.on("dialog", (d) => d.accept());
const origin = "http://127.0.0.1:3157";
const goto = async (path: string) => {
  await p.goto(origin + path);
};
const workbook = await example();
const submit = async (op: string, values: Record<string, string> = {}) => {
  console.log(op);
  const f =
    op === "login"
      ? p.locator('form[action="/login"]')
      : p.locator('form:has(input[name=op][value="' + op + '"])');
  for (const [k, v] of Object.entries(values)) {
    const input = f.locator('[name="' + k + '"]');
    if (k === "file")
      await input.setInputFiles({
        name: "demo.xlsx",
        mimeType: "application/octet-stream",
        buffer: workbook,
      });
    else if ((await input.getAttribute("type")) === "checkbox")
      await input.check();
    else if ((await input.evaluate((x) => x.tagName)) === "SELECT")
      await input.selectOption(v);
    else await input.fill(v);
  }
  await Promise.all([
    p.waitForNavigation(),
    f.locator("button:not([type=button])").click(),
  ]);
  if (await p.getByText("Could not complete this step").count())
    throw Error(await p.locator("body").innerText());
};
const login = { username: "Founder", password: randomUUID() };
try {
  await goto("/");
  assert(p.url().endsWith("/today"));
  assert.equal(await p.locator("input[type=password]").count(), 0);
  await goto("/login");
  assert(p.url().endsWith("/today"));
  assert.equal(
    (
      await p.request.post(origin + "/today", {
        headers: { Origin: "https://example.invalid" },
      })
    ).status(),
    403,
  );
  const explore = p
    .locator("main")
    .getByRole("button", { name: "Explore sample workspace" });
  for (const width of [1280, 390]) {
    await p.setViewportSize({ width, height: 720 });
    const bounds = await explore.boundingBox();
    assert(
      bounds &&
        bounds.x >= 0 &&
        bounds.x + bounds.width <= width &&
        bounds.y >= 0 &&
        bounds.y + bounds.height <= 720,
    );
  }
  await Promise.all([p.waitForNavigation(), explore.click()]);
  await p.setViewportSize({ width: 1280, height: 900 });
  assert.match(await p.innerText("body"), /MangoBay/);
  await submit("switch");
  await goto("/clients");
  const stale = await p.context().newPage();
  await stale.goto(origin + "/clients");
  await submit("client", { name: "QA Fictional" });
  await stale.fill("[name=name]", "Stale");
  await Promise.all([
    stale.waitForNavigation(),
    stale.getByText("Create client").click(),
  ]);
  assert.match(await stale.innerText("body"), /out of date/);
  await stale.close();
  await submit("engagement", {
    product: "Desk",
    environment: "Production",
    region: "India",
    buyer: "Buyer",
  });
  const base = new URL(p.url()).pathname;
  await p.setViewportSize({ width: 390, height: 860 });
  await goto(base + "/evidence");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.doesNotMatch(await p.innerText("body"), /MangoBay/);
  await submit("proof", {
    title: "Review",
    owner: "Lead",
    date: "2025-01-01",
    locator: "PRIVATE-RESTRICTED",
    observation: "Sample reviewed",
    refresh: "2099-01-01",
  });
  await p.setViewportSize({ width: 1280, height: 900 });
  await goto(base + "/trust");
  await submit("import", { file: "x" });
  await goto(base + "/trust");
  await submit("import", { file: "x", confirm: "on" });
  await p.getByText("Is access reviewed?").focus();
  await p.keyboard.press("ArrowDown");
  assert.equal(
    await p.evaluate(() => document.activeElement?.textContent),
    "How is deletion tested?",
  );
  await p.getByText("Is access reviewed?").click();
  await p.locator("[name=support]").selectOption({ index: 1 });
  await submit("claim", { text: "Access reviewed", result: "Confirmed" });
  await submit("draft", { answer: "Yes, in production." });
  await submit("approve", { confirm: "on" });
  await goto(base + "/scope");
  await submit("scope", {
    children: "No",
    vendors: "Yes",
    ai: "Yes",
    overseas: "Yes",
    reason: "Adults only",
    owner: "Founder",
  });
  await goto(base + "/vendors");
  await submit("vendor", { title: "Fictional provider" });
  await goto(base + "/map");
  await submit("system", { title: "Desk" });
  await p.locator("[name=system]").selectOption({ index: 1 });
  await p.locator("[name=provider]").selectOption({ index: 1 });
  await submit("flow", {
    title: "Intake",
    destination: "India",
    owner: "Lead",
  });
  await goto(base + "/assessment");
  await p.getByText("Collection purpose · Intake").click();
  await p.locator("[name=support]").selectOption({ index: 1 });
  await submit("review", {
    decision: "Verified",
    note: "Test sample inspected",
  });
  assert.match(await p.innerText("body"), /1\/11/);
  await goto(base + "/requests");
  await submit("request", {
    owner: "Engineering",
    question: "Backup deletion?",
    reason: "Retention",
    proof: "Run log",
    range: "Previous month",
    due: "2099-01-01",
  });
  await p.getByText("Backup deletion?").click();
  await submit("progress", { status: "Received" });
  await goto(base + "/actions");
  await submit("action", {
    title: "Owner needed",
    observation: "Missing",
    consequence: "Delayed response",
    action: "Assign owner",
    reason: "Open question",
    owner: "Lead",
    due: "2099-01-01",
    test: "Inspect assignment",
  });
  await p.getByText("Owner needed").click();
  await submit("retest", {
    note: "Assignment confirmed",
    proof: "Ticket observed",
  });
  await goto(base + "/map");
  await p.getByText("Intake", { exact: true }).click();
  await submit("reviseFlow", {
    reason: "Confirm lifecycle",
    purpose: "Onboarding",
    retention: "30 days",
    deletion: "Scheduled",
  });
  await goto(base + "/assessment");
  await p.getByText("Collection purpose · Intake").click();
  await p.locator("[name=support]").selectOption({ index: 1 });
  await submit("review", {
    decision: "Verified",
    note: "Updated sample inspected",
  });
  await goto(base + "/questions");
  await submit("query", {
    title: "Confirm hosting region",
    reason: "Verify mapping",
    owner: "Lead",
    due: "2099-01-01",
  });
  await p.getByText("Confirm hosting region").click();
  await submit("resolve", { note: "Reviewed configuration" });
  await goto(base + "/controls");
  await submit("module", {
    module: "Infrastructure",
    reason: "Hosted service",
  });
  await p.getByText("Tenant separation · Desk").click();
  await submit("review", {
    decision: "Gap",
    note: "Missing test",
    owner: "Lead",
    due: "2099-01-01",
    next: "Test isolation",
    reason: "Buyer request",
  });
  await p.getByText("Rate and assign this finding").click();
  await submit("rate", {
    impact: "3",
    likelihood: "2",
    reason: "Review required",
  });
  await submit("plan", {
    consequence: "Access uncertainty",
    test: "Check two tenants",
  });
  await goto(base + "/results");
  await submit("sign", { reason: "Ratings reviewed", confirm: "on" });
  assert.match(await p.innerText("body"), /6 \/ 9/);
  await goto(base + "/reports");
  for (const type of [
    "Buyer_Responses",
    "Readiness_Review",
    "Monthly_Changes",
    "Gap_Register",
  ]) {
    if (type === "Monthly_Changes") await submit("cycle", { next: "Review" });
    await submit("prepare", { type });
    await goto(base + "/reports");
    await submit("release", { type, confirm: "on", partial: "on" });
    const download = p.waitForEvent("download");
    await p.locator('a[href^="/file/"]').last().click();
    const f = await download;
    fs.mkdirSync(dir + "/outputs", { recursive: true });
    const path = dir + "/outputs/" + f.suggestedFilename();
    await f.saveAs(path);
    if (type === "Gap_Register") {
      const book = new Excel.Workbook();
      await book.xlsx.readFile(path);
      assert.equal(book.worksheets[0].getCell("H2").text, "6");
      assert(!JSON.stringify(book.model).includes("PRIVATE-RESTRICTED"));
    }
    if (type === "Buyer_Responses") {
      const b = new Excel.Workbook();
      await b.xlsx.readFile(path);
      assert.equal(b.worksheets[0].rowCount, 2);
      assert.equal(b.worksheets[0].getCell("C2").text, "001");
      assert(!JSON.stringify(b.model).includes("PRIVATE-RESTRICTED"));
    }
  }
  for (const section of ["overview", "results", "controls"]) {
    await goto(base + "/" + section);
    await p.screenshot({
      path: dir + "/outputs/" + section + ".png",
      fullPage: true,
    });
  }
  await goto("/today");
  for (const width of [1440, 1280, 768, 390]) {
    await p.setViewportSize({ width, height: 900 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.screenshot({ path: dir + "/outputs/today-" + width + ".png" });
  }
  await stop();
  const ops = (args: string[]) =>
    execFileSync(process.execPath, ["--import", "tsx", "ops.ts", ...args], {
      env,
    }).toString();
  const backup = ops(["backup"]).split("\n")[0].trim();
  env.DESK_DIR = dir + "-restored";
  console.log(ops(["restore", backup]));
  assert(!fs.readFileSync(backup, "utf8").includes("QA Fictional"));
  const restored = ops(["backup"]).split("\n")[0].trim();
  const extract = (path: string) =>
    JSON.parse(
      vault(env.COMPLIRA_KEY).open(
        JSON.parse(fs.readFileSync(path, "utf8")),
        "backup/v1",
      ).data,
    );
  assert.deepEqual(extract(backup).s.body, extract(restored).s.body);
  assert.deepEqual(extract(backup).accounts, extract(restored).accounts);
  proc = await start();
  await goto("/today");
  assert(p.url().endsWith("/today"));
  await goto(base + "/reports");
  assert.equal(await p.locator('a[href^="/file/"]').count(), 4);
  await goto(base + "/evidence");
  await p.getByText("Review v1").click();
  await submit("dispute", { reason: "Changed" });
  await goto(base + "/trust");
  assert.match(await p.innerText("tbody"), /Recheck/);
  await goto(base + "/reports");
  assert.match(await p.innerText("body"), /Review required/);
  await goto("/settings");
  assert.equal(await p.locator("input[type=password]").count(), 0);
  await stop();
  env.COMPLIRA_ACCOUNTS = "1";
  proc = await start();
  await goto("/login");
  await p.fill("[name=username]", login.username);
  await p.fill("[name=password]", login.password);
  await Promise.all([p.waitForNavigation(), p.click("button")]);
  await goto("/settings");
  const viewer = { username: "Viewer", password: randomUUID() };
  await submit("invite", { ...viewer, role: "Viewer" });
  const other = await browser.newPage();
  await other.goto(origin + "/login");
  await other.fill("[name=username]", viewer.username);
  await other.fill("[name=password]", viewer.password);
  await Promise.all([other.waitForNavigation(), other.click("button")]);
  await other.goto(origin + base + "/trust");
  assert.doesNotMatch(await other.innerText("body"), /Is access reviewed/);
  assert.match(await other.innerText("body"), /Shared documents/);
  await stop();
  env.COMPLIRA_ACCOUNTS = "";
  proc = await start();
  await goto("/today");
  assert(p.url().endsWith("/login"));
  await submit("login", login);
  await goto("/settings");
  await submit("revoke");
  await other.goto(origin + "/today");
  assert(other.url().endsWith("/login"));
  await stop();
  proc = await start();
  await goto("/");
  assert(p.url().endsWith("/today"));
  await goto(base + "/reports");
  assert.match(await p.innerText("body"), /Review required/);
  console.log("Browser and recovery passed");
} finally {
  await browser.close();
  if (proc.exitCode === null && !proc.signalCode) await stop();
}
