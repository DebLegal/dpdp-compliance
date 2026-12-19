import { z } from "zod";
import { need } from "./domain.ts";
export function legacy(file: Buffer) {
  need(file.length <= 2000000);
  const str = z.string().max(5000);
  const rows = z
    .strictObject({
      at: z.iso.datetime({ offset: true }),
      clients: z
        .array(
          z.strictObject({
            name: str.min(1),
            sector: str.optional(),
            owner: str.optional(),
            scope: str.optional(),
            map: z.array(z.array(str).length(7)).default([]),
            trust: z
              .array(
                z.strictObject({
                  question: str.min(1),
                  answer: str.optional(),
                }),
              )
              .default([]),
            reviews: z.array(str).max(12).default([]),
            signed: z.boolean().optional(),
            log: z.array(str).optional(),
          }),
        )
        .min(1),
    })
    .parse(JSON.parse(file.toString())).clients;
  need(
    new Set(rows.map((x) => x.name.trim().toLowerCase())).size === rows.length,
    "Duplicate names",
  );
  return rows;
}
