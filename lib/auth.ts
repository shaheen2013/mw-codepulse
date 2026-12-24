import { createHash, timingSafeEqual } from "node:crypto";

/** Compares secrets in constant time. */
export function sameSecret(given: string, expected: string) {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(given), hash(expected));
}
