# Integritetspolicy

För appen Peak & Pedal på Android och iPhone. Version av den 31 december 2026. Översättning; den tyska versionen är bindande.

## I korthet

Peak & Pedal har inget konto, ingen reklam och inga statistiktjänster. Turer, rutter, bilder, puls och inställningar finns bara på din enhet. Utgivaren får inget av detta.

## Ansvarig

{{NAME}}  
{{STRASSE}}  
{{ORT}}, {{LAND}}  
{{EMAIL}}

## Position

Appen använder din exakta position för att visa dig på kartan, spela in turer, navigera och visa dina koordinater i ett nödläge. Under en tur sker det också i bakgrunden och med låst skärm, med en synlig avisering. Utan en pågående tur finns ingen åtkomst i bakgrunden. Inspelningen stannar på enheten. Är iCloud-säkerhetskopiering på sparar Apple även appens data där. På Android är automatisk säkerhetskopiering avstängd för den här appen.

## Bilder och kamera

Du tar bilder eller väljer dem en och en från galleriet. Appen läser tid och plats ur bilden för att placera den på rutten och sparar en förminskad kopia.

## Hälsodata

Om du ansluter Apple Hälsa eller Health Connect läser appen puls, träningspass och deras avstånd. Den visar dem i dina turer, lämnar dem inte vidare, säljer dem inte och använder dem inte för reklam. Den skriver inget tillbaka. Du kan när som helst dra tillbaka åtkomsten i telefonens inställningar. Pulsen följer bara med i en delad fil om du slår på det. Din säkerhetskopia innehåller den.

## Kontakter och samtal

Nödkontakter skriver du in själv. Appen läser inte din adressbok. Samtal och sms öppnas i telefonens egna appar och bara du skickar dem.

## Det här går över internet

Vissa funktioner frågar servrar som drivs av andra. De ser din IP-adress och det område eller den punkt det gäller, men inte ditt namn, dina turer eller hälsodata.

- Karta: OpenFreeMap (kartområde)
- Terräng och höjder: Mapterhorn (kartområde)
- Flygbild, när den är på eller för 3D-vyn av en topp eller utsiktspunkt utan bild: basemap.at, Provincia autonoma di Bolzano – Alto Adige, swisstopo, ČÚZK, GURS, Bayerische Vermessungsverwaltung, LGL, HVBG, GeoSN, LVermGeo, LGLN, IGN France, IGN España, USGS eller EOX, beroende på land (kartområde)
- Officiell karta, när den är på, beroende på land: BEV, swisstopo, BKG, Bayerische Vermessungsverwaltung, IGN France, IGN España, Kartverket, ČÚZK, USGS eller Natural Resources Canada (kartutsnitt)
- Stugor, vatten, leder: Overpass-servrar med data från OpenStreetMap (kartområde)
- Rutter: BRouter (start, mål och punkterna däremellan)
- Väder: Open-Meteo (koordinaterna för en plats)
- Lavinfara: SLF, lawinen.report eller lawinen-warnung.eu, när du öppnar en plats eller rutt i bergen i Schweiz, Liechtenstein, västra Österrike, Kärnten, Sydtyrolen eller Trentino (inga koordinater)
- Lavinfara i Norge: varsom.no från den norska myndigheten NVE (koordinater avrundade till ungefär en kilometer)
- Lavinfara i Frankrike, bergsväder i Spanien samt officiell karta och flygbild i Finland och Danmark: Météo-France, AEMET, Maanmittauslaitos och Klimadatastyrelsen via utgivarens mellanhand hos Cloudflare. Tjänsterna får bara veta bergsmassivets nummer eller kartutsnittet, inte din IP-adress och inget om din enhet
- Officiella vädervarningar i Österrike, Tyskland, USA och Kanada: GeoSphere Austria, Deutscher Wetterdienst, National Weather Service och Environment and Climate Change Canada (koordinater avrundade till ungefär en kilometer)
- Officiella vädervarningar i Norge: appen hämtar listan från den norska vädertjänsten MET Norway för hela landet via utgivarens mellanhand hos Cloudflare. Din plats skickas inte med
- Officiella vädervarningar i övriga europeiska länder: på samma sätt från det europeiska nätverket EUMETNET – MeteoAlarm. Inte heller här skickas din plats med
- Stugor och campingplatser i Nya Zeeland: Department of Conservation via ArcGIS Online från Esri (koordinaterna för platsen du öppnar)
- Stugor och vindskydd i Alperna och Pyrenéerna: refuges.info (omgivningen kring platsen du öppnar)
- Kontrollerade leder på Irland: Sport Ireland via ArcGIS från Esri (kartutsnitt, endast på Irland)
- Fler officiella leder i Sverige, i Skottland och i nationalparken Écrins: från appens webbplats på GitHub Pages (kartutsnitt i steg om en grad)
- Sökning: Photon från komoot (söktext och kartans mitt)
- Bilder på platser: Wikimedia Commons, Wikidata, Wikipedia och Panoramax (namn eller koordinater för platsen du öppnar). Finns ingen bild där och platsen har en egen webbplats hämtar appen förhandsbilden därifrån; den webbplatsen ser då din IP-adress. Hittar appen inget där heller frågar den Mapillary, en tjänst från Meta Platforms Ireland, via en mellanhand som utgivaren har hos Cloudflare. Meta får bara platsens koordinater, inte din IP-adress och inget om din enhet. Cloudflare behandlar din IP-adress på uppdrag av utgivaren för att leverera svaret och begränsa missbruk. Mellanhanden sparar och loggar inget. Först när du trycker på bildkällan öppnas mapillary.com i webbläsaren, där Meta ser dig som vilken besökare som helst Sparar du en rutt med bilder för användning utan nät frågar appen samma bildtjänster om stugor, toppar och markerade platser längs rutten. Platsernas egna webbplatser frågar den inte.

