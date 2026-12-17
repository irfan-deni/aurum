import "server-only";

import { createHash, randomBytes } from "node:crypto";

// 256 random bits, so a fast hash is enough: there is nothing to guess.
export function createToken() {
  return `aurum_${randomBytes(32).toString("base64url")}`;
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
