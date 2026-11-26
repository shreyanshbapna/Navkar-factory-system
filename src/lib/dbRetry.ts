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
    } catch (err: unknown) {
      lastError = err;
      const errObj = err as {
        code?: string;
        message?: string;
        why?: string;
        kind?: string;
        cause?: { code?: string };
        transient?: boolean;
      } | null;
      const isTransient =
        errObj?.code === "ENOTFOUND" ||
        errObj?.message?.includes("ENOTFOUND") ||
        errObj?.why?.includes("ENOTFOUND") ||
        errObj?.kind === "sql_connection" ||
        errObj?.cause?.code === "ENOTFOUND" ||
        errObj?.transient === true;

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
