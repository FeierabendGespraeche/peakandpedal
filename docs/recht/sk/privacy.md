# Ochrana súkromia

Pre aplikáciu Peak & Pedal na Androide a iPhone. Verzia z 31. decembra 2026. Preklad; záväzné je nemecké znenie.

## V skratke

Peak & Pedal nemá účet, reklamu ani štatistické nástroje. Túry, trasy, fotky, tep a nastavenia sú len vo vašom zariadení. Vydavateľ z toho nedostáva nič.

## Prevádzkovateľ

{{NAME}}  
{{STRASSE}}  
{{ORT}}, {{LAND}}  
{{EMAIL}}

## Poloha

Aplikácia používa presnú polohu, aby vás ukázala na mape, nahrávala túry, navigovala a v núdzi zobrazila súradnice. Počas túry to beží aj na pozadí a so zamknutým displejom, s viditeľným upozornením. Bez prebiehajúcej túry nie je prístup na pozadí. Záznam zostáva v zariadení. Ak máte zapnutú zálohu na iCloude, Apple do nej ukladá aj údaje aplikácie. Na Androide je automatická záloha tejto aplikácie vypnutá.

## Fotky a fotoaparát

Fotky vytvárate alebo ich po jednej vyberáte z galérie. Aplikácia z nich číta čas a miesto, aby ich umiestnila na trasu, a ukladá si zmenšenú kópiu.

## Zdravotné údaje

Keď pripojíte Apple Zdravie alebo Health Connect, aplikácia číta tep, tréningy a ich vzdialenosť. Zobrazuje ich vo vašich túrach, neposkytuje ich ďalej, nepredáva a nepoužíva na reklamu. Nič tam nezapisuje. Prístup môžete kedykoľvek odobrať v nastaveniach telefónu. Tep je v zdieľanom súbore, len keď to zapnete; vaša záloha ho obsahuje.

## Kontakty a hovory

Núdzové kontakty zadávate sami. Aplikácia nečíta váš adresár. Hovory a SMS sa otvárajú v aplikáciách telefónu a odosielate ich len vy.

## Čo ide cez internet

Niektoré funkcie sa pýtajú cudzích serverov. Tie vidia vašu IP adresu a danú oblasť alebo bod, ale nie vaše meno, nahrané túry ani zdravotné údaje.

- Mapa: OpenFreeMap (výrez mapy)
- Terén a výšky: Mapterhorn (výrez mapy)
- Letecké snímky, keď sú zapnuté alebo pre 3D pohľad na vrchol či vyhliadku bez fotky: basemap.at, Provincia autonoma di Bolzano – Alto Adige, swisstopo, ČÚZK, GURS, Bayerische Vermessungsverwaltung, LGL, HVBG, GeoSN, LVermGeo, LGLN, IGN France, IGN España, USGS alebo EOX podľa krajiny (výrez mapy)
- Úradná mapa, keď je zapnutá, podľa krajiny: BEV, swisstopo, BKG, Bayerische Vermessungsverwaltung, IGN France, IGN España, Kartverket, ČÚZK, USGS alebo Natural Resources Canada (výrez mapy)
- Chaty, voda, chodníky: servery Overpass s údajmi OpenStreetMap (výrez mapy)
- Trasy: BRouter (štart, cieľ a body medzi nimi)
- Počasie: Open-Meteo (súradnice miesta)
- Lavínové nebezpečenstvo: SLF, lawinen.report alebo lawinen-warnung.eu, keď otvoríte miesto alebo trasu v horách Švajčiarska, Lichtenštajnska, západného Rakúska, Korutánska, Južného Tirolska alebo Trentina (bez súradníc)
- Lavínové nebezpečenstvo v Nórsku: varsom.no nórskeho úradu NVE (súradnice zaokrúhlené asi na kilometer)
- Lavínové nebezpečenstvo vo Francúzsku, horské počasie v Španielsku a úradná mapa a letecké snímky vo Fínsku a Dánsku: Météo-France, AEMET, Maanmittauslaitos a Klimadatastyrelsen cez sprostredkovateľa vydavateľa v Cloudflare. Služby sa dozvedia len číslo masívu alebo výrez mapy, nie vašu IP adresu ani nič o vašom zariadení
- Oficiálne výstrahy počasia v Rakúsku, Nemecku, USA a Kanade: GeoSphere Austria, Deutscher Wetterdienst, National Weather Service a Environment and Climate Change Canada (súradnice zaokrúhlené asi na kilometer)
- Oficiálne výstrahy počasia v Nórsku: aplikácia načíta zoznam nórskej meteorologickej služby MET Norway pre celú krajinu cez sprostredkovateľa vydavateľa v Cloudflare. Vaše miesto sa pritom neprenáša
- Oficiálne výstrahy počasia v ostatných európskych krajinách: rovnakou cestou z európskej siete EUMETNET – MeteoAlarm. Ani tu sa vaše miesto neprenáša
- Chaty a kempingy na Novom Zélande: Department of Conservation cez ArcGIS Online od Esri (súradnice otvoreného miesta)
- Chaty a prístrešky v Alpách a Pyrenejach: refuges.info (okolie otvoreného miesta)
- Preverené trasy v Írsku: Sport Ireland cez ArcGIS od Esri (výrez mapy, len v Írsku)
- Ďalšie úradné trasy vo Švédsku, v Škótsku a v národnom parku Écrins: z webu tejto aplikácie na GitHub Pages (výrez mapy v krokoch po jednom stupni)
- Hľadanie: Photon od komoot (text a stred mapy)
- Fotky miest: Wikimedia Commons, Wikidata, Wikipedia a Panoramax (názov alebo súradnice miesta, ktoré otvoríte). Ak tam fotka nie je a miesto má vlastný web, aplikácia načíta jeho náhľadový obrázok; tento web potom vidí vašu IP adresu. Ak sa ani tak nič nenájde, aplikácia sa opýta služby Mapillary spoločnosti Meta Platforms Ireland cez sprostredkovateľa, ktorého vydavateľ prevádzkuje v Cloudflare. Meta sa dozvie len súradnice miesta, nie vašu IP adresu ani nič o vašom zariadení. Cloudflare spracúva vašu IP adresu z poverenia vydavateľa, aby doručil odpoveď a obmedzil zneužitie. Sprostredkovateľ nič neukladá ani nezaznamenáva. Až keď ťuknete na údaj o autorovi, otvorí sa mapillary.com v prehliadači, kde vás Meta vidí ako každého návštevníka Keď si uložíte trasu aj s fotkami offline, aplikácia sa rovnakých obrazových služieb opýta na chaty, vrcholy a označené miesta pri trase. Webov týchto miest sa pritom nepýta.

