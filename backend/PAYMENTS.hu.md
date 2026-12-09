# Stripe és Billingo

Helyi próba a [LOCAL-TEST.hu.md](LOCAL-TEST.hu.md) alapján. A `HELYI-TESZT.cmd` külön tesztadatbázist használ. A Billingo-próba külön kapcsolható be a fejlesztői tesztprofil kulcsával.

A `PAYMENT_PROVIDER` értéke az új nyilvános foglalások és ajándékutalvány-rendelések fizetési módját választja ki. Alapértelmezésben `transfer`, kártyás fizetéshez `stripe`. A helyi indító a `backend/.env.local-test` értékét veszi alapul, élesben a szerver `.env` fájlja számít. Bekapcsolt Stripe mellett hiányos konfigurációnál a fizetés nem indítható. A meglévő Stripe-fizetések befejezéséhez átutalásra visszaváltáskor is maradjon a szerveren az API-kulcs és a webhooktitok.

Az adminfelületen kézzel létrehozott foglalások továbbra is manuális, átutalásos foglalások. A manuális és korábbi átutalásos foglalásokhoz ez a bekötés nem készít automatikus számlát.

## Átállás az ügyfél fiókjaival

1. Az ügyfél aktiválja a vállalkozása Stripe-fiókját, és ellenőrzi a fizetésfogadást és a kifizetéseket. Élesben a szerver `sk_live_` vagy megfelelő jogosultságú `rk_live_` kulcsot vár. Korlátozott kulcsnál a Checkout Sessions olvasása és írása, valamint az előellenőrzéshez a fiók olvasása szükséges. A fizetés egyeztetésekor a fizetési szándék és a terhelés adatait is lekérjük. [Stripe fiókbeállítás](https://docs.stripe.com/get-started/account/set-up) · [API-kulcsok](https://docs.stripe.com/keys)
2. A Stripe éles Workbench felületén hozd létre a **Your account → Snapshot** webhookot a `https://www.chocoleaf.hu/api/payments/webhook` címen. Válaszd a `checkout.session.completed`, `checkout.session.async_payment_succeeded` és `checkout.session.expired` eseményeket. A végpont `whsec_` titka a `STRIPE_WEBHOOK_SECRET`. [Stripe webhookok](https://docs.stripe.com/webhooks)
3. Az ügyfél éles Billingo-profiljában ellenőrizzétek a NAV-kapcsolatot, az elektronikus számlázást támogató csomagot és az API-kiegészítőt. Készítsetek V3-as, olvasási és írási jogosultságú kulcsot. A bizonylattömb API ID mezője a `BILLINGO_BLOCK_ID`. [NAV összekötés](https://support.billingo.hu/content/217808897) · [Billingo csomagok](https://support.billingo.hu/content/104923205) · [API-kulcs](https://support.billingo.hu/content/951124273)
4. A könyvelő válassza ki külön a kurzus és az utalvány áfakulcsát és bizonylattípusát. A `DOCUMENT_TYPE` értéke `invoice`, `advance` vagy `manual` lehet. A `manual` fizetett rendelést hagy az adminnak számlázásra. A `BILLINGO_BOOKING_FULFILLMENT_DATE` értéke `payment`, `first_session` vagy `last_session`. Az első alkalom kezdete és az utolsó alkalom vége budapesti naptári napra váltva használható. Előlegszámlánál és az utalványvásárlásnál a fizetés napja a teljesítés dátuma. Az esedékesség a fizetés napja. Előlegszámlából a végszámlát külön kezelitek a Billingóban. [Billingo végszámla útmutató](https://support.billingo.hu/content/2091319345)
5. Próbáljátok ki a fizetést és a számlázást az elkülönített tesztprofilokkal a [helyi útmutató](LOCAL-TEST.hu.md) szerint. Élesre a [prod branch telepítésével](../deploy/GITHUB-ACTIONS.hu.md) kerüljön a kód, kezdetben `PAYMENT_PROVIDER=transfer` mellett.
6. A [fizetési környezeti mintából](.env.payments.example) töltsd ki a szükséges értékeket a szerver `/var/www/chocoleaf2/backend/.env` fájljában. A `FRONTEND_URL` első értéke `https://www.chocoleaf.hu`. A titkok a szerveren maradnak.
7. Az éles backend mappájában futtasd a `npm run payments:check` parancsot. A RackForesten használd a lenti parancsokat. Az ellenőrzés lekéri a Stripe-fiókot, a Checkout-elérést és a Billingo-számlatömböt. A webhook kiválasztott eseményeit és a kézbesítést a Workbenchben, a számlakiállítást a fejlesztői tesztprofilban lehet végigellenőrizni.
8. Az admin **Oldaltartalmak** menüjében egyeztessétek és frissítsétek az ÁSZF és az adatkezelési tájékoztató fizetési részeit. A régi, kizárólag átutalásos szöveget cseréljétek az alábbi tények alapján. Ezután állítsd `PAYMENT_PROVIDER=stripe`-ra a kiszolgálón, és indítsd újra a `chocoleaf.service` szolgáltatást.

```sh
cd /var/www/chocoleaf-current/backend
PATH=/opt/chocoleaf-node24/bin:$PATH npm run payments:check
systemctl restart chocoleaf.service
curl -fsS https://www.chocoleaf.hu/api/payments/config
```

Az újraindítás az átkapcsolás lépése. Az utolsó parancs ekkor `{"provider":"stripe"}` választ ad. Hiba esetén állítsd vissza a `PAYMENT_PROVIDER=transfer` értéket, indítsd újra a szolgáltatást, és hagyd meg a fizetési és számlázási kulcsokat a már megkezdett tranzakciók feldolgozásához.

### A fizetési tájékoztatóhoz

- **Rendelési feltételek.** Bankkártyás fizetéskor a vásárló a Stripe fizetési oldalára kerül. Sikeres fizetésről e-mailt kap. A fizetett kurzusfoglalás visszaigazolását a ChocoLeaf külön küldi. Az ajándékutalvány PDF-je a sikeres fizetés után érkezik. Ajándékutalványos foglalásnál a kártyás fizetés a fennmaradó összeget fedezi.
- **Adatkezelés.** A Stripe a fizetéshez megkapja a rendelés azonosítóját, összegét, megnevezését és a rendelési e-mail-címet. A kártyaadatokat a vásárló a Stripe oldalán adja meg. Automatikus számlázásnál a Billingo a számlázási nevet, címet, cégnél az adószámot, a számlázás e-mail-címét és a bizonylat adatait kapja meg. A tájékoztató jogalapját, megőrzési idejét és az adatkezelési szerepeket a vállalkozás a szolgáltatói feltételek alapján véglegesítse. [Stripe adatkezelés](https://stripe.com/privacy) · [Billingo adatkezelés](https://www.billingo.hu/adatkezelesi-tajekoztato)

## Működés és helyreállítás

- A szerver rögzíti az összeget és a számlázási adatokat, majd egy folytatható fizetési oldalra irányít. A Checkout HUF összege a forintérték százszorosa.
- Foglalás előtt kizárólag a `payment_orders` táblába kerül fizetési előkészítés és ideiglenes helytartás. Nem jön létre `bookings` rekord, kezelési link vagy foglalási email. A helytartás csökkenti a szabad kapacitást, de nem jelenik meg foglalásként vagy résztvevőként az adminlistában és a naptárszinkronban.
- Igazolt sikeres fizetéskor egyetlen adatbázis-tranzakció hozza létre a fizetett foglalást, kapcsolja össze a fizetéssel, és ütemezi a kezelési linket tartalmazó visszaigazolást. Az ismételt Stripe-esemény nem hoz létre második foglalást. Sikertelen/megszakított fizetésből nem lesz foglalás; a helytartás a Checkout igazolt lejáratakor szabadul fel.
- A visszairányítás önmagában nem jelent sikeres fizetést. Csak ellenőrzött Stripe-esemény vagy szerveroldali Stripe-lekérdezés állítja fizetettre a rendelést. A foglalás adminisztrátori visszaigazolási folyamata megmarad.
- A Checkout létrehozása stabil idempotenciakulcsot használ. Az ismételt webhook nem küld új fizetési értesítést, és nem indít második számlát.
- A 15 másodpercenként ébredő háttérfolyamat ellenőrzi a függő fizetéseket, elkészíti a számlákat és kiküldi az utalványokat. Több backendpéldánynál PostgreSQL advisory lock védi a számlázási munkát. A tényleges újrapróbálkozás hibánál 5 perc.
- A fizetésre kb. 30 perc áll rendelkezésre. Az elhagyott Checkout Stripe által igazolt lejárata felszabadítja a foglalást. Ha a Checkout létrehozásának válasza elveszett, a rendszer a Stripe-munkamenetek között is ellenőriz, mielőtt felszabadítaná a helyet. Stripe-elérési hiba esetén tovább tartja a helyet az egyeztetésig.
- Ajándékutalvány teljes fedezeténél kártyás fizetés nélkül jön létre a foglalás. Részleges fedezetnél a Stripe csak a különbözetet kéri, legalább 175 Ft-ot. A `026-stripe-voucher-holds.sql` migráció lehetővé teszi, hogy fizetés közben a férőhely és az utalvány együtt legyen lefoglalva. Igazolt fizetéskor az utalvány a foglaláshoz kerül, igazolt lejáratkor ismét felhasználható. A lejárat nem használja el az utalvány egyszeri módosítási lehetőségét.
- Az utalvány és bankkártya kombinációjával rendezett rendeléshez az adminfelület kézi számlázást jelez. A foglalásban a teljes ár, a fizetési rendelésben a kártyás különbözet szerepel.
- A Billingo `vendor_id` az új rendelésekhez a fizetési UUID kötőjelek nélkül. A korábbi rendelések a már használt `chocoleaf-<payment UUID>` azonosítót viszik tovább. A rendszer erre keres rá az újrapróbálkozás előtt, hogy ugyanazzal a számlával folytassa. A számlalink a céges számlázási e-mail-címre, magánszemélynél a rendelési címre kerül.
- Az admin **Fizetések és számlák** oldalán látható az állapot és a hiba, elérhető a számla, és ütemezhető újrapróbálkozás. A fizetési és kezelési linkek bizalmasak.
- A jelenlegi SMTP-küldés legalább egyszeri kézbesítést valósít meg: ha a folyamat az SMTP-elfogadás után, a helyi visszaigazolás mentése előtt áll le, az email ismételten megérkezhet. A PDF-utalványok sorszáma ilyenkor is azonos.
- A Stripe-visszatérítést és a Billingo sztornó/helyesbítő számlát jelenleg a szolgáltatói felületeken kell kezelni. A foglalás lemondása nem indít automatikus visszatérítést. A helyi fizetési tábla a sikeres eredeti fizetést követi; a visszatérítések szinkronizálása nem része ennek a bekötésnek.
- Magyarországi számlázási cím támogatott. Céges vásárlásnál magyar adószám szükséges.

## Ellenőrzés

`npm test` a backendben, majd a frontendben `npm run build`, `npm run lint` és `npm test`. Az automatizált tesztek helyettesített Stripe/Billingo válaszokkal futnak. A szolgáltatói próbán nézzétek meg a kurzust, az utalványt és a céges számlalevél címzettjét. Az első éles rendelésnél ellenőrizzétek a Stripe kézbesítését, a foglalást vagy utalvány-PDF-et, a Billingo számlát, a NAV-státuszt és a számlalevelet.

Források: [Stripe Checkout teljesítés](https://docs.stripe.com/checkout/fulfillment), [Stripe HUF-kezelés](https://docs.stripe.com/currencies), [Billingo hivatalos OpenAPI](https://api.swaggerhub.com/apis/Billingo/Billingo/3.0.14). A letöltött hivatalos séma: `billingo-openapi.json`.
