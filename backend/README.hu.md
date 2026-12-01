# ChocoLeaf – működés és indítás

## Admin által kiállított ajándékutalvány

Admin → Utalványok → **+ Utalvány kiállítása**: a kézbesítési e-mail-cím, az utalványonkénti név és érték megadásával fizetés nélkül lehet utalványt kiállítani. Egy kiállításban 1–20 darab, darabonként 1 000–1 000 000 Ft értékű utalvány készülhet; az aktuális kurzusárak gyors kitöltésként választhatók. Az azonosító, PDF, 3 hónapos érvényesség, kiküldési sor és beváltási szabályok a vásárolt utalványokéval közösek. Az űrlap frissítéskor megmarad, bezáráskor, sikeres beküldéskor vagy lapváltáskor törlődik.

Az új `POST /api/giftcard/admin/issue` végpont adminmunkamenetet és UUID `Idempotency-Key` fejlécet kér. Az ismételt, azonos beküldés nem készít új utalványt vagy levelet. A nyilvántartás külön jelöli az adminos kiállítást és a kiállító admin azonosítóját/e-mail-címét. Nem készül fizetési rekord, számla vagy `paidAt` jelölés; utólagos fizetési jóváhagyás és átutalási oldal ehhez a kiállításhoz nem használható. A vásárlói kiállítás és fizetési folyamat megmaradt.

Az egyes kiállított utalványoknál külön állítható a **Kiállított / Fizetett / Beváltott** státusz. A Beváltott a személyes beváltást rögzíti, és kizárja a későbbi online felhasználást; téves jelölése megerősítés után javítható. A Fizetett itt adminisztratív nyilvántartás: nem indít pénzmozgást, számlázást, PDF-generálást vagy új levelet. A vásárlás tényleges fizetési adatai ettől függetlenek maradnak. Az online foglaláshoz kötött vagy azon keresztül beváltott utalványt a foglalási folyamat kezeli, ezért közvetlenül nem módosítható.

Az **Utalvány törlése** érvényteleníti az utalványt, és megőrzi a sorszámát, a nevet és a törlés tényét. Törölt utalványnál a státuszválasztóval közvetlenül megadható az új állapot az eredeti lejárati dátum megőrzésével. A módosítások időpontja, korábbi és új állapota, valamint a műveletet végző admin a kártya **Módosítási előzmények** részében látszik. A `025-voucher-admin-management.sql` migráció hozza létre a szükséges mezőt és naplót. Az adminvédett `PATCH /api/giftcard/admin/vouchers/:code` végpont a megjelenített `expectedStatus` értékét is kéri az elavult vagy párhuzamos módosítások kizárására.

Az automatizált próba izolált adatbázissal és helyi SMTP-fogadóval dolgozik (`backend/test/admin-gifts.test.cjs`). Böngészős ellenőrzés a frontend könyvtárból: `npm run test:e2e:admin-gifts`.

Automatikus prod-élesítés: [GitHub Actions beállítása és használata](../deploy/GITHUB-ACTIONS.hu.md). A szerveroldal előkészítve; a három repository secret és a workflow `prod` branchre pusholása szükséges az induláshoz.

Az új rendszer ismét éles a **https://www.chocoleaf.hu** címen. A 2026. november 12-i újraélesítés előtt friss mentés készült; a szolgáltatás fut, automatikus indulása engedélyezett, a HTTPS- és API-ellenőrzések sikeresek. A tényleges szerverbeállításokat és frissítési tudnivalókat a [RackForest üzemeltetési jegyzet](../deploy/RACKFOREST.hu.md) tartalmazza. A domain- és Google OAuth-beállítások általános leírása: [Élesítési előkészítés](../deploy/ELESITES.hu.md). A `.env.production.example` általános minta; a tényleges PostgreSQL-port a szerveren **5433**, a feltöltések könyvtára `/var/www/chocoleaf2/backend/uploads`.

## Google Névjegyek és körlevélcímkék

Admin → Körlevél / Google: automatikus névjegyszinkron, összesített és kurzusonkénti
címkék, több konkrét kurzus nevéből összeállított körlevélcsoport, címzett-előnézet és hibakezelés.
Az egyszeri Google Cloud- és szerverbeállítás részletesen: [GOOGLE-CONTACTS.hu.md](GOOGLE-CONTACTS.hu.md).
A környezetváltozók mintája: `.env.contacts.example`. A `017-google-contacts.sql` és
`018-contacts-course-audience.sql` migráció induláskor lefut. Régi kategóriaválasztás
után a kurzusokat újra ki kell jelölni; a Google-kapcsolat megmarad.
A tényleges levelet a kapcsolt fiók Gmail-felületén írod meg.

Az `utalás` branch aktuális fizetési módja banki átutalás. A hozzá tartozó beállításokat és adminlépéseket az „Átutalásos kiadás” fejezet tartalmazza.

## Ügyfél naptármeghívók (F09)

A foglalás **Visszaigazolt** állapotba állításakor az ügyfél a meglévő összefoglaló levél mellett minden alkalomhoz külön naptármeghívót kap a foglaláskor megadott címére. A sikeres Stripe-fizetés önmagában nem indít meghívót: az admin visszaigazolása szükséges. Többalkalmas kurzusnál az események címe például „Csokoládé workshop – 1/2. alkalom”. Mindegyik a saját kezdését és befejezését tartalmazza. A helyszín az oldalon szereplő **ChocoLeaf – 1039 Budapest, Huba utca 3.** Nincs beépített naptári emlékeztető; az alkalmanként 72 órával korábbi e-mail az F20 külön feladata.

