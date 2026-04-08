# TesLottery: Project Requirements

## Overview

TesLottery is a community-powered Tesla referral link lottery. Current Tesla owners submit their referral links to a shared pool. Prospective Tesla buyers visit the site and draw a single random referral link from the pool. Every link in the pool has equal odds of being selected.

The project is a learning exercise in full-stack app development. The aesthetic should closely mirror Tesla's brand: black backgrounds, white text, extreme minimalism, generous whitespace, thin sans-serif typography (the prototype uses "Outfit"), and very little UI chrome.

---

## Tech Stack

- **Frontend:** React
- **Backend:** Express (Node.js)
- **Database:** SQLite (single file, no external DB setup)
- **No authentication layer.** No user accounts, no passwords, no OAuth.

---

## Data Model

Single table: `referral_links`

| Column       | Type    | Notes                                      |
|--------------|---------|--------------------------------------------|
| id           | INTEGER | Primary key, auto-increment                |
| url          | TEXT    | Unique constraint (normalized form)        |
| slug         | TEXT    | Extracted referral slug, used for dedup     |
| verified_at  | TEXT    | ISO timestamp of last successful validation |
| created_at   | TEXT    | ISO timestamp of submission                |
| removal_token| TEXT    | Secret token issued at submission time      |

---

## URL Normalization

Tesla referral links come in multiple formats that all resolve to the same referral credit:

- `https://ts.la/name12345`
- `http://ts.la/name12345`
- `https://www.tesla.com/referral/name12345`
- Variations with trailing slashes, mixed casing, www prefix

Before storing or comparing, all submitted URLs must be normalized:

1. Strip protocol (`http://` or `https://`)
2. Strip `www.`
3. Lowercase everything
4. Remove trailing slashes
5. Extract the referral slug (the name+digits portion)

Deduplication should compare on the extracted slug, not the raw URL string.

---

## API Endpoints

### POST /api/links

**Purpose:** Owner submits a referral link to the pool.

**Behavior:**
1. Validate that the URL matches Tesla referral format (`ts.la/` or `tesla.com/referral/`).
2. Normalize the URL and extract the slug.
3. **Validate the link is real:** Follow the `ts.la` redirect (HEAD or GET request). Confirm the final destination resolves to a legitimate Tesla referral page (URL pattern like `tesla.com/referral/...` with a 200 status). Reject if the link 404s, redirects to the homepage, or errors out.
4. Check for duplicate slug. Reject with a friendly error if it already exists.
5. Insert into DB. Record `verified_at` timestamp.
6. Generate a random removal token, store it, and return it to the owner **once**. This token is required to remove the link later.

**Rate limit:** IP-based, visible to the submitter. Reasonable limit (e.g., 5 submissions per hour). Returns a standard 429 with a retry-after indicator.

**Response (success):**
```json
{
  "message": "Your link has been added to the pool.",
  "removal_token": "a1b2c3d4..."
}
```

**Response (duplicate):**
```json
{
  "error": "This referral link is already in the pool."
}
```

**Response (invalid/dead link):**
```json
{
  "error": "This link could not be verified as a valid Tesla referral. Please check the URL and try again."
}
```

---

### GET /api/links/random

**Purpose:** Buyer draws a random referral link from the pool.

**Behavior:**
1. Select a random link using `ORDER BY RANDOM() LIMIT 1`.
2. Return the link URL.

**Rate limit:** IP-based, **visible** to the buyer. One draw per 5 minutes. Returns a 429 with a human-readable countdown.

**Additional protection:** Track how many **unique** links a given IP has been served. Cap at 3 unique links per 24-hour rolling window. This prevents full pool enumeration even with patient polling. If the buyer draws the same link they already received, that does not count against the cap.

**Response:**
```json
{
  "url": "https://ts.la/name12345"
}
```

---

### DELETE /api/links

**Purpose:** Owner removes their link from the pool using their removal token.

**Behavior:**
1. Accept the referral URL and the removal token.
2. **Silent rate limit** by IP (e.g., 5 attempts per hour). If rate-limited, still return the generic response below. Do not return a 429 or reveal the cooldown.
3. If the link exists AND the token matches AND the request is within the rate limit, delete the row.
4. In all cases (success, wrong token, link not found, rate-limited), return the same generic response.

**Response (always the same):**
```json
{
  "message": "If this link was in our pool, it has been removed."
}
```

**Rationale:** Uniform responses prevent attackers from determining whether a specific link exists in the pool, whether a removal was successful, or whether they are being rate-limited.

---

### GET /api/links/count

**Purpose:** Display pool size on the frontend to build trust.

**Behavior:** Return an **approximate** count, not the exact number. Round down to the nearest 10 (e.g., 47 returns "40+", 203 returns "200+"). Update on a delay or cache for up to 1 hour.

