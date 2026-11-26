/**
 * Helper to retry database queries on transient network / DNS resolution errors.
 * Useful for serverless cloud databases (e.g. Neon PostgreSQL) that may experience
 * momentary wakeups or DNS lookup latency (getaddrinfo ENOTFOUND).
 */
export async function withDbRetry<T>(
  fn: () => PromiseLike<T>,
  maxRetries = 2,
  baseDelayMs = 400
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastError = err;
      const isTransient =
        err?.code === "ENOTFOUND" ||
        err?.message?.includes("ENOTFOUND") ||
        err?.why?.includes("ENOTFOUND") ||
        err?.kind === "sql_connection" ||
        err?.cause?.code === "ENOTFOUND" ||
        err?.transient === true;

      if (isTransient && attempt < maxRetries) {
        await new Promise((resolve) =>
          setTimeout(resolve, baseDelayMs * Math.pow(1.5, attempt))
        );
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}