A meghívók szabványos iCalendar `REQUEST` üzenetek. Gmail / Google Naptár esetén a címzett meghívóbeállításaitól függ az automatikus megjelenés; ismeretlen feladónál szükség lehet a meghívó elfogadására. Outlook és Apple Mail szintén kezelheti a meghívókat. A levél jelzi a szükséges teendőt. A naptári elfogadás vagy elutasítás nem változtatja meg a ChocoLeaf-foglalást, a lemondás és átfoglalás továbbra is a visszaigazoló levél foglaláskezelő linkjén kérhető. A naptáresemény nem tartalmazza ezt a bizalmas linket, belső megjegyzést vagy más ügyfelek adatait.

Időpont-, kurzusnév- vagy résztvevőadat-változáskor ugyanahhoz az eseményazonosítóhoz nagyobb `SEQUENCE` értékkel küldünk frissítést. Jóváhagyott lemondáskor `CANCEL` üzenet megy minden korábban meghívott alkalomhoz. Átfoglaláskor a régi alkalmak törlését és az újak meghívóit küldjük; e-mail-cím cseréjénél a régi cím törlési értesítést, az új saját meghívót kap. Függőben lévő módosítási kérelem nem módosítja a naptárat. Teljesítéskor az események megmaradnak előzményként. Az alkalmazás elküldi a változást; annak megjelenítését és feldolgozását a címzett naptáralkalmazása kezeli.

A `012-customer-calendar.sql` migráció a tartós eseményállapotot és a levélsor naptáradatait hozza létre, induláskor automatikusan lefut. Az újraküldés ugyanazt a meghívóazonosítót és verziót használja; a még el nem küldött, elavult naptárlevelet az új verzió felváltja. A meghívók külön levelek, a számla- és utalvány-PDF-ek nem kerülnek melléjük. A szervező a beállított `MAIL_FROM` cím (ennek hiányában e-mail-formátumú `MAIL_USER`, végül `info@chocoleaf.hu`); a már létrehozott esemény szervezője nem változik egy későbbi SMTP-beállításcserétől. Új Google OAuth-engedély vagy ügyféloldali fiókösszekapcsolás nem szükséges. Éles küldéshez továbbra is a működő SMTP-beállítás kell.

A migráció önmagában nem küld tömegesen meghívókat korábbi foglalásokhoz. A meghívóállapot a következő visszaigazoláskor vagy foglalás-/időpontmódosításkor jön létre. Az automatizált tesztek izolált adatbázissal és helyi SMTP-fogadóval ellenőrzik a teljes életciklust és a tényleges naptár-MIME üzenetet; valódi Gmail-/Outlook-fiókos kézbesítési próba külön szükséges.

## Többalkalmas kurzusmeghirdetések (F06)

Az admin a **Szolgáltatások** oldalon, a kurzus létrehozásakor vagy szerkesztésekor állítja be az **Alkalmak száma** mezőt (1–100); a **+ Új alkalom hozzáadása** gomb itt növeli az alkalomszámot. Az **Időpontok → + Új kurzusmeghirdetés** űrlapján a kurzus kiválasztása automatikusan létrehozza az összes szükséges dátummezőt. Új meghirdetésnél csak az egyes alkalmak kezdését kell megadni; a befejezést a szolgáltatás alkalmankénti időtartamából automatikusan számítjuk, és csak olvasható mezőben mutatjuk. A backend is kiszámítja a hiányzó befejezést. Az alkalmak nem adhatók hozzá vagy törölhetők. Meglévő meghirdetés szerkesztésekor a befejezések továbbra is külön módosíthatók, így az eltérő hosszúságú alkalmak is kezelhetők. Ugyanarra a napra is felvehető több, egymást nem átfedő alkalom. A megadott ár a teljes kurzus ára / fő, a férőhely és a foglalási státusz közös. A foglalás és a fizetés egyetlen csomagra történik.

A szolgáltatás alkalomszámának módosítása csak az új meghirdetésekre érvényes. A korábbi meghirdetések megtartják a saját alkalmaikat, az eltérő számú régi meghirdetések is szerkeszthetők. A foglalás vagy megkezdett fizetés miatti zárolást piros figyelmeztetés jelzi; ilyenkor a meghirdetés szolgáltatása sem cserélhető.

A vendégoldali foglalási naptárban a kurzus kezdőnapja választható; a további alkalmak nem önálló foglalási lehetőségek. A kártyák már kiválasztás előtt felsorolják a teljes csomag időpontjait, árát és férőhelyeit. Ha egy kezdőnapon egyetlen csomag indul, automatikusan kiválasztjuk; több csomag közül a vendég választ. A kiválasztott csomag összes napját közös kiemelés és alkalomsorszám jelzi. A másik hónapban lévő alkalom a „Mutasd a naptárban” gombbal megtekinthető, a kiválasztott csomag, az űrlap és a fizetési próbálkozás azonosítójának megtartásával, oldalfrissítés után is. Egy napra eső több alkalom sorszámai együtt jelennek meg. A hónaplapozó nyilak az adott hónapban induló kurzusok böngészésére szolgálnak.

A `/courses` listakártyákon és a kurzusrészletek tetején az oldal mályvás színeihez illő kiemelés jelzi a többalkalmas foglalást. A cím mindenhol egységesen „Ez egy Több alkalmas kurzus.”; a leírás: „Ez egy többalkalmas kurzus. A foglalással az összes alkalmat lefoglalod. Az ár a teljes kurzusra szól.” A megjelenést a foglalható meghirdetések alkalomszáma határozza meg, meghirdetés hiányában a szolgáltatás alkalomszáma. Egyalkalmas meghirdetésnél nincs ilyen jelzés.

