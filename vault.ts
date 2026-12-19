import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export function vault(secret?: string) {
  if (secret && !/^[a-f0-9]{64}$/i.test(secret))
    throw Error("COMPLIRA_KEY must be 32 random bytes in hexadecimal.");
  const key = secret ? Buffer.from(secret, "hex") : undefined;
  function seal(value: unknown, context: string) {
    if (!key) return value;
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(Buffer.from(context));
    const bytes = Buffer.concat([
      cipher.update(JSON.stringify(value), "utf8"),
      cipher.final(),
    ]);
    return {
      sealed: 1,
      iv: iv.toString("base64"),
      tag: cipher.getAuthTag().toString("base64"),
      bytes: bytes.toString("base64"),
    };
  }
  function open(value: any, context: string) {
    if (!Object.hasOwn(value, "sealed")) return value;
    if (!key || value.sealed !== 1)
      throw Error("A protected workspace requires its original COMPLIRA_KEY.");
    const cipher = createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(value.iv, "base64"),
    );
    cipher.setAAD(Buffer.from(context));
    cipher.setAuthTag(Buffer.from(value.tag, "base64"));
    return JSON.parse(
      Buffer.concat([
        cipher.update(Buffer.from(value.bytes, "base64")),
        cipher.final(),
      ]).toString(),
    );
  }
  return { seal, open };
}
