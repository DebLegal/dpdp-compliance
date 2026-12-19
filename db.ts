import { vault } from "./vault.ts";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import { randomBytes, scryptSync } from "node:crypto";
import { initial } from "./domain.ts";
if (fs.existsSync(".env")) process.loadEnvFile();
export const storage = vault(process.env.COMPLIRA_KEY);
export const dir = process.env.DESK_DIR || "private";
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
const db = process.env.DATABASE_URL
  ? new pg.Client({ connectionString: process.env.DATABASE_URL })
  : new PGlite(dir + "/pg");
if (db instanceof pg.Client) await db.connect();
export async function sql(q: string, p: any[] = []): Promise<any[]> {
  return (await (db as pg.Client).query(q, p)).rows;
}
for (const q of fs.readFileSync("001.sql", "utf8").split(";"))
  if (q.trim()) await sql(q);
await sql("insert into desk values(1,0,$1) on conflict do nothing", [
  JSON.stringify(storage.seal(initial(), "workspace/v1")),
]);
export async function read() {
  const row = (await sql("select * from desk"))[0];
  if (process.env.COMPLIRA_KEY && !row.body.sealed)
    throw Error(
      "Existing plaintext workspace. Back it up without COMPLIRA_KEY and restore into a new protected destination.",
    );
  row.body = storage.open(row.body, "workspace/v1");
  return row;
}
export async function save(s: any) {
  if (
    !(
      await sql(
        "update desk set body=$1,revision=revision+1 where revision=$2 returning id",
        [JSON.stringify(storage.seal(s.body, "workspace/v1")), s.revision],
      )
    ).length
  )
    throw Error("Another edit was saved. Refresh and check your changes.");
}
export function hash(p: string, salt = randomBytes(16).toString("hex")) {
  return salt + ":" + scryptSync(p, salt, 64).toString("hex");
}
export async function close() {
  if (db instanceof pg.Client) await db.end();
  else await db.close();
}