Az első foglalás vagy fizetésindítás rögzíti az alkalmak számát. A még el nem kezdődött dátumok közösen menthető szerkesztőből külön módosíthatók, a résztvevők értesítésével. Az elkezdődött alkalom időpontja nem változtatható. A jelentkezés az első alkalom kezdetekor lezárul, az ügyféloldali lemondási és átfoglalási határidő az első alkalomhoz számítódik. Az átfoglalás azonos alkalomszámú, teljes kurzuscsomagra vonatkozik.

A `010-course-sessions.sql` migráció a meglévő időpontokból egyalkalmas meghirdetéseket készít, a foglalások és a Google-események kapcsolatának megtartásával. A `011-service-session-count.sql` hozzáadja a szolgáltatás alkalomszámát; alapértéke a szolgáltatás meglévő meghirdetései közül a legnagyobb alkalomszám, meghirdetés nélkül 1. A korábbi időpontokat és foglalásokat nem írja át. A backend induláskor lefuttatja a hiányzó migrációkat; külön is indítható: `npm run migrate`. A backend és a frontend együtt frissítendő.

Az időpontok forrása a `course_sessions` tábla; a `course_session_times` nézet a korábbi, közvetlenül importált egyalkalmas adatokat is kezeli. A `courses.start_time` az első kezdés, a `courses.end_time` az utolsó befejezés: ez az életciklus határa, az ütközéseket az egyes alkalmak tényleges időtartamával kell vizsgálni. Egy Google-szinkronfeladat egy `session_id`-hoz tartozik, a `course_id` a közös meghirdetésre mutat.

Az automatikus e-mail-emlékeztetők az F20 feladatai; az alkalmak külön időpontjai és azonosítói már rendelkezésre állnak a minden alkalom előtti küldéshez.

## Mit tartalmaz ez a változat?

A meglévő React 19 / Vite frontend és Express 5 / PostgreSQL backend továbbfejlesztése. A főoldal tartalma, képei, színei és szerkezete megmaradt. A főoldali űrlap saját API-ra került, a hibás linkek javítva, az oldalspecifikus CSS elkülönítve. A külön feltöltött courses.json a valódi szolgáltatáskatalógus kezdeti importja; nem generál foglalásokat vagy fiktív statisztikákat.

A két archívumot egymás melletti `backend` és `frontend` könyvtárba bontsd ki. Ez fontos: a galéria és az utalványgenerátor a frontend meglévő képeit, betűkészleteit és PDF-sablonját használja.

## Fejlesztői indítás

Követelmény: Node.js 24, npm és PostgreSQL 16 vagy újabb. A forráshoz lockfile tartozik.

1. Készíts egy `chocoleaf` PostgreSQL-adatbázist és hozzá megfelelő jogosultságú alkalmazásfelhasználót. Meglévő adatbázisnál először biztonsági mentésen vagy tesztmásolaton dolgozz.
2. Éles telepítéskor a `backend/.env.production.example` alapján készítsd el a `backend/.env` fájlt, a saját titkokkal. A mintában a `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` mezők vannak; helyettük `DATABASE_URL` is használható. Helyi fejlesztéshez `NODE_ENV=development`, helyi `FRONTEND_URL` és `TRUST_PROXY=0` szükséges, vagy használd az `npm run local` indítót.
3. A backend könyvtárában:

```sh
npm ci
npm run migrate
```

4. A backend `.env` fájljában add meg az `ADMIN_EMAIL` és `ADMIN_PASSWORD` értékét. A jelszó legyen legalább 12 karakter. Ezután:

```sh
npm run admin:create
npm start
```

Az admin létrehozása ugyanazzal az emaillel jelszó-visszaállításként is működik, és érvényteleníti az admin meglévő munkameneteit. Az `ADMIN_PASSWORD` értékét a létrehozás után el lehet távolítani a konfigurációból. Nincs alapértelmezett jelszó és nincs nyilvános adminregisztráció.

5. A frontend könyvtárában:

```sh
npm ci
npm run dev
```

A Vite `/api` kéréseit a `localhost:3001` backendnek továbbítja. A publikus oldal a `http://localhost:5173`, az admin a `/admin` útvonalon érhető el. Fejlesztésben a `FRONTEND_URL=http://localhost:5173` beállítás szükséges. A frontend alapértelmezett API-prefixe `/api`; szükség esetén a `VITE_API_URL` változóval állítható, majd új build szükséges.

## Első adminbeállítások

1. Szolgáltatások: ellenőrizd az importált szöveget, képet, árat, időtartamot és alap férőhelyet. A katalógusadatok csak egyszer kerülnek importálásra; újraindítás nem írja felül az admin módosításait.
2. Időpontok: hozz létre jövőbeli alkalmakat. A program nem talál ki időpontokat a naptárban. A korábbi seed hibás, egymást átfedő és múltbeli mintadátumait nem futtatja.
3. Oldaltartalmak: töltsd ki a vállalkozás tényleges impresszumát, adatkezelését, rendelési és sütifeltételeit. A feltöltött projektben ezek csak üres vázak voltak; az új verzió szerkeszthető adatbázisoldalakat ad, de a hiányzó jogi adatokat nem találja ki.
4. Állítsd be az emailküldést és a banki adatokat, majd végezz saját próbafoglalást és levélkézbesítési próbát.

## Foglalási szabályok

