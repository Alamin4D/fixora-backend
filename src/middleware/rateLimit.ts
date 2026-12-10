import { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  message?: string;
}

const getClientIp = (req: Request): string => {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  return req.ip || req.socket.remoteAddress || "unknown";
};

/**
 * Creates a lightweight per-IP fixed-window rate limiter middleware.
 */
export const createRateLimiter = (options: RateLimitOptions) => {
  const store = new Map<string, RateLimitEntry>();
  const message =
    options.message || "Too many requests. Please try again later.";

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = getClientIp(req);

    // Opportunistically prune expired entries to prevent unbounded growth.
    if (store.size > 1000) {
      for (const [entryKey, entry] of store.entries()) {
        if (entry.resetAt <= now) {
          store.delete(entryKey);
        }
      }
    }

    const existing = store.get(key);

    if (!existing || existing.resetAt <= now) {
      store.set(key, {
        count: 1,
        resetAt: now + options.windowMs,
      });
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000)
      );
      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.status(httpStatus.TOO_MANY_REQUESTS).json({
        success: false,
        statusCode: httpStatus.TOO_MANY_REQUESTS,
        message,
      });
      return;
    }

    existing.count += 1;
    next();
  };
};
