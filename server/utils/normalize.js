/**
 * Normalize a Tesla referral URL and extract the slug.
 *
 * Accepted formats:
 *   https://ts.la/name12345
 *   http://ts.la/name12345
 *   https://www.tesla.com/referral/name12345
 *   (with or without trailing slashes, mixed case, www prefix)
 *
 * Returns { url, slug } or null if the URL doesn't match.
 */
export function normalize(raw) {
  let cleaned = raw.trim();

  // Strip protocol
  cleaned = cleaned.replace(/^https?:\/\//, '');

  // Strip www.
  cleaned = cleaned.replace(/^www\./, '');

  // Lowercase
  cleaned = cleaned.toLowerCase();

  // Remove trailing slashes
  cleaned = cleaned.replace(/\/+$/, '');

  // Extract slug from ts.la/slug or tesla.com/referral/slug
  let slug = null;

  const tslaMatch = cleaned.match(/^ts\.la\/([a-z0-9._-]+)$/);
  const teslaMatch = cleaned.match(/^tesla\.com\/referral\/([a-z0-9._-]+)$/);

  if (tslaMatch) {
    slug = tslaMatch[1];
  } else if (teslaMatch) {
    slug = teslaMatch[1];
  }

  if (!slug) return null;

  // Store as canonical ts.la short URL
  const url = `https://ts.la/${slug}`;

  return { url, slug };
}
