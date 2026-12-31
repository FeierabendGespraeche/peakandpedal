# Ochrana soukromí

Pro aplikaci Peak & Pedal na Androidu a iPhonu. Verze z 31. prosince 2026. Překlad; závazné je německé znění.

## Ve zkratce

Peak & Pedal nemá účet, reklamu ani statistické nástroje. Túry, trasy, fotky, tep a nastavení jsou jen ve vašem zařízení. Vydavatel z toho nedostává nic.

## Správce

{{NAME}}  
{{STRASSE}}  
{{ORT}}, {{LAND}}  
{{EMAIL}}

## Poloha

Aplikace používá přesnou polohu, aby vás ukázala na mapě, nahrávala túry, navigovala a v nouzi zobrazila souřadnice. Během túry to běží i na pozadí a se zamčeným displejem, s viditelným upozorněním. Bez probíhající túry není přístup na pozadí. Záznam zůstává v zařízení. Máte-li zapnutou zálohu na iCloudu, Apple do ní ukládá i data aplikace. Na Androidu je automatická záloha této aplikace vypnutá.

## Fotky a fotoaparát

Fotky pořizujete nebo je po jedné vybíráte z galerie. Aplikace z nich čte čas a místo, aby je umístila na trasu, a ukládá si zmenšenou kopii.

## Zdravotní údaje

Když připojíte Apple Zdraví nebo Health Connect, aplikace čte tep, tréninky a jejich vzdálenost. Zobrazuje je ve vašich túrách, nepředává je, neprodává a nepoužívá k reklamě. Nic tam nezapisuje. Přístup můžete kdykoli odebrat v nastavení telefonu. Tep je ve sdíleném souboru, jen když to zapnete; vaše záloha ho obsahuje.

## Kontakty a hovory

Nouzové kontakty zadáváte sami. Aplikace nečte váš adresář. Hovory a SMS se otevírají v aplikacích telefonu a odesíláte je jen vy.

## Co jde přes internet

Některé funkce se ptají cizích serverů. Ty vidí vaši IP adresu a danou oblast nebo bod, ale ne vaše jméno, nahrané túry ani zdravotní údaje.

- Mapa: OpenFreeMap (výřez mapy)
- Terén a výšky: Mapterhorn (výřez mapy)
- Letecké snímky, když jsou zapnuté nebo pro 3D pohled na vrchol či vyhlídku bez fotky: basemap.at, Provincia autonoma di Bolzano – Alto Adige, swisstopo, ČÚZK, GURS, Bayerische Vermessungsverwaltung, LGL, HVBG, GeoSN, LVermGeo, LGLN, IGN France, IGN España, USGS nebo EOX podle země (výřez mapy)
- Úřední mapa, když je zapnutá, podle země: BEV, swisstopo, BKG, Bayerische Vermessungsverwaltung, IGN France, IGN España, Kartverket, ČÚZK, USGS nebo Natural Resources Canada (výřez mapy)
- Chaty, voda, stezky: servery Overpass s daty OpenStreetMap (výřez mapy)
- Trasy: BRouter (start, cíl a body mezi nimi)
- Počasí: Open-Meteo (souřadnice místa)
- Lavinové nebezpečí: SLF, lawinen.report nebo lawinen-warnung.eu, když otevřete místo nebo trasu v horách Švýcarska, Lichtenštejnska, západního Rakouska, Korutan, Jižního Tyrolska nebo Trentina (bez souřadnic)
- Lavinové nebezpečí v Norsku: varsom.no norského úřadu NVE (souřadnice zaokrouhlené asi na kilometr)
- Lavinové nebezpečí ve Francii, horské počasí ve Španělsku a úřední mapa a letecké snímky ve Finsku a Dánsku: Météo-France, AEMET, Maanmittauslaitos a Klimadatastyrelsen přes prostředníka vydavatele u Cloudflare. Služby se dozví jen číslo masivu nebo výřez mapy, ne vaši IP adresu ani nic o vašem zařízení
- Oficiální výstrahy počasí v Rakousku, Německu, USA a Kanadě: GeoSphere Austria, Deutscher Wetterdienst, National Weather Service a Environment and Climate Change Canada (souřadnice zaokrouhlené asi na kilometr)
- Oficiální výstrahy počasí v Norsku: aplikace načítá seznam norské meteorologické služby MET Norway pro celou zemi přes prostředníka vydavatele u Cloudflare. Vaše místo se přitom nepřenáší
- Oficiální výstrahy počasí v ostatních evropských zemích: stejnou cestou z evropské sítě EUMETNET – MeteoAlarm. Ani zde se vaše místo nepřenáší
- Chaty a kempy na Novém Zélandu: Department of Conservation přes ArcGIS Online od Esri (souřadnice otevřeného místa)
- Chaty a přístřešky v Alpách a Pyrenejích: refuges.info (okolí otevřeného místa)
- Prověřené stezky v Irsku: Sport Ireland přes ArcGIS od Esri (výřez mapy, jen v Irsku)
- Další úřední stezky ve Švédsku, ve Skotsku a v národním parku Écrins: z webu této aplikace na GitHub Pages (výřez mapy v krocích po jednom stupni)
- Hledání: Photon od komoot (text a střed mapy)
- Fotky míst: Wikimedia Commons, Wikidata, Wikipedia a Panoramax (název nebo souřadnice místa, které otevřete). Pokud tam fotka není a místo má vlastní web, aplikace načte jeho náhledový obrázek; tento web pak vidí vaši IP adresu. Pokud se ani tak nic nenajde, aplikace se zeptá služby Mapillary společnosti Meta Platforms Ireland přes prostředníka, kterého vydavatel provozuje u Cloudflare. Meta se dozví jen souřadnice místa, ne vaši IP adresu ani nic o vašem zařízení. Cloudflare zpracovává vaši IP adresu z pověření vydavatele, aby doručil odpověď a omezil zneužití. Prostředník nic neukládá ani nezaznamenává. Teprve když klepnete na údaj o autorovi, otevře se mapillary.com v prohlížeči, kde vás Meta vidí jako každého návštěvníka Když si uložíte trasu i s fotkami offline, aplikace se stejných obrazových služeb zeptá na chaty, vrcholy a označená místa u trasy. Webů těchto míst se přitom neptá.