- `services`: stabil szolgáltatásazonosító, megnevezés, leírás, kategória, képek, alap időtartam, ár, férőhely és aktív állapot.
- `courses`: a meglévő tábla megmarad, egy rekord egy meghirdetett csoportos alkalom. A `service_id` köti a szolgáltatáshoz.
- `bookings`: egy ügyfél foglalása, több férőhely is kérhető. Az összeg az adott alkalom ára × létszám; admin később külön módosíthatja.
- Egy csoportos alkalomra több ügyfél foglalhat, a kapacitásig. Ez nem dupla foglalás. A lefoglalt helyek számítása `SUM(seats)`, nem a foglalási rekordok száma.
- Ugyanazon emailhez nem engedünk átfedő aktív foglalást. A névtelen, emailes modellben ez email-azonosságot jelent, nem személyazonosság-ellenőrzést.
- `pending`, `confirmed`, `completed`, `no-show` foglalás foglal férőhelyet. A `cancelled` nem. A teljesített/mulasztott állapot csak az alkalom vége után állítható be.
- A meghirdetett aktív alkalmak közös műhelyidőt foglalnak, egymást nem fedhetik. A korábban eltérő munkatársakkal felvett, egymást átfedő alkalmak megmaradnak, de új foglalást nem fogadnak, amíg az admin az Időpontok oldalon nem rendezi az ütközést.
- A foglalhatóságot a meghirdetett alkalmak adják, heti nyitvatartási korlátozás nincs. A korábban rögzített globális tiltások belső korlátként megmaradnak; a korábbi személyhez rendelt tiltásokat az alkalmazás figyelmen kívül hagyja.
- Inaktív szolgáltatásra/alkalomra és múltbeli kezdésre nem készül új foglalás. Kapacitás nem csökkenthető a lefoglalt helyek alá.
- Foglalásokkal rendelkező alkalom fizikailag nem törölhető. A szolgáltatás törlése inaktiválás. Foglalás végleg csak lemondott és nem „fizetve” állapotban törölhető; így a fizetett ügylet véletlen eltüntetése elkerülhető.
- Az alkalom kezdete/vége adminisztrátori űrlapon szerkeszthető; ez minden résztvevőjét érinti, és emailes értesítést sorba állít. Húzással vagy egérrel átméretezés nincs: csoportos foglalásoknál a pontos űrlapos módosítást használtuk.

## Emailes módosítás és lemondás

A foglalás ügyfélfiók nélkül működik. Foglalás után az adatbázisban tárolt emailküldési sorba kerül az ügyfél és az admin értesítése. Az új foglalás `pending`; az admin visszaigazolhatja.

A levél 256 bites, véletlen kezelési tokent tartalmaz. A foglalásrekordban csak a SHA-256 lenyomata szerepel. A link a böngésző URL-fragmentumában viszi a tokent, az API `X-Booking-Token` fejlécben kapja; ezért nem kerül a szokásos URL/access naplóba. A kezelési linket bizalmasan kell kezelni. A levélküldési sor szükségszerűen tartalmazza a kiküldendő levél teljes szövegét; ehhez csak az adatbázis üzemeltetője férjen hozzá.

A kezelési link az alkalom vége után 30 napig olvasható. Online módosítási/lemondási kérelem alapértelmezetten legalább 24 órával a kezdés előtt küldhető, a határidő az adminban állítható. Egy foglaláshoz egyszerre egy függő kérelem lehet.

Átfoglaláskor az eredeti foglalás az admin jóváhagyásáig megmarad. Az új helyet a kérelem nem foglalja le; jóváhagyáskor újra ellenőrizzük. Ha időközben betelt, a jóváhagyás hibával megáll és az eredeti foglalás megmarad. A lemondás is jóváhagyás után szabadítja fel a férőhelyet. Elfogadás/elutasítás emailt generál.

Az admin a foglalás részleteinél új kezelési linket küldhet régi, token nélküli foglaláshoz is. Ez érvényteleníti a korábbi linket. Az emailcím módosítása szintén új tokent generál.

## Email- és utalványbeállítás

SMTP-hez: `SMTP_HOST`, `SMTP_PORT`, opcionálisan `MAIL_USER`, `MAIL_PASS`, továbbá `MAIL_FROM`, `MAIL_ADMIN`. `SMTP_HOST` nélkül a korábbi Gmail/Nodemailer megoldás használható a `MAIL_USER` és `MAIL_PASS` értékével. A 465-ös port implicit TLS-t használ.

A foglalási értesítések és megkeresések tranzakcióban kerülnek az `outbox` táblába. Az alkalmazás 15 másodpercenként próbál küldeni, hibánál 5 perc múlva újrapróbálja. A dashboard jelzi a kézbesítésre váró levelek számát. A foglalás SMTP-hiba esetén is megmarad. A kézbesítés legalább egyszeri modell: SMTP-siker és adatbázis-commit közötti folyamatleállás esetén ismételt levél lehetséges.

Az utalványrendelések a `gift_orders` táblában maradnak meg. Átutalás jóváhagyása kizárólag bejelentkezett admin által, POST-kéréssel történik. A PDF-sablon és a korábbi generálási design megmarad. A generált, névre szóló PDF-ek a backend `private/vouchers` mappájába kerülnek, nem a publikus webes assets közé. A korábban mellékelt generált utalványmásolat nincs a publikus csomagban.

Banki adatok: `TRANSFER_BENEFICIARY`, `TRANSFER_BANK_NAME`, `TRANSFER_ACCOUNT`. Jelenleg banki átutalással lehet fizetni; a megőrzött Stripe-integráció külön bekapcsolást igényel.

## Adatkonzisztencia és jogosultságok

A foglalást, átfoglalást, státusz-visszaállítást, alkalomszerkesztést és elérhetőségi változtatásokat közös PostgreSQL advisory tranzakciós zár sorosítja. A foglalási kapacitásellenőrzés és a mentés egy tranzakcióban történik, az érintett alkalom rekordzárolásával. Ez a jelenlegi méretű műhelyhez szándékosan konzervatív; nagyobb forgalomnál erőforrásonkénti zárolásra bontható. Külső rendszerek ne írják közvetlenül a foglalási táblákat a domainlogika megkerülésével.

