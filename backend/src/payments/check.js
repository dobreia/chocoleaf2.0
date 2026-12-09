const path = require('node:path');
const providers = require('./providers');
const siteConfig = require('../lib/siteConfig');

async function checkPayments() {
  const { origin } = siteConfig({ ...process.env, NODE_ENV: 'production' });
  if (process.env.PAYMENT_LOCAL_TEST === '1' || process.env.LOCAL_BILLINGO_TEST === '1')
    throw new Error('Az éles ellenőrzéshez kapcsold ki a helyi tesztbeállításokat.');
  if (!/^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY || ''))
    throw new Error('Éles Stripe API-kulcs szükséges.');

  const booking = providers.configuration('booking');
  const gift = providers.configuration('giftcard');
  const stripe = providers.stripe();
  const account = await stripe.accounts.retrieve(null);
  if (!account.charges_enabled || !account.payouts_enabled)
    throw new Error('A Stripe-fiókban a fizetésfogadás és a kifizetés engedélyezése szükséges.');
  await stripe.checkout.sessions.list({ limit: 1 });
  console.log('Stripe: éles kulcs, fizetésfogadás, kifizetés és Checkout-lekérdezés rendben.');

  const blocks = new Set([booking.blockId, gift.blockId].filter(Boolean));
  for (const id of blocks) {
    await providers.checkBillingoBlock(id);
    console.log(`Billingo: a(z) ${id} számlatömb elérhető.`);
  }
  console.log('Kurzusszámlázás: ' + (booking.type || 'kézi') + ' | Utalványvásárlás: ' + (gift.type || 'kézi'));
  console.log(`A Stripe Workbenchben ezt az éles webhookot ellenőrizd: ${origin}/api/payments/webhook`);
}

if (require.main === module) {
  require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true });
  process.env.NODE_ENV = 'production';
  checkPayments().catch(error => {
    console.error(error.type?.startsWith('Stripe')
      ? 'Stripe-ellenőrzés sikertelen (' + (error.code || error.statusCode || error.type) + '). Ellenőrizd a kulcsot és a jogosultságait.'
      : error.message);
    process.exitCode = 1;
  });
}

module.exports = checkPayments;
