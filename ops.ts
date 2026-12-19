import fs from "node:fs";
import { storage, close, dir, read, save, sql } from "./db.ts";
import { need, sample, digest } from "./domain.ts";
const [, , cmd, path] = process.argv;
try {
  const s = await read(),
    accounts = await sql("select * from accounts order by login");
  if (cmd === "sample") {
    sample(s.body);
    await save(s);
  }
  if (cmd === "backup") {
    const file = dir + "/backup-" + Date.now() + ".json",
      data = JSON.stringify({ s, accounts });
    fs.writeFileSync(
      file,
      JSON.stringify(storage.seal({ data, hash: digest(data) }, "backup/v1")),
      {
        flag: "wx",
        mode: 0o600,
      },
    );
    console.log(file);
  }
  if (cmd === "restore") {
    need(
      path && s.revision === 0 && !accounts.length,
      "Specify a backup and a fresh empty destination",
    );
    const { data, hash } = storage.open(
      JSON.parse(fs.readFileSync(path, "utf8")),
      "backup/v1",
    );
    need(digest(data) === hash);
    const b = JSON.parse(data);
    await sql("begin");
    try {
      for (const a of b.accounts)
        await sql("insert into accounts values($1,$2,$3,$4,$5)", [
          a.id,
          a.login,
          a.digest,
          a.role,
          a.client,
        ]);
      await save({ ...s, body: b.s.body });
      await sql("update desk set revision=$1 where id=1", [
        Math.max(1, b.s.revision),
      ]);
      await sql("commit");
    } catch (e) {
      await sql("rollback");
      throw e;
    }
  }
  console.log(
    "Clients:",
    (await read()).body.clients.length,
    "Accounts:",
    (await sql("select id from accounts")).length,
  );
} finally {
  await close();
}
