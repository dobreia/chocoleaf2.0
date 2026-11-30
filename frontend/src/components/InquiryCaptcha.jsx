export default function InquiryCaptcha({ containerRef, status, retry }) {
  return (
    <>
      <div ref={containerRef} />
      {status === 'loading' && <p className="visually-hidden" role="status">Robotellenőrzés folyamatban…</p>}
      {status === 'error' && (
        <div>
          <p role="alert">A robotellenőrzés nem sikerült. Az üzenetedet közvetlenül az <a href="mailto:info@chocoleaf.hu">info@chocoleaf.hu</a> címre is elküldheted.</p>
          <button type="button" onClick={retry}>Robotellenőrzés újrapróbálása</button>
        </div>
      )}
    </>
  );
}
