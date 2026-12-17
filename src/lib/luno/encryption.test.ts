import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { decryptKey, encryptKey } from "./encryption.ts";

const secret = randomBytes(32).toString("base64");
const key = { id: "abc", secret: "s3cret" };

test("a key survives encryption, and looks different every time", () => {
  const value = encryptKey(key, "user-1", secret);
  assert.deepEqual(decryptKey(value, "user-1", secret), key);
  assert.notEqual(value, encryptKey(key, "user-1", secret));
  assert.equal(value.includes("s3cret"), false);
});

test("the wrong user, secret or a changed value is refused", () => {
  const value = encryptKey(key, "user-1", secret);
  const last = value.at(-2) === "A" ? "B" : "A";
  const changed = value.slice(0, -2) + last + value.at(-1);
  const other = randomBytes(32).toString("base64");
  assert.throws(() => decryptKey(value, "user-2", secret));
  assert.throws(() => decryptKey(value, "user-1", other));
  assert.throws(() => decryptKey(changed, "user-1", secret));
  assert.throws(() => decryptKey("v1.a", "user-1", secret));
});

test("a missing or short encryption secret is refused", () => {
  assert.throws(() => encryptKey(key, "user-1", undefined));
  assert.throws(() => encryptKey(key, "user-1", "c2hvcnQ="));
});