Backendoldali inputellenőrzés és adatbázis-CHECK korlátok védik az alapadatokat. A CHECK-ek a régi rekordokat `NOT VALID` módon hagyják meg ellenőrzésre, az új írásokra viszont érvényesek. A migráció nem töröl vagy találomra javít korábbi foglalásokat.

Admin jelszó: sózott scrypt. Munkamenet: szerveroldali, tokenlenyomattal; 8 órás lejárat, HttpOnly + SameSite=Strict cookie. Éles környezetben `NODE_ENV=production` Secure sütit állít be, tehát HTTPS szükséges. A backend ellenőrzi az adminjogosultságot. Origin-ellenőrzés, korlátozott CORS, kérésméretkorlát és egyszerű alkalmazásonkénti/IP-alapú rate limit is van. Ez nem helyettesít egy többpéldányos éles rendszer központi rate limiterét.

## Élesítés

- A frontend `npm run build` kimenete a `dist`. A csomagban a forrás és a build is megtalálható.
- A frontend tárhelyen állíts be SPA fallbacket az `index.html`-re. Az API végpontokat ne irányítsd a frontend HTML-re.
- Az `/api` útvonal reverse proxyval menjen a folyamatosan futó Node backendhez. Célszerű ugyanazon publikus origint használni, hogy az admin sütik megfelelően működjenek. A sima statikus/PHP tárhely önmagában nem futtatja az Express szervert.
- A `FRONTEND_URL` a valódi frontend origin legyen, útvonal és záró perjel nélkül. Ez határozza meg a levelekben küldött linkek címét is.
- HTTPS mögött állítsd `NODE_ENV=production` értékre. Ha a backend kizárólag egy megbízható reverse proxy mögött érhető el, `TRUST_PROXY=1` teszi lehetővé a valódi kliens-IP használatát. Közvetlenül kitett backendnél maradjon 0.
- Adatbázis- és SMTP-titkokat ne tölts a frontendbe. A `.env.production.example` titkok nélkül mutatja a szükséges éles beállításokat.
- Migráció előtt készíts adatbázismentést, majd tesztmásolaton ellenőrizd a korábbi foglalásokat, árakat és időpontokat.
- A 003-as migráció a korábbi, időzóna nélküli `courses.start_time/end_time` értékeket budapesti helyi időként értelmezi. Ha a valódi adatbázisod ilyen mezőkben UTC-adatot tárolt, a migráció futtatása előtt ezt a konkrét átalakítást igazítani kell. A feltöltés nem tartalmazott adatbázisdumpot.
- Ezután szükséges a teljes böngészős, mobilos próba és egy tényleges levélkézbesítési próba a saját emailfiókoddal.

## Ellenőrzések

```sh
# backend könyvtár
npm test
# frontend könyvtár
npm run lint
npm run build
```

A backend tesztjei alapértelmezésben elszigetelt PGlite adatbázison futnak. Ez valódi PostgreSQL-motor WASM-változata, nem előre gyártott API-válaszok halmaza. Az adapter egy kapcsolatot sorosít, ezért a párhuzamos HTTP-kérések tesztje önmagában nem igazolja a külön PostgreSQL-kapcsolatok/munkafolyamatok közötti zárviselkedést.

Valódi PostgreSQL-lel ugyanaz a tesztsor futtatható `TEST_DATABASE_URL` megadásával. A teszt saját, véletlen nevű sémát hoz létre és csak azt törli a végén; ettől függetlenül dedikált tesztadatbázist használj. Ebben a módban 12 kapcsolatos valódi pool teszteli az advisory és rekordzárakat.

37 integrációs teszt sikeresen lefutott az átadás előtti ellenőrzés során. Lefedés: login/logout, adminvédelem, Origin-védelem, migrációismétlés, szolgáltatás és alkalom létrehozása, átfedés, múltbeli időpont, kapacitás, több férőhely, idempotens újrapróbálás, kezelési token, jóváhagyásos módosítás és lemondás, keresés/lapozás/statisztika, párhuzamos kérések, eltávolított végpontok, használaton kívüli korábbi beállítások, közös időpontütközés, megkeresés, tartalomszerkesztés, utalványrendelés, tokenrotáció, adatbáziskorlát, SMTP-sor és PDF-küldés. SMTP-tesztek csak helyi levélfogadóhoz kapcsolódtak.

Böngészős vizuális/E2E és mobilos ellenőrzést a rendelkezésre álló környezet blokkolta. A valódi éles adatbázis, SMTP-fiók, DNS/HTTPS és a jogi tartalom nem volt elérhető a feltöltésben. Emiatt ezeket nem tekintjük igazoltan élesítésre késznek. Részletek: `AUDIT.hu.md`.

## Egyszerűsítés – 2026. szeptember 9.

A munkatárs- és nyitvatartás-kezelés oldala, navigációja és API-ja megszűnt. A meglévő adatbázis táblái és mezői adatmegőrzés miatt változatlanok; nincs romboló migráció. Új munkatárs-hozzárendelés nem készül, és a régi hozzárendelés nem befolyásolja a foglalhatóságot. A belső `settings.cancellation_hours` módosítási határidő megmarad (alapérték: 24 óra); ez nem nyitvatartás.

A dashboard öt foglalási mutatót mutat, pénzügyi összesítést nem kérdez le. Napi naptár: óránként csoportosított részletes kártyák. Heti és havi naptár: egy kurzusalkalom egy esemény, kurzusnévvel, kezdéssel és összesített létszám/kapacitás adattal. Havi nézetben két alkalom után további események jelzése jelenik meg. Kattintásra az alkalom résztvevőlistája, majd az egyes foglalások szerkesztője nyitható meg.

