import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// AES-256-GCM. The owner's id is bound to the result, so a value copied to
// another user's row cannot be decrypted, and any change is detected.

export type LunoKey = { id: string; secret: string };

const ALGORITHM = "aes-256-gcm";
const VERSION = "v1";

function masterKey(encoded: string | undefined) {
  const key = Buffer.from(encoded ?? "", "base64");
  if (key.length !== 32) {
    throw new Error("LUNO_KEY_SECRET must be 32 bytes in base64.");
  }
  return key;
}

export function encryptKey(
  key: LunoKey,
  userId: string,
  secret: string | undefined,
) {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, masterKey(secret), iv);
  cipher.setAAD(Buffer.from(userId));
  const data = Buffer.concat([
    cipher.update(JSON.stringify(key), "utf8"),
    cipher.final(),
  ]);
  return [VERSION, iv, cipher.getAuthTag(), data]
    .map((part) =>
      typeof part === "string" ? part : part.toString("base64url"),
    )
    .join(".");
}

export function decryptKey(
  value: string,
  userId: string,
  secret: string | undefined,
): LunoKey {
  const [version, iv, tag, data] = value.split(".");
  if (version !== VERSION || !iv || !tag || !data) {
    throw new Error("Unknown key format.");
  }
  const decipher = createDecipheriv(
    ALGORITHM,
    masterKey(secret),
    Buffer.from(iv, "base64url"),
    { authTagLength: 16 },
  );
  decipher.setAAD(Buffer.from(userId));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return JSON.parse(
    Buffer.concat([
      decipher.update(Buffer.from(data, "base64url")),
      decipher.final(),
    ]).toString("utf8"),
  );
}
