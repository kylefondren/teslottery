/**
 * Validate that a ts.la referral link actually resolves to a live
 * Tesla referral page (not a 404 or homepage redirect).
 *
 * Follows the ts.la redirect and checks that the final URL is a
 * tesla.com/referral/... page returning 200.
 */
export async function validateTeslaLink(slug) {
  const url = `https://ts.la/${slug}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'TesLottery-LinkValidator/1.0',
      },
      signal: AbortSignal.timeout(10000),
    });

    const finalUrl = res.url.toLowerCase();

    // Must have redirected to a tesla.com/referral/ page
    if (!finalUrl.includes('tesla.com/referral/')) {
      return false;
    }

    return res.ok;
  } catch {
    return false;
  }
}