## Képfeltöltés és új oldalak – 2026. szeptember 13.

Az admin szolgáltatásűrlapjai gépről választott PNG/JPEG/WebP képet fogadnak, legfeljebb 5 MB mérettel és 16 millió pixellel. A backend valóban dekódolja és WebP formátumba alakítja a képet, legfeljebb 2400 pixeles oldallal. Az adatbázis csak az elérési utat tárolja. A feltöltés adminjogosultságot igényel; a képek publikusan olvashatók a /api/media útvonalon.

Az UPLOAD_DIR opcionális abszolút könyvtár; alapértelmezésben backend/uploads. Élesítéskor tartós, írható kötetre állítsd, és mentsd az adatbázissal együtt. Több backendpéldány közös tárolót igényel. A reverse proxy ezt az API-útvonalat is továbbítsa. Képcsere/eltávolítás a szolgáltatás hivatkozását módosítja; a régi fájlok megmaradnak más hivatkozások védelmében, automatikus takarítás nincs. A csomag nem tartalmaz felhasználói feltöltéseket.

A kurzusrészletező valós elérhetőségből mutatja a következő alkalmakat, férőhelyeket és a közvetlen foglalási linket. Az utalványoldal a meglévő átutalásos rendelésre épül. A létszám átmenetileg üres lehet gépelés közben, mentéskor pozitív egész és kapacitáskorlát szükséges. A frontend 11 automatizált tesztje a naptárat és létszámkezelést ellenőrzi. A backendtesztek képfeltöltést, cserét, hivatkozáseltávolítást és szerverújraindítás utáni olvasást is lefednek.

## Standard kapacitás – 2026. szeptember 15.
Az alap férőhely minden új szolgáltatásnál 6 fő. Az új alkalom a szolgáltatás férőhelyét örökli. A 004-es migráció egyszer beállítja a meglévő szolgáltatásokat és alkalmakat 6 főre; ha egy alkalomra ennél többen foglaltak aktívan, annak kapacitása a már lefoglalt létszám marad. Az admin később egyedileg módosíthatja a kapacitást.

## Telefonos Google-naptár – 2026. szeptember 15.
Az admin Telefonos naptár oldalán egyirányú Google-szinkron kapcsolható be, iPhone Naptárban is megjeleníthető külön kurzusnaptárral. A funkció egyszeri Google OAuth-szerverbeállítást igényel. Részletes beállítás, működés, újrapróbálás és üzemeltetés: **CALENDAR-SYNC.hu.md**. Az átadáskor 52 backend-integrációs teszt és 11 frontendteszt sikeres; a Google-válaszokat a tesztek szimulálják, valódi Google-fiókos és telefonos próba az éles kulcsok beállítása után szükséges.
# Stripe és Billingo (megőrzött korábbi folyamat)

A 2026. november 12-i biztonsági frissítés a backendben Express 5.3.0, Nodemailer 10.5.0 és Sharp 0.35.5, a frontendben React Router 7.18.5 verziót rögzít. Telepítéshez a két könyvtárban `npm ci` használható, a hozzájuk tartozó lockfile-okkal. A `minimatch` fejlesztői függőség célzottan 11.0.8-ra van rögzítve a nodemon, ESLint és `@eslint/config-array` alatt; ez az ismert sérülékenység javítása, és a fájlminták kezelése, a lint és a build ellenőrizve lett. Az upstream függőségek javítása után az override-ok felülvizsgálhatók. A jsdom 30 teszteszköz Node 22.22.2 vagy 24.15.0 megfelelő ágát, illetve Node 26+-t vár; a helyi Node 22.20.0 ezért telepítéskor engine-figyelmeztetést ad, bár a frontendtesztek sikeresek. A Node frissítése nem része ennek a csomagtelepítésnek.

A bankkártyás fizetés és automatikus számlázás beállítása: [PAYMENTS.hu.md](PAYMENTS.hu.md). A konfigurációs minta: [.env.payments.example](.env.payments.example).

# Átutalásos kiadás (`utalás` branch)

Ezen a branchen a nyilvános kurzusfoglalás és ajándékutalvány-rendelés banki átutalást használ. A korábbi felület, számlázási mezők, többalkalmas foglalások és naptármeghívók megmaradnak. Új rendeléshez nincs Stripe- vagy Billingo-hívás, a számlázás kézi.

A `backend/.env` fájlban töltsd ki a `TRANSFER_BENEFICIARY` értéket és a `TRANSFER_ACCOUNT` belföldi bankszámlaszámot. A `TRANSFER_BANK_NAME` opcionális. IBAN- és SWIFT-mezőt nem használunk. Ezek nyilvános utalási adatok: a fizetési oldalon és a vásárlói levélben is megjelennek. Hiányos kötelező adatokkal a rendszer nem fogad új rendelést.

A foglalás mentéskor lefoglalja a helyeket minden alkalomra, `Függőben` foglalási és fizetési állapottal. A fizetési oldalon és a levélben egyedi közlemény szerepel. Az admin a Foglalások listában `Fizetve` állapotra állítja a fizetést; ez adatbázisban mentődik. A `Visszaigazolt` foglalási állapot továbbra is külön művelet, ekkor mennek a naptármeghívók. A befizetésre váró foglalást szükség esetén kézzel kell lemondani; nincs új automatikus lejárati szabály.

