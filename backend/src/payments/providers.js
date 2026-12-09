const { fail, str, email } = require('../domain/rules');
const siteConfig = require('../lib/siteConfig');

function provider() {
  const method = process.env.PAYMENT_PROVIDER?.trim() || 'transfer';
  if (method !== 'transfer' && method !== 'stripe')
    fail('A fizetési mód beállítása hibás. A PAYMENT_PROVIDER értéke transfer vagy stripe lehet.', 503);
  return method;
}
function localStripeTest() {
  let local = false;
  try { local = siteConfig().origins.every(origin => ['localhost','127.0.0.1','[::1]'].includes(new URL(origin).hostname)); } catch { /* invalid URL */ }
  return process.env.PAYMENT_LOCAL_TEST === '1' && process.env.NODE_ENV === 'development' && local &&
    /^sk_test_/.test(process.env.STRIPE_SECRET_KEY || '') && /^whsec_/.test(process.env.STRIPE_WEBHOOK_SECRET || '');
}
function configuration(kind) {
  const local = process.env.PAYMENT_LOCAL_TEST === '1';
  const sandbox = local && process.env.LOCAL_BILLINGO_TEST === '1';
  if (local) {
    if (!localStripeTest())
      fail('A helyi tesztmódhoz localhost, development környezet és Stripe-tesztkulcs szükséges.',503);
    if (!sandbox) return { mode: 'local-test' };
  }
  const gift = kind === 'giftcard';
  const prefix = gift ? 'BILLINGO_GIFT_' : 'BILLINGO_BOOKING_';
  const vat = process.env[prefix + 'VAT']?.trim();
  const type = process.env[prefix + 'DOCUMENT_TYPE']?.trim();
  const fulfillment = gift ? 'payment' : process.env.BILLINGO_BOOKING_FULFILLMENT_DATE?.trim() || 'payment';
  const blockId = Number(sandbox ? process.env.BILLINGO_TEST_BLOCK_ID : process.env.BILLINGO_BLOCK_ID);
  const key = sandbox ? process.env.BILLINGO_TEST_API_KEY : process.env.BILLINGO_API_KEY;
  if (process.env.NODE_ENV === 'production' && !/^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY || ''))
    fail('Az éles bankkártyás fizetéshez éles Stripe-kulcs szükséges.', 503);
  if (!process.env.STRIPE_SECRET_KEY || !/^whsec_/.test(process.env.STRIPE_WEBHOOK_SECRET || ''))
    fail('Hiányzik a Stripe API-kulcs vagy a webhook aláíró titka.', 503);
  if (type === 'manual') return { mode: 'manual' };
  if (!key?.trim() || !Number.isSafeInteger(blockId) || blockId < 1)
    fail('Hiányzik a Billingo-kulcs vagy érvénytelen a számlatömb API ID-ja.', 503);
  if (sandbox && key === process.env.BILLINGO_API_KEY)
    fail('A Billingo-teszthez a fejlesztői tesztprofil saját kulcsa szükséges.', 503);
  if (!['0%','5%','18%','27%','AAM','TAM','ÁKK','ÁTHK'].includes(vat) || !['invoice', 'advance'].includes(type))
    fail('A ' + (gift ? 'BILLINGO_GIFT_' : 'BILLINGO_BOOKING_') + ' számlatípus vagy áfakulcs hiányzik vagy érvénytelen.', 503);
  if (!['payment','first_session','last_session'].includes(fulfillment) || (type === 'advance' && fulfillment !== 'payment'))
    fail('Érvénytelen BILLINGO_BOOKING_FULFILLMENT_DATE. Előlegszámlához a fizetés dátuma használható.', 503);
  return { vat, type, blockId, fulfillment, ...(sandbox ? { mode: 'billingo-test' } : {}) };
}
function billingData(data) {
  if (!data || !['private','company'].includes(data.buyerType)) fail('Hiányzó számlázási adatok.');
  const company = data.buyerType === 'company';
  const billing = {
    buyerType: data.buyerType,
    name: str(company ? data.companyName : data.privateName, 'Számlázási név', 200),
    country_code: 'HU',
    post_code: str(data.postCode, 'Irányítószám', 4),
    city: str(data.city, 'Település', 100),
    address: str(data.street, 'Utca, házszám', 200),
    taxcode: company ? str(data.taxNumber, 'Adószám', 13) : '',
  };
  if (!/^\d{4}$/.test(billing.post_code)) fail('Négyjegyű magyar irányítószám szükséges.');
  if (company && !/^\d{8}-\d-\d{2}$/.test(billing.taxcode)) fail('Az adószám formátuma: 12345678-1-12.');
  if (company) billing.billingEmail = email(str(data.billingEmail, 'Számlázási e-mail-cím', 254));
  return billing;
}
let client;
function stripe() {
  if (!client) client = new (require('stripe'))(process.env.STRIPE_SECRET_KEY, { timeout: 15000, maxNetworkRetries: 2 });
  return client;
}
async function billingo(path, body, { sandbox = false } = {}) {
  const key = sandbox ? process.env.BILLINGO_TEST_API_KEY : process.env.BILLINGO_API_KEY;
  if (!key?.trim()) throw new Error('Billingo API-kulcs hiányzik.');
  if (sandbox && key === process.env.BILLINGO_API_KEY) throw new Error('Billingo tesztkulcs helyett éles kulcs van beállítva.');
  const response = await fetch('https://api.billingo.hu/v3' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'X-API-KEY': key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 404 && body === undefined) return null;
  if (!response.ok) throw new Error('Billingo HTTP ' + response.status);
  return response.status === 204 ? {} : response.json();
}
async function checkBillingoBlock(blockId, { sandbox = false } = {}) {
  for (let page = 1; ; page++) {
    const blocks = await module.exports.billingo('/document-blocks?type=invoice&per_page=100&page=' + page, undefined, { sandbox });
    if (!Array.isArray(blocks?.data)) throw new Error('Billingo nem adott vissza számlatömb-listát.');
    const block = blocks.data.find(item => item.id === blockId && item.type === 'invoice');
    if (block) return block;
    if (!blocks.next_page_url) throw new Error('Billingo számlatömb nem található a megadott kulccsal és API ID-val.');
  }
}
module.exports = { provider, configuration, localStripeTest, billingData, stripe, billingo, checkBillingoBlock };
