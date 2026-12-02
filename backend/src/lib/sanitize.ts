/**
 * @file backend/src/lib/sanitize.ts
 * NoSQL injection sanitizer.
 * Strips any key that starts with "$" or contains "." from plain objects,
 * recursively. Call this on all req.body / req.query values before they
 * touch Mongoose.
 */

type UnknownRecord = Record<string, unknown>;

/**
 * Returns true if the key is dangerous for MongoDB queries.
 */
function isDangerousKey(key: string): boolean {
  return key.startsWith("$") || key.includes(".");
}

/**
 * Recursively sanitize an object (or array) in-place and returns it.
 * Primitive values pass through unchanged.
 */
export function sanitize<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map(sanitize) as unknown as T;
  }

  if (input !== null && typeof input === "object") {
    const obj = input as UnknownRecord;
    for (const key of Object.keys(obj)) {
      if (isDangerousKey(key)) {
        delete obj[key];
      } else {
        obj[key] = sanitize(obj[key]);
      }
    }
  }

  return input;
}

/**
 * Express middleware version: sanitizes req.body, req.query, req.params.
 */
export function sanitizeMiddleware(
  req: { body: unknown; query: unknown; params: unknown },
  _res: unknown,
  next: () => void
): void {
  req.body = sanitize(req.body);
  req.query = sanitize(req.query);
  req.params = sanitize(req.params);
  next();
}