De som driver servrarna ansvarar själva för sina loggar. Vissa använder världsomspännande nätverk, så din IP-adress kan också behandlas utanför EU. Vill du undvika det sparar du området i förväg och använder flygplansläge.

## Strava

Bara om du ansluter Strava med din egen API-åtkomst utbyter appen turer direkt mellan din enhet och Strava. Åtkomstuppgifterna stannar på enheten och finns inte i säkerhetskopian.

## Delning och säkerhetskopia

En rutt, bild eller säkerhetskopia lämnar enheten bara när du delar den. De första och sista 500 metrarna kan utelämnas; det är påslaget som standard när spåret är tillräckligt långt. Säkerhetskopian är krypterad med lösenordet som du väljer vid exporten (AES-256). Vi känner inte till det och kan inte återställa det.

## Rättslig grund

- Position, bilder och kartor: för att utföra den funktion du begär (GDPR art. 6.1 b)
- Hälsodata: ditt uttryckliga samtycke, som alltid kan återkallas (GDPR art. 9.2 a)
- E-post till utgivaren: berättigat intresse av att svara dig (GDPR art. 6.1 f). Den raderas när ärendet är klart, om det inte finns en skyldighet att spara den.

## App Store och Google Play

Apple och Google behandlar egna uppgifter vid nedladdning enligt sina egna regler. Utgivaren ser bara sammanlagda siffror och, om du tillåter det, kraschrapporter.

Webbplatsen och Android-appen för direkt nedladdning ligger hos GitHub (USA), som då ser och sparar din IP-adress.

## Lagring och radering

Allt sparas tills du raderar det: {{t:tab.more}}, {{t:data.title}}, {{t:data.wipe}}. Att avinstallera appen har samma verkan. Det finns inget konto att radera.

## Barn

Appen riktar sig inte till barn under 14 år och samlar inte in uppgifter om dem.

## Dina rättigheter

GDPR ger dig rätt till tillgång, rättelse, radering, begränsning, dataportabilitet och invändning. Eftersom uppgifterna finns på din enhet gör du det mesta i själva appen. För resten räcker ett e-postmeddelande till adressen ovan. Du kan klaga hos den österrikiska myndigheten (dsb.gv.at) eller hos Integritetsskyddsmyndigheten där du bor. Det finns inga automatiserade beslut eller profiler.

## Ändringar

Om något viktigt ändras finns den nya versionen här och i appen, med nytt datum.