Az F16 utalványbeváltás a `019-voucher-redemption.sql` migrációval indul, amely a korábban kiállított rendelésekből a régi sorszámokat is átveszi. Az új utalványok lejárata az adatbázisban és a PDF-en azonos. A foglalás teljes ára a `total_price`, az utalványból fedezett része a `voucher_discount`; az utalási oldalon és az e-mailben a kettő különbsége szerepel. Több utalvány összevonható, mindegyiket teljes értékben használjuk fel; a foglalásnak el kell érnie az összesített értéket. Teljes fedezetnél a fizetés teljesített, a foglalás továbbra is admin-visszaigazolásra vár. Az ellenőrzés csak kódot, összeget és lejáratot ad vissza, a név az adminnak látszik.

Utalványonként összesen egy ügyféloldali átfoglalás vagy lemondás engedélyezett, legalább 72 órával az első alkalom előtt. Jóváhagyáskor a kérelem beadási ideje számít. Jogosult lemondáskor az eredeti lejáratig visszaadjuk a kódot; késői vagy ismételt lemondáskor az utalvány végleg beváltott marad. A Foglalások listában a **Szervezői lemondás** külön, megerősítést kérő művelet: ezt az egy foglalást mondja le és az utalványokat a határidőtől függetlenül visszaadja, az ügyfél egyszeri lehetőségének felhasználása nélkül. Pénzbeli visszatérítést nem indít. Utalványos foglalásnál `refunded` állapot nem állítható. A beváltási előzmény a törölt foglalások után is megmarad, így egy végleg beváltott kód nem válhat újra elérhetővé. A Stripe-os beváltás részletei a [fizetési dokumentációban](PAYMENTS.hu.md) találhatók.

Célzott ellenőrzések: `node --test test/voucher-redemption.test.cjs` a backendben; `npm run test:e2e:vouchers` a frontendben. A böngészős kör saját tesztadatbázist és 3024/5196 portokat használ.

Utalvány esetén az admin az Ajándékutalványok oldalon hagyja jóvá a beérkezett utalást. A rendszer elmenti a fizetés és a kiállítás időpontját, majd egyszer küldi ki a névre szóló PDF-eket.

A helyi indítás `npm run local`. Átutalásos módban Stripe-kulcs nélkül indul. A `.env.local-test` fájlban `PAYMENT_PROVIDER=stripe` értékkel és Stripe-tesztkulccsal a helyi indító a Stripe CLI-t is elindítja. Mindkét mód ugyanazt a helyi tesztadatbázist használja. A `.env.local-test` ne írja felül üres értékkel a kitöltött `TRANSFER_*` beállításokat.

Ellenőrzés: backend `npm test`; frontend `npm test`, `npm run build`, `npm run test:e2e:transfer`. A normál böngészős tesztkör külön tesztbeállítással a megőrzött Stripe-folyamatot is ellenőrzi.

## Formázott levelek és küldési sor kezelése

A `020-email-management.sql` migráció hozzáadja a mentett HTML-változatot, az utolsó küldési hibát és a próbálkozás idejét. Az új levelek közös ChocoLeaf-sablont használnak mályvaszínű fejléccel, adatblokkokkal és gombokkal; a szöveges változat, a PDF-ek és a külön naptármeghívók megmaradnak. A sablon a beírt adatokat HTML-kódolja. A korábbi, HTML nélküli sorok küldéskor kapnak formázott változatot. Az utalványos levél tárgya egyes/többes számot követ, több utalvány egyetlen levélben érkezik. Az admin rendelési értesítőben a számlázási adatok is szerepelnek.

Az adminlevél gombja `/admin/giftcards?order=...` vagy `/admin/bookings?booking=...` címre vezet. Megnyitása nem hagy jóvá fizetést és nem indít utalványküldést; a műveletek továbbra is a bejelentkezett adminfelületen végezhetők el.

Az **Emailküldés** menüpont (`/admin/mail`) lapozható várakozó, sikertelen és elküldött listát, védett levélelőnézetet és küldési adatokat mutat. Az újrapróbálás kizárólag el nem küldött levelet ütemez, nem hoz létre új rendelést vagy utalványt. Törlés előtt megerősítést kér, és csak a küldési sort törli; elküldött levél innen nem törölhető vagy küldhető újra. Az SMTP által elfogadott állapot nem igazolja a címzett postaládájába kerülést vagy az elolvasást.

Átmeneti hibánál öt perc múlva automatikus újrapróbálkozás történik, az admin érthető, hitelesítési adatokat nem tartalmazó hibaokot lát. Hibás/régi naptárformátumnál a próbálkozás leáll, a sor törölhető; az aktuális meghívókat változatlanul kezeljük. Elavult naptárverzió kézzel sem ütemezhető újra. Régebbi sikertelen kísérletek részletes hibaoka utólag nem állítható helyre.

Célzott ellenőrzés: backend `node --test test/mail-management.test.cjs`; frontend `npm run test:e2e:mail` (elkülönített tesztadatbázis, 3025/5197 portok). A tesztek nem küldenek valódi címzetteknek levelet. Új SMTP-beállítás nem szükséges, a meglevő Gmail/SMTP-konfiguráció és a helyi levélfogadó mód megmarad.

## Régi oldaltartalmak átvétele

A `021-legacy-legal-content.sql` egyszeri migráció a korábbi `3github_chocoleaf/chocoleaf/public` négy teljes dokumentumát veszi át: `impressum.html`, `privacy-policy.html`, `rendelesi-feltetelek.html`, `cookie-policy.html`. A régi React-oldalak csak vázak voltak, ezért nem azokból történik az import. A hiányzó, üres vagy a helyi indító által létrehozott pontos, változatlan bemutatószövegek cserélődnek; kézzel módosított tartalom és későbbi adminmódosítás nem íródik felül.

