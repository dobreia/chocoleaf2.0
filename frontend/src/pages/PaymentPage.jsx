import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api/courses';
import { redirectToStripe } from '../api/payments';
import { money } from '../components/admin/format';
import '../styles/ExperiencePages.css';
import '../styles/PaymentPage.css';

function PaymentSuccess({ order, error }) {
  return (
    <section className="experience-page payment-success" aria-labelledby="payment-success-title">
      <div className="payment-success__card">
        <header className="payment-success__header">
          <span className="payment-success__check" aria-hidden="true">✓</span>
          <h1 id="payment-success-title">Sikeres fizetés</h1>
          <p>Köszönjük! A fizetésed megérkezett. A további tudnivalókat e-mailben küldjük.</p>
        </header>

        <dl className="payment-success__amount">
          <dt>{order.voucherDiscount > 0 ? 'Kártyával fizetett összeg' : 'Fizetett összeg'}</dt>
          <dd>{money(order.amount)}</dd>
        </dl>
        {order.voucherDiscount > 0 && <p>Utalványból fedezve: {money(order.voucherDiscount)}</p>}

        {error && <p role="alert" className="voucher-error">{error}</p>}
        <div className="payment-success__invoice">
          {order.invoiceStatus === 'skipped' ? (
            <p>Helyi tesztfizetés: számla nem készül.</p>
          ) : order.invoiceStatus === 'manual' ? (
            <p>A számlát külön küldjük e-mailben.</p>
          ) : order.invoiceUrl ? (
            <a href={order.invoiceUrl} target="_blank" rel="noreferrer">Számla megnyitása</a>
          ) : order.invoiceStatus === 'sent' ? (
            <p>A számla elkészült. A megadott számlázási e-mail-címre küldjük.</p>
          ) : (
            <p>A számlád készül. Amint elkészült, e-mailben is elküldjük.</p>
          )}
        </div>

        <div className="payment-success__actions">
          <Link className="experience-cta" to="/courses">Vissza a képzésekhez</Link>
          <Link className="experience-cta payment-success__secondary" to="/giftcard">Ajándékutalvány</Link>
        </div>
      </div>
    </section>
  );
}

export default function PaymentPage() {
  const id = useLocation().hash.slice(1);
  const [order, setOrder] = useState(null), [error, setError] = useState(''), [busy,setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    const load = () => api('/payments/' + encodeURIComponent(id)).then(value => { if(live) {setOrder(value);setError('');} }).catch(e => {if(live)setError(e.message);});
    load();
    const timer = setInterval(load, 10000);
    return () => { live=false; clearInterval(timer); };
  }, [id]);
  async function pay() {
    setBusy(true); setError('');
    try {
      const result = await api(`/payments/${encodeURIComponent(id)}/checkout`, {method:'POST', body:{}});
      redirectToStripe(result.redirectUrl);
    } catch(e) {setError(e.message);setBusy(false);}
  }
  if (order?.status === 'paid') return <PaymentSuccess order={order} error={error} />;

  return <section className="experience-page"><div className="experience-shell">
    <h1>Bankkártyás fizetés</h1>
    {error && <p role="alert">{error}</p>}
    {!order && !error && <p>Fizetés állapotának betöltése…</p>}
    {order && <><p>Összeg: <strong>{money(order.amount)}</strong></p>
      {order.status === 'expired' ? <p>A fizetési határidő lejárt. Kérjük, indíts új rendelést.</p> : <>
          <p>A Stripe biztonságos oldalán fizethetsz. Foglalás esetén a helyedet ideiglenesen tartjuk; a foglalás csak sikeres fizetés után jön létre. Ha már fizettél, várd meg a visszaigazolást; ez az oldal automatikusan frissül.</p>
          <button className="experience-cta" onClick={pay} disabled={busy}>{busy?'Átirányítás…':'Fizetés a Stripe oldalán'}</button>
        </>}
    </>}
    <p><Link to="/courses">Vissza a képzésekhez</Link> · <Link to="/giftcard">Ajándékutalvány</Link></p>
  </div></section>;
}