**Rationale:** An exact real-time count is a side channel. An attacker could submit a link, check if count incremented (confirming the insert), or hit the removal endpoint and watch the count drop (confirming a link existed and was deleted). Rounding and caching eliminate this signal.

**Response:**
```json
{
  "approximate_count": "40+",
  "count": 40
}
```

---

## Security and Abuse Prevention

### Threat: Pool Enumeration via Buyer Endpoint
An attacker drawing one link every 5 minutes could catalog the entire pool over time, especially with multiple IPs.

**Mitigation:** Cap unique links served per IP to 3 per 24 hours. This makes full enumeration impractical without a massive IP pool.

### Threat: Duplicate Submission via URL Variation
Same referral submitted as `ts.la/name`, `tesla.com/referral/name`, etc.

**Mitigation:** Normalize all URLs and deduplicate on the extracted slug (see URL Normalization above).

### Threat: Malicious Link Removal
Referral URLs follow a predictable pattern (common first name + digits). An attacker could script removal attempts using name dictionaries.

**Mitigation:** Removal requires a secret token issued at submission time. Silent rate limiting on the removal endpoint. Uniform responses regardless of outcome.

### Threat: Pool Count as Side Channel
Exact real-time count reveals whether submissions or removals succeeded.

**Mitigation:** Return approximate/rounded counts with a cache delay.

### Threat: Fake/Dead Link Submission
Anyone could submit valid-format but non-functional referral URLs, degrading the buyer experience.

**Mitigation:** At submission time, follow the `ts.la` redirect and verify the final destination is a live Tesla referral page. Store a `verified_at` timestamp. Optionally re-verify on a background cycle later.

### Threat: Distributed Rate Limit Evasion
All rate limits are IP-based. Residential proxy networks could bypass them.

**Awareness:** For a side project, IP-based limits are appropriate. If the app ever scaled to a point where this mattered, the next step would be device fingerprinting or CAPTCHA on submission and removal.

### Future Consideration: Dead Link Flagging
Links that were valid at submission could go stale over time (owner hits referral cap, closes account). A lightweight community mechanism could help: let buyers flag a dead link, auto-remove links that accumulate a threshold of flags. This introduces a counter-risk of malicious flagging, so it should include its own rate limits and require multiple independent flags before removal.

---

## Frontend

### Structure

Two user paths, switchable via navigation:

1. **Home/Landing:** Tagline, approximate pool count, two CTAs ("I'm an Owner" / "I'm a Buyer").
2. **Owner View:** Single input field for the referral URL, submit button. On success, display the removal token prominently with a note to save it. On error, display the relevant message.
3. **Buyer View:** Single "Draw a Link" button. On draw, a brief selection animation, then the referral link displayed with a copy button. Show the 5-minute cooldown timer. If rate-limited by the daily unique cap, show a message like "You've received your referral links for today. Come back tomorrow."

### Style Direction

Tesla-inspired minimalism:
- Black background, white text
- Thin, light font weights (200-300 for headings, 300-400 for body)
- Generous whitespace
- Minimal borders, subtle rgba white borders where needed
- No unnecessary color; reserve accent color for interactive elements or status messages
- Clean sans-serif typeface (prototype uses Outfit from Google Fonts)
- Subtle animations: fade-ins, slide-ups, nothing flashy
- Disclaimer in the footer: "This is a community project and is not affiliated with or endorsed by Tesla, Inc."

### Prototype Reference

An interactive React prototype exists (tesla-referral-lottery.jsx) demonstrating the visual direction, layout, and interaction patterns. It uses in-memory state to simulate backend behavior and can be referenced for styling decisions.

---

## Removal Token UX

When an owner successfully submits a link, the response includes a one-time removal token. The frontend should:

1. Display the token prominently in a styled container.
2. Include clear copy-to-clipboard functionality.
3. Display a warning: "Save this token. It is the only way to remove your link from the pool. It will not be shown again."
4. Do not store the token in the frontend or offer to "resend" it.

---

## Project Structure (Suggested)

```
teslottery/
  client/              # React frontend
    src/
      App.jsx
      components/
        Home.jsx
        OwnerForm.jsx
        BuyerDraw.jsx
        Nav.jsx
        Footer.jsx
      styles/
  server/              # Express backend
    index.js           # App entry, middleware, routes
    db.js              # SQLite setup, migrations
    routes/
      links.js         # All /api/links routes
    middleware/
      rateLimiter.js   # Rate limiting configurations
    utils/
      normalize.js     # URL normalization and slug extraction
      validate.js      # Tesla link redirect validation
  package.json
  README.md
```

---

## Non-Goals (Explicitly Out of Scope)

- User accounts or authentication
- Email collection or verification
- Admin dashboard
- Analytics or tracking
- Referral credit tracking or payout tracking
- Mobile app (responsive web is fine)
- Tesla API integration
