import { register, gaps } from "./review.ts";
import Excel from "exceljs";
import { parse } from "csv-parse/sync";
import PDF from "pdfkit";
import yauzl from "yauzl";
import { need, coverage, type R } from "./domain.ts";
export const headers = [
  "Question ID",
  "Section",
  "Question",
  "Product",
  "Required format",
  "Answer",
  "Notes",
];
export async function sheet(rows: string[][]) {
  const book = new Excel.Workbook(),
    ws = book.addWorksheet("Complira");
  ws.addRows(rows);
  ws.columns.forEach((col) => (col.width = 32));
  ws.eachRow((r, i) => {
    r.alignment = { wrapText: true, vertical: "top" };
    r.height = Math.min(
      405,
      22 *
        Math.max(
          ...rows[i - 1].map((x) =>
            String(x)
              .split("\n")
              .reduce((n, l) => n + 1 + Math.floor(l.length / 28), 0),
          ),
        ),
    );
    if (i === 1) {
      r.font = { bold: true, color: { argb: "FFFFFFFF" } };
      r.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF071826" },
      };
    }
  });
  ws.views = [{ state: "frozen", ySplit: 1 }];
  return Buffer.from(await book.xlsx.writeBuffer());
}
export const example = () =>
  sheet([
    headers,
    ["001", "Operations", "Is access reviewed?", "Desk", "Text", "", ""],
    ["002", "Privacy", "How is deletion tested?", "Desk", "Text", "", ""],
  ]);