Za své záznamy odpovídají provozovatelé těchto serverů. Někteří používají celosvětové sítě, takže IP adresa může být zpracována i mimo EU. Chcete-li tomu předejít, uložte si oblast předem a použijte režim letadlo.

## Strava

Jen pokud připojíte Stravu vlastním přístupem k API, vyměňuje aplikace túry přímo mezi zařízením a Stravou. Přístupové údaje zůstávají v zařízení a v záloze nejsou.

## Sdílení a záloha

Trasa, obrázek nebo záloha opustí zařízení, jen když je sdílíte. Prvních a posledních 500 metrů lze vynechat; u dost dlouhého záznamu je to zapnuté předem. Záloha je zašifrovaná heslem, které zvolíte při exportu (AES-256). Neznáme ho a nemůžeme ho obnovit.

## Právní základ

- Poloha, fotky a mapy: plnění funkce, kterou si vyžádáte (čl. 6 odst. 1 písm. b GDPR)
- Zdravotní údaje: váš výslovný souhlas, kdykoli odvolatelný (čl. 9 odst. 2 písm. a GDPR)
- E-maily vydavateli: oprávněný zájem vám odpovědět (čl. 6 odst. 1 písm. f GDPR). Po vyřízení se mažou, pokud zákon neukládá uchování.

## App Store a Google Play

Apple a Google při stahování zpracovávají vlastní údaje podle svých pravidel. Vydavatel vidí jen souhrnná čísla a, pokud to povolíte, zprávy o pádech.

Web a aplikace pro Android k přímému stažení jsou uloženy u služby GitHub (USA), která přitom vidí a ukládá vaši IP adresu.

## Uchování a smazání

Vše zůstává, dokud to nesmažete: {{t:tab.more}}, {{t:data.title}}, {{t:data.wipe}}. Odinstalování aplikace má stejný účinek. Žádný účet ke smazání neexistuje.

## Děti

Aplikace není určena dětem do 14 let a nesbírá o nich údaje.

## Vaše práva

GDPR vám dává právo na přístup, opravu, výmaz, omezení, přenositelnost a námitku. Data jsou ve vašem zařízení, takže většinu práv uplatníte přímo v aplikaci. S ostatním pište na adresu výše. Stížnost můžete podat u rakouského úřadu (dsb.gv.at) nebo u úřadu v místě bydliště. Neexistují automatická rozhodnutí ani profilování.

## Změny

Změní-li se něco důležitého, nová verze se objeví zde i v aplikaci s novým datem.