Za svoje záznamy zodpovedajú prevádzkovatelia týchto serverov. Niektorí používajú celosvetové siete, takže IP adresa môže byť spracovaná aj mimo EÚ. Ak tomu chcete predísť, uložte si oblasť vopred a použite režim v lietadle.

## Strava

Len ak pripojíte Stravu vlastným prístupom k API, vymieňa aplikácia túry priamo medzi zariadením a Stravou. Prístupové údaje zostávajú v zariadení a v zálohe nie sú.

## Zdieľanie a záloha

Trasa, obrázok alebo záloha opustí zariadenie, len keď ich zdieľate. Prvých a posledných 500 metrov možno vynechať; pri dosť dlhom zázname je to zapnuté vopred. Záloha je zašifrovaná heslom, ktoré zvolíte pri exporte (AES-256). Nepoznáme ho a nemôžeme ho obnoviť.

## Právny základ

- Poloha, fotky a mapy: plnenie funkcie, ktorú si vyžiadate (čl. 6 ods. 1 písm. b GDPR)
- Zdravotné údaje: váš výslovný súhlas, kedykoľvek odvolateľný (čl. 9 ods. 2 písm. a GDPR)
- E-maily vydavateľovi: oprávnený záujem odpovedať vám (čl. 6 ods. 1 písm. f GDPR). Po vybavení sa mažú, ak zákon neukladá uchovanie.

## App Store a Google Play

Apple a Google pri sťahovaní spracúvajú vlastné údaje podľa svojich pravidiel. Vydavateľ vidí len súhrnné čísla a, ak to povolíte, správy o pádoch.

Web a aplikácia pre Android na priame stiahnutie sú uložené v službe GitHub (USA), ktorá pritom vidí a ukladá vašu IP adresu.

## Uchovanie a vymazanie

Všetko zostáva, kým to nevymažete: {{t:tab.more}}, {{t:data.title}}, {{t:data.wipe}}. Odinštalovanie aplikácie má rovnaký účinok. Žiadny účet na vymazanie neexistuje.

## Deti

Aplikácia nie je určená deťom do 14 rokov a nezbiera o nich údaje.

## Vaše práva

GDPR vám dáva právo na prístup, opravu, vymazanie, obmedzenie, prenosnosť a námietku. Údaje sú vo vašom zariadení, takže väčšinu práv uplatníte priamo v aplikácii. S ostatným píšte na adresu vyššie. Sťažnosť môžete podať na rakúskom úrade (dsb.gv.at) alebo na úrade v mieste bydliska. Neexistujú automatické rozhodnutia ani profilovanie.

## Zmeny

Ak sa zmení niečo dôležité, nová verzia sa objaví tu aj v aplikácii s novým dátumom.