async function inspect(data: Buffer) {
  await new Promise<void>((resolve, reject) =>
    yauzl.fromBuffer(data, { lazyEntries: true }, (err, z) => {
      if (err) return reject(err);
      let size = 0;
      z.on("error", reject)
        .on("end", resolve)
        .on("entry", (e) => {
          size += e.uncompressedSize;
          if (
            z.entryCount > 150 ||
            size > 8000000 ||
            /bin$|externalLinks|embeddings/i.test(e.fileName)
          )
            return reject(
              Error("Large or active workbook. Supply a values-only copy."),
            );
          z.readEntry();
        });
      z.readEntry();
    }),
  );
}
export async function load(
  data: Buffer,
  name: string,
  mapping = "",
  selected = "",
) {
  const sheets: Record<string, string[][]> = Object.create(null),
    warnings: string[] = [];
  if (/\.csv$/i.test(name))
    sheets.CSV = parse(data, {
      bom: true,
      relax_column_count: true,
      max_record_size: 30000,
    });
  else {
    need(/\.xlsx$/i.test(name), "Choose CSV or XLSX.");
    await inspect(data);
    const book = new Excel.Workbook();
    await book.xlsx.load(data as any);
    for (const s of book.worksheets) {
      if (s.state !== "visible") {
        warnings.push("Skipped hidden sheet " + s.name);
        continue;
      }
      need(
        s.rowCount <= 3000 && s.columnCount < 100 && !s.model.merges?.length,
        "Merged or oversized sheet. Provide a simple table.",
      );
      const rows: string[][] = [];
      for (let i = 1; i <= s.rowCount; i++) {
        const row = s.getRow(i);
        need(!row.hidden, "Remove hidden rows.");
        rows.push(
          Array.from({ length: s.columnCount }, (_, j) => {
            const cell = row.getCell(j + 1);
            need(
              !cell.formula &&
                !cell.hyperlink &&
                !cell.note &&
                !s.getColumn(j + 1).hidden,
              "Remove formulas, links, hidden columns and notes.",
            );
            return typeof cell.value === "number" && /^0+$/.test(cell.numFmt)
              ? cell.text.padStart(cell.numFmt.length, "0")
              : cell.text;
          }),
        );
      }
      sheets[s.name] = rows;
    }
  }
  const rows: R[] = [];
  for (const [sheet, lines] of Object.entries(sheets)) {
    if (selected && !selected.split("|").includes(sheet)) continue;
    const h = lines[0]?.map((x) => x.trim().toLowerCase()) || [];
    const idx = (mapping ? mapping.split("|") : headers).map((k) =>
      h.indexOf(k.trim().toLowerCase()),
    );
    need(
      idx.length === 7 &&
        idx[2] >= 0 &&
        new Set(h.filter(Boolean)).size === h.filter(Boolean).length,
      "Map seven headers in order, including a unique Question header.",
    );
    lines.slice(1).forEach((l, i) => {
      if (!l.some((x) => x.trim())) {
        warnings.push(sheet + " blank row " + (i + 2));
        return;
      }
      const [code, section, question, product, format, answer, notes] = idx.map(
        (k) => l[k] || "",
      );
      need(
        question.trim() && rows.length < 3000,
        "Missing question or over 3000 rows.",
      );
      rows.push({
        sheet,
        row: i + 2,
        code,
        section,
        question,
        product,
        format,
        answer,
        notes,
      });
    });
  }
  need(rows.length, "No questions selected.");
  return { rows, warnings };
}
export const types = [
  "Buyer_Responses",
  "Readiness_Review",
  "Data_Map",
  "Action_Plan",
  "Monthly_Changes",
  "Evidence_Register",
  "Exceptions",
  "Review_History",
  "Gap_Register",
];
export function output(c: R, w: R, d: R, type: string) {
  const n = types.indexOf(type);
  need(n >= 0);
  const yes = w.questions.filter((q: R) => q.state === "Approved"),
    no = w.questions.filter((q: R) => q.state !== "Approved");
  const table = (list: R[], keys: string) => [
    keys.split("|"),
    ...list.map((r) => keys.split("|").map((k) => String(r[k] ?? ""))),
  ];
  const rows: string[][] = [
    () =>
      table(
        yes,
        "sheet|row|code|section|question|product|answer|qualification",
      ),
    () => [
      ["Scope", w.product, w.environment, w.region],
      ["Method", "Operational sampling · " + coverage(w).display],
      [
        "Limitations",
        coverage(w).pending +
          " pending scope decisions. No legal certification.",
      ],
      ...table(
        w.checks.filter((x: R) => x.active),
        "title|app|decision|priority|owner|next|due",
      ),
      ...table(w.actions, "title|owner|status|action"),
    ],
    () =>
      table(
        w.flows
          .flatMap((f: R) => [
            f,
            ...(f.routes || []).map((r: R) => ({ ...f, ...r })),
          ])
          .map((x: R) => ({
            ...x,
            system: w.systems.find((a: R) => a.id === x.system)?.title,
            provider: w.vendors.find((a: R) => a.id === x.provider)?.title,
          })),
        "title|purpose|people|data|system|provider|destination|retention|deletion|owner",
      ),
    () => table(w.actions, "priority|title|action|owner|due|test|status"),
    () => table(w.cycles, "date|changes|upcoming|requests|next"),
    () =>
      table(
        c.proof
          .filter(
            (x: R) =>
              x.product === w.product &&
              x.environment === w.environment &&
              x.region === w.region,
          )
          .map((e: R) => ({
            ...e,
            linked: [
              ...w.questions
                .filter((q: R) =>
                  q.claims.some((t: R) => t.groups?.flat().includes(e.id)),
                )
                .map((q: R) => q.question),
              ...w.checks
                .filter((t: R) => t.groups?.flat().includes(e.id))
                .map((t: R) => t.title),
            ].join(", "),
          })),
        "title|version|locator|limit|owner|refresh|invalid|linked",
      ),
    () => table(no, "sheet|row|question|state|owner|next"),
    () =>
      table(
        d.audit.filter((x: R) => x.work === w.id),
        "at|actor|op|object|revision|reason",
      ),
    () => register(w),
  ][n]();
  return {
    rows,
    omitted: n === 0 ? no.length : 0,
    audience: n === 0 ? w.buyer : n >= 5 && n !== 8 ? "Internal" : "Client",
    ids: (n === 0 ? yes : n === 1 ? w.checks : n === 8 ? gaps(w) : []).map(
      (x: R) => x.id,
    ),
    ext: [1, 4].includes(n) ? "pdf" : n === 7 ? "csv" : "xlsx",
  };
}
export async function render(out: R, title: string, footer: string) {
  if (out.ext === "xlsx") return sheet(out.rows);
  if (out.ext === "csv")
    return Buffer.from(
      "\ufeff" +
        out.rows
          .map((r: string[]) =>
            r
              .map(
                (x) =>
                  '"' +
                  (/^[\s=+@-]/.test(x) ? "'" : "") +
                  x.replaceAll('"', '""') +
                  '"',
              )
              .join(","),
          )
          .join("\r\n"),
    );
  const pdf = new PDF({ size: "A4", margin: 48, bufferPages: true }),
    chunks: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve) =>
    pdf
      .on("data", (b) => chunks.push(b))
      .on("end", () => resolve(Buffer.concat(chunks))),
  );
  for (const [script, suffix] of [
    ["latin", ""],
    ["devanagari", "-devanagari"],
    ["bengali", "-bengali"],
  ]) {
    const name = "noto-sans" + suffix;
    pdf.registerFont(
      script,
      "node_modules/@fontsource/" +
        name +
        "/files/" +
        name +
        "-" +
        script +
        "-400-normal.woff",
    );
  }
  function line(text: string) {
    const parts =
      text.match(/[\u0900-\u097f]+|[\u0980-\u09ff]+|[^\u0900-\u09ff]+/gu) || [];
    parts.forEach((part, i) =>
      pdf
        .font(
          /[\u0900-\u097f]/.test(part)
            ? "devanagari"
            : /[\u0980-\u09ff]/.test(part)
              ? "bengali"
              : "latin",
        )
        .text(part, { continued: i < parts.length - 1, lineGap: 2 }),
    );
    pdf.moveDown(0.55);
  }
  pdf
    .fillColor("#071826")
    .font("latin")
    .fontSize(19)
    .text("Complira")
    .moveDown(0.4);
  pdf.rect(48, pdf.y, 498, 2).fill("#E86F24").moveDown();
  pdf.fillColor("#071826").fontSize(14);
  line(title.replaceAll("_", " "));
  pdf.fontSize(10);
  for (const row of out.rows)
    line(row.map((x: string) => x || "–").join("    /    "));
  line(footer);
  const count = pdf.bufferedPageRange().count;
  for (let i = 0; i < count; i++) {
    pdf.switchToPage(i);
    pdf
      .font("latin")
      .fontSize(9)
      .text("Complira     " + (i + 1) + " / " + count, 48, 780, {
        lineBreak: false,
      });
  }
  pdf.end();
  return finished;
}

