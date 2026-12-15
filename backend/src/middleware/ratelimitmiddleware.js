const buckets = new Map();

/**
 * Lightweight in-memory rate limiter middleware.
 * Avoids external dependencies while protecting auth and OTP endpoints.
 */
const createRateLimiter = ({ windowMs = 15 * 60 * 1000, max = 30, message } = {}) => {
  return (req, res, next) => {
    const now = Date.now();
    const clientIp =
      req.ip ||
      req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
      req.socket?.remoteAddress ||
      "unknown";
    const key = `${req.baseUrl}:${clientIp}`;

    let entry = buckets.get(key);
    if (!entry || now > entry.resetAt) {
      entry = { count: 1, resetAt: now + windowMs };
      buckets.set(key, entry);
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      const retryAfterSeconds = Math.ceil((entry.resetAt - now) / 1000);
      res.set("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({
        success: false,
        message: message || "Too many requests. Please try again shortly.",
      });
    }

    return next();
  };
};

// Periodically prune expired entries to prevent unbounded memory growth.
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of buckets.entries()) {
    if (now > entry.resetAt) {
      buckets.delete(key);
    }
  }
}, 10 * 60 * 1000);
if (typeof cleanupTimer.unref === "function") {
  cleanupTimer.unref();
}

module.exports = {
  createRateLimiter,
};
