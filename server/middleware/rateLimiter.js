import rateLimit from 'express-rate-limit';

// Owner submissions: 5 per hour per IP
export const submitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many submissions. Please try again later.',
  },
});

// Buyer draws: 1 per 5 minutes per IP
export const drawLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 1,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Please wait before drawing again.',
    retry_after_seconds: 300,
  },
});

// Silent rate limiter for deletion — 5 per hour per IP
// Does NOT send a 429; instead sets req.rateLimited = true
const deleteAttempts = new Map();

export function silentDeleteLimiter(req, res, next) {
  const ip = req.ip;
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const max = 5;

  if (!deleteAttempts.has(ip)) {
    deleteAttempts.set(ip, []);
  }

  const timestamps = deleteAttempts.get(ip).filter((t) => now - t < windowMs);
  deleteAttempts.set(ip, timestamps);

  if (timestamps.length >= max) {
    req.rateLimited = true;
  } else {
    timestamps.push(now);
    req.rateLimited = false;
  }

  next();
}
