# Localhostos Stripe-teszt

Az indító külön `chocoleaf_stripe_local` PostgreSQL-adatbázist használ, létrehozza a szükséges táblákat és alapbeállításban jövőbeli tesztidőpontokat. Az első helyi admint az `ADMIN_EMAIL` és az `ADMIN_PASSWORD` alapján hozza létre. Ha a helyi adatbázisban már van admin, az ott tárolt belépési adatok érvényesek. A meglévő foglalások és ügyféladatok nem kerülnek át a tesztadatbázisba.

## Amit neked kell megadnod

1. A Stripe Dashboard tesztkörnyezetében keresd meg a titkos API-kulcsot (`sk_test_…`).
2. A `backend/.env.local-test` fájlban állítsd be a `PAYMENT_PROVIDER=stripe` értéket, és töltsd ki a `STRIPE_SECRET_KEY=` sort. A kulcsot helyben add meg. Átutalásos teszthez válaszd a `PAYMENT_PROVIDER=transfer` értéket.
3. A projekt gyökerében indítsd el a `HELYI-TESZT.cmd` fájlt dupla kattintással. Alternatíva: a backend mappában `npm run local`.
4. Nyisd meg: http://127.0.0.1:5174. Az admin: http://127.0.0.1:5174/admin.

Az indító automatikusan elindítja a helyileg telepített Stripe CLI-t, átadja a webhook aláíró titkát a backendnek, majd elindítja a backendet és a frontendet. Nem kell külön CLI-bejelentkezés vagy kézi webhookbeállítás: a CLI a megadott tesztkulcsot használja környezeti változóként. A kulcsok nem kerülnek a parancssori argumentumokba vagy a naplóba.

A terminált hagyd nyitva; leállítás: Ctrl+C. Kulcsmódosítás után indítsd újra. A teszt külön portokat használ: backend 3002, frontend 5174. A szokásos 3001/5173 fejlesztői oldal ezzel párhuzamosan futhat. Ha a 3002 vagy 5174 port foglalt, előbb állítsd le a korábbi tesztindítót.

## Mit tudsz kipróbálni?

- Ajándékutalvány és foglalás: válaszd ki, töltsd ki az adatokat, majd fizess a Stripe tesztoldalán.
- Tesztkártya: `4242 4242 4242 4242`, jövőbeli lejárat, háromjegyű CVC.
- Sikertelen kártya: `4000 0000 0000 0002`.
- Fizetés előtt nincs foglalás az adminlistában. Sikeres fizetés után pontosan egy fizetett foglalás jön létre. Megszakításkor nem keletkezik foglalás; a helytartás a fizetés lejáratakor szabadul fel.
- `LOCAL_MAIL_MODE=capture` esetén a levelek `.eml` fájlként a `backend/.local-mail` mappában találhatók. `LOCAL_MAIL_MODE=real` esetén valódi emailküldés történik a backend/.env SMTP-adataival; az admincím a MAIL_ADMIN. A PDF mindkét módban csatolmány. Részletes beállítás: `EMAIL.hu.md`.
- Alapbeállításban a helyi próba csak a Stripe-ot használja, a számlázást kihagyja.

## Stripe és Billingo együtt

1. A Billingóban válaszd ki a **fejlesztői TESZT profilt**. Abból kérj V3-as, olvasási és írási jogosultságú kulcsot, és jegyezd fel a számlatömb API ID-ját. Saját vagy az ügyfél fejlesztői tesztprofilja használható. [Billingo tesztprofil](https://support.billingo.hu/content/96338065)
2. A `backend/.env.local-test` fájlban maradjon a `PAYMENT_PROVIDER=stripe` és az `sk_test_` kulcs. Tedd mellé a `LOCAL_BILLINGO_TEST=1`, `BILLINGO_TEST_API_KEY` és `BILLINGO_TEST_BLOCK_ID` beállításokat. Az automatikusan számlázott rendeléstípusok áfakulcsát és bizonylattípusát is add meg a `.env.payments.example` alapján.
3. Indítsd újra a `HELYI-TESZT.cmd` fájlt. Az indító lekéri a beállított számlatömböt. A Billingo profilválasztóban ellenőrizd a **TESZT** megjelölést. Ehhez a próbához az éles Billingo-kulcs és tömbazonosító helyett a fejlesztői profil adatai szükségesek.
4. Adj le egy új kurzusfoglalást és egy új utalványrendelést, majd fizess Stripe-tesztkártyával. Ha a helyi naptár üres, hozz létre időpontot a helyi adminban, vagy engedélyezd az automatikus időpontokat a `LOCAL_SEED_COURSES=true` beállítással és újraindítással. A Billingóban ellenőrizd a TESZT bizonylat összegét, a vevő adatait és a teljesítési dátumot. Céges próbánál adj meg a rendelési címtől eltérő számlázási e-mail-címet. A számlalevél címzettjét a `backend/.local-mail` mappában ellenőrizheted. Billingo-próbánál az indító mindig helyben menti a leveleket.

A már kifizetett, számlázás nélküli helyi rendeléseket a próba bekapcsolása nem számlázza visszamenőleg. Ha visszatérsz a csak Stripe-os próbához, állítsd vissza a `LOCAL_BILLINGO_TEST=0` értéket.

## Technikai ellenőrzés kulcs nélkül

`npm run local:check`: ellenőrzi a tesztadatbázist, a migrációkat, a frontend–backend kapcsolatot, az admin belépést, a tesztidőpontot és a helyi SMTP-fájlkimenetet, majd leállítja a saját folyamatait. Nem hívja a Stripe-ot és nem szimulál sikeres fizetést.

Forrás: [Stripe CLI API-kulcs](https://docs.stripe.com/cli/api_keys), [webhooktovábbítás](https://docs.stripe.com/cli/listen), [tesztkártyák](https://docs.stripe.com/testing).
