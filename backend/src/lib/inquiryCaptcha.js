const siteConfig = require('./siteConfig');
const { fail } = require('../domain/rules');

function config() {
  const siteKey = process.env.TURNSTILE_SITE_KEY?.trim();
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (Boolean(siteKey) !== Boolean(secret)) {
    fail('A robotellenőrzés átmenetileg nem elérhető.', 503);
  }
  return { siteKey: siteKey || null, secret };
}

async function verify(token) {
  const { siteKey, secret } = config();
  if (!siteKey) return;

  const invalid = 'A robotellenőrzés hiányzik, lejárt vagy sikertelen. Próbáld újra.';
  const unavailable = 'A robotellenőrzés átmenetileg nem elérhető. Próbáld újra később.';
  if (typeof token !== 'string' || !token.trim() || token.length > 2048) fail(invalid, 400);

  let result;
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw Error('Turnstile verification failed');
    result = await response.json();
  } catch {
    fail(unavailable, 503);
  }
  if (result?.['error-codes']?.includes('internal-error')) fail(unavailable, 503);
  const allowedHosts = siteConfig().origins.map(origin => new URL(origin).hostname);
  if (result?.success !== true || result.action !== 'inquiry' || !allowedHosts.includes(result.hostname)) {
    fail(invalid, 400);
  }
}

module.exports = { config, verify };