// Rebuild a values-only copy. Never return original ZIP members, styles,
// properties, hidden content, relationships or free-form Notes.
export async function templateCopy(w: R) {
  const reason =
    "Use Buyer_Responses instead. Template copy requires one fully approved plain XLSX with the seven standard headers, empty Answer and Notes, and all sheets imported.";
  need(w.batches.length === 1 && w.buyer, reason);
  const batch = w.batches[0],
    source = Buffer.from(batch.original, "base64");
  need(
    source[0] === 80 &&
      w.questions.every(
        (q: R) => q.batch === batch.hash && q.state === "Approved",
      ),
    reason,
  );
  const { rows, warnings } = await load(source, "input.xlsx");
  need(
    !warnings.some((x) => x.startsWith("Skipped")) &&
      rows.length === w.questions.length,
    reason,
  );
  const incoming = new Excel.Workbook(),
    copy = new Excel.Workbook();
  await incoming.xlsx.load(source as any);
  const preview: string[][] = [];
  for (const ws of incoming.worksheets) {
    need(
      ws.columnCount === 7 &&
        headers.every((x, i) => ws.getCell(1, i + 1).value === x),
      reason,
    );
    const clean = copy.addWorksheet(ws.name);
    preview.push([ws.name, ...headers]);
    clean.addRow(headers);
    clean.columns.forEach(
      (col, j) =>
        (col.width = Math.max(
          j === 5 ? 45 : 15,
          Math.min(70, ws.getColumn(j + 1).width || 24),
        )),
    );
    clean.getRow(1).font = { bold: true };
    for (let r = 2; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      if (!row.hasValues) continue;
      const q = w.questions.find((x: R) => x.sheet === ws.name && x.row === r);
      need(q && !row.getCell(6).text && !row.getCell(7).text, reason);
      const values = [q.code, q.section, q.question, q.product, q.format];
      values.forEach((v, j) => {
        const cell = row.getCell(j + 1);
        need(
          (cell.value === null || typeof cell.value === "string") &&
            cell.text === v,
          reason,
        );
      });
      values.push([q.answer, q.qualification].filter(Boolean).join("\n"), "");
      const target = clean.getRow(r);
      target.values = values;
      target.alignment = { wrapText: true, vertical: "top" };
      target.height = Math.min(
        405,
        Math.max(
          36,
          ...values.map(
            (v) => 18 * (v.split("\n").length + Math.ceil(v.length / 20)),
          ),
        ),
      );
      preview.push([String(r), ...values]);
    }
  }
  return {
    rows: preview,
    omitted: 0,
    ids: w.questions.map((q: R) => q.id),
    ext: "xlsx",
    audience: w.buyer,
    bytes: Buffer.from(await copy.xlsx.writeBuffer()),
  };
}
