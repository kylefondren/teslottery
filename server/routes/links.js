import { Router } from 'express';
import crypto from 'crypto';
import db from '../db.js';
import { normalize } from '../utils/normalize.js';
import { validateTeslaLink } from '../utils/validate.js';
import {
  submitLimiter,
  drawLimiter,
  silentDeleteLimiter,
} from '../middleware/rateLimiter.js';

const router = Router();

// --- Unique-link-per-IP tracking for buyer draws ---
const drawHistory = new Map(); // ip -> { links: Set, timestamps: [] }
const DRAW_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_UNIQUE_DRAWS = 3;

function getDrawRecord(ip) {
  const now = Date.now();

  if (!drawHistory.has(ip)) {
    drawHistory.set(ip, { links: new Map(), oldest: now });
  }

  const record = drawHistory.get(ip);

  // Expire entries older than 24 hours
  for (const [slug, ts] of record.links) {
    if (now - ts > DRAW_WINDOW_MS) {
      record.links.delete(slug);
    }
  }

  return record;
}

// --- Approximate count cache ---
let countCache = { value: null, timestamp: 0 };
const COUNT_CACHE_MS = 60 * 60 * 1000; // 1 hour

function getApproximateCount() {
  const now = Date.now();

  if (countCache.value !== null && now - countCache.timestamp < COUNT_CACHE_MS) {
    return countCache.value;
  }

  const row = db.prepare('SELECT COUNT(*) as total FROM referral_links').get();
  const exact = row.total;

  // Round down to nearest 10
  const rounded = Math.floor(exact / 10) * 10;

  countCache = {
    value: { approximate_count: `${rounded}+`, count: rounded },
    timestamp: now,
  };

  return countCache.value;
}

// POST /api/links — Submit a referral link
router.post('/', submitLimiter, async (req, res) => {
  const { url } = req.body;

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'A referral URL is required.' });
  }

  // Normalize and extract slug
  const result = normalize(url);
  if (!result) {
    return res.status(400).json({
      error:
        'Invalid format. Please submit a Tesla referral link (e.g. https://ts.la/name12345).',
    });
  }

  // Check for duplicate
  const existing = db
    .prepare('SELECT id FROM referral_links WHERE slug = ?')
    .get(result.slug);

  if (existing) {
    return res
      .status(409)
      .json({ error: 'This referral link is already in the pool.' });
  }

  // Validate the link is live
  const isValid = await validateTeslaLink(result.slug);
  if (!isValid) {
    return res.status(422).json({
      error:
        'This link could not be verified as a valid Tesla referral. Please check the URL and try again.',
    });
  }

  // Generate removal token
  const removalToken = crypto.randomBytes(24).toString('hex');
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO referral_links (url, slug, verified_at, created_at, removal_token)
     VALUES (?, ?, ?, ?, ?)`
  ).run(result.url, result.slug, now, now, removalToken);

  // Invalidate count cache
  countCache = { value: null, timestamp: 0 };

  res.status(201).json({
    message: 'Your link has been added to the pool.',
    removal_token: removalToken,
  });
});

// GET /api/links/random — Draw a random link
router.get('/random', drawLimiter, (req, res) => {
  const ip = req.ip;
  const record = getDrawRecord(ip);

  // Check unique draw cap
  if (record.links.size >= MAX_UNIQUE_DRAWS) {
    return res.status(429).json({
      error:
        "You've received your referral links for today. Come back tomorrow.",
    });
  }

  // Try to select a random link, preferring one the user hasn't seen
  const seenSlugs = [...record.links.keys()];

  let row;
  if (seenSlugs.length > 0) {
    const placeholders = seenSlugs.map(() => '?').join(',');
    // Try unseen first
    row = db
      .prepare(
        `SELECT url, slug FROM referral_links
         WHERE slug NOT IN (${placeholders})
         ORDER BY RANDOM() LIMIT 1`
      )
      .get(...seenSlugs);
  }

  // Fall back to any random link (may re-serve a seen one)
  if (!row) {
    row = db
      .prepare('SELECT url, slug FROM referral_links ORDER BY RANDOM() LIMIT 1')
      .get();
  }

  if (!row) {
    return res
      .status(404)
      .json({ error: 'The pool is empty. Check back later.' });
  }

  // Track this draw (only counts against cap if it's a new unique link)
  if (!record.links.has(row.slug)) {
    record.links.set(row.slug, Date.now());
  }

  res.json({ url: row.url });
});

// DELETE /api/links — Remove a link with removal token
router.delete('/', silentDeleteLimiter, (req, res) => {
  const UNIFORM_RESPONSE = {
    message: 'If this link was in our pool, it has been removed.',
  };

  if (req.rateLimited) {
    return res.json(UNIFORM_RESPONSE);
  }

  const { url, removal_token } = req.body;

  if (!url || !removal_token) {
    return res.json(UNIFORM_RESPONSE);
  }

  const result = normalize(url);
  if (!result) {
    return res.json(UNIFORM_RESPONSE);
  }

  const deleted = db
    .prepare(
      'DELETE FROM referral_links WHERE slug = ? AND removal_token = ?'
    )
    .run(result.slug, removal_token);

  if (deleted.changes > 0) {
    // Invalidate count cache
    countCache = { value: null, timestamp: 0 };
  }

  res.json(UNIFORM_RESPONSE);
});

// GET /api/links/count — Approximate pool size
router.get('/count', (req, res) => {
  res.json(getApproximateCount());
});

export default router;