A szöveg az **Oldaltartalmak → Szerkesztés** alatt, vizuális szerkesztőben módosítható. A kijelölt szövegre gombokkal alkalmazható félkövér, dőlt és aláhúzott formázás; választható alcím, felsorolás, számozás és hivatkozás. Táblázat beszúrható, cellába kattintva sorok és oszlopok adhatók hozzá vagy törölhetők. A visszavonás és ismétlés is elérhető. Oldalfrissítéskor a piszkozat megmarad; sikeres mentéskor vagy az ablak bezárásakor törlődik. Mentési hibánál a szerkesztő nyitva marad az aktuális tartalommal.

A régi szöveges/Markdown-tartalom továbbra is olvasható, és szerkesztéshez automatikusan átalakul. Az új mentés verziózott dokumentumként, JSON-szövegben kerül a meglévő `body` mezőbe; új adatbázis-migráció nem szükséges. Az adminfelületet és a publikus megjelenítőt együtt kell kiadni. A megjelenítő csak engedélyezett elemeket és biztonságos hivatkozásokat fogad el, nyers HTML nem futtatható. A régi fejlécek, stílusok, Barion Pixel-script és követőképek nem kerültek át. A dokumentumon belüli hivatkozások a jelenlegi `/legal/...` útvonalakat használják.

Az import a forrásszöveg átvétele, a korábbi hatálybalépési dátumokkal. A `024-transfer-legal-content.sql` eltávolítja a korábbi fizetési szolgáltató említéseit a három érintett oldalról, és a rendelési feltételek fizetési részét a jelenlegi banki átutaláshoz igazítja. A hagyományos és a vizuális szerkesztővel mentett formátumot is kezeli, az egyéb szövegek megőrzésével. A Stripe-ot nem tünteti fel már elérhető fizetésként. További tartalmi aktualizálás szükséges: az adatkezelés FormSubmitot és Cal.com-ot említ; a sütiszöveg korábbi analitikai/marketingkategóriákról és beállító bannerről ír; a normál workshop-visszatérítési feltételek is a korábbi működésből származnak. Ezeket az aktuális átutalásos, saját foglalási rendszerrel egyeztetni kell. A migráció nem változtat a program lemondási szabályain.

Célzott tesztek: backend `node --test test/legal-content.test.cjs`; frontend `node --test test/legal-content.test.mjs`; böngészőben `npm run test:e2e -- legal-content.spec.js`.

## Novemberi időpontok és külső foglalt helyek

A `022-reserved-course-seats.sql` migráció külön kezeli a rendszeren kívül már lefoglalt helyeket. Az időpont szerkesztőjében a **Máshol már lefoglalt helyek** mező csökkenti a szabad kapacitást, ügyfél és mesterséges foglalás létrehozása nélkül. A foglalási ellenőrzés, a publikus férőhelyszám és az admin/Google naptár ezt is figyelembe veszi. A betelt időpont megjelenik a kurzusrészleteknél és a foglalási naptárban, de nem választható foglalásra. A tényleges foglalás lemondása csak annak helyeit szabadítja fel.

A `scripts/import-november-2026.cjs` a megadott hat novemberi időpont helyi importja; kizárólag a `chocoleaf_stripe_local` adatbázist célozza. Alapesetben csak előnézetet mutat, `--apply` kapcsolóval ment, előtte a korábbi szolgáltatásokat/időpontokat a figyelmen kívül hagyott `backend/logs` mappába menti. A többi időpont és szolgáltatás inaktív lesz, foglalás nem törlődik. Az árak megmaradnak, a két aktív kurzus alap időtartama 120 perc. A szabad helyek az import megadott állapotát jelentik; új foglalások után nem szabad újraimportálni a régi férőhelyadatokat.

Az import `LOCAL_SEED_COURSES=false` értéket ír a helyi `.env.local-test` fájlba. Így a helyi indító újrainduláskor nem generál további bemutatóidőpontokat. Ez a beállítás a helyi adatbázist érinti, éles szerverre nem tölt át adatot. A backend újraindítása szükséges az új férőhelykezelés betöltéséhez.

Célzott ellenőrzés: backend `node --test test/reserved-seats.test.cjs`; frontend `npm run test:e2e -- reserved-seats.spec.js`.

## Ügyfelek kézi hozzáadása és törlése

Az Ügyfelek oldalon a **+ Új ügyfél** gombbal foglalás nélkül is felvehető név, e-mail-cím, telefon és belső megjegyzés. A név és az e-mail kötelező; a cím alapján történik az egyediség ellenőrzése, kis- és nagybetűtől függetlenül. A hozzáadás nem hoz létre foglalást, fizetést vagy ügyféllevelet. A piszkozat frissítés után megmarad, hibás mentésnél javítható. A kézi ügyfelek alapból látszanak, kurzus szerinti vagy csak lemondott foglalásra szűréskor foglalási előzmény szükséges.

A **Törlés** megerősítés után az ügyféladatlapot és a belső megjegyzést távolítja el az ügyféllistából, exportból és a kezelt körlevélcsoportokból. A foglalási, fizetési és megőrzött kurzuselőzmények nem változnak. Ez nem a foglalási adatok anonimizálása. A Google-csoporttagságokat a szokásos szinkron frissíti; a személyes Google-névjegyet nem töröljük. Új foglalás vagy kifejezett kézi újrafelvétel ismét megjelenítheti az ügyfelet; egy régi foglalás szerkesztése nem.

A `023-customer-profiles.sql` hozzáadja az önálló ügyféladatlapokat és az egységes `customer_directory` nézetet. A korábbi ügyfelek továbbra is a foglalási előzményekből jelennek meg, adatmásolás nélkül. A migrációt és az új backendkódot együtt kell kiadni. Ellenőrzés: `node --test test/customers.test.cjs test/contacts-sync.test.cjs`; frontend `npm run test:e2e -- customer-management.spec.js`.

