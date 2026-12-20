import { fail } from '../utils/response.js';

// Per-process request budget. Call after authentication for account-based limits.
export function createRateLimit({ limit, windowMs, keyFor, now = Date.now }) {
  const buckets = new Map();
  return (req, res, next) => {
    const time = now();
    for (const [key, bucket] of buckets) if (bucket.until <= time) buckets.delete(key);
    const key = keyFor(req);
    let bucket = buckets.get(key);
    if (!bucket) {
      // Bound memory without evicting active limits during address floods.
      if (buckets.size >= 10000) return fail(res, 429, 'Terlalu banyak permintaan. Coba lagi nanti.');
      bucket = { count: 0, until: time + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count++;
    if (bucket.count > limit) {
      res.set('Retry-After', String(Math.ceil((bucket.until - time) / 1000)));
      return fail(res, 429, 'Terlalu banyak permintaan. Coba lagi nanti.');
    }
    return next();
  };
}
