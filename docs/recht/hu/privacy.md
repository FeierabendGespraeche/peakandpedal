# Adatvédelmi tájékoztató

A Peak & Pedal alkalmazáshoz Androidon és iPhone-on. 2026. december 31-i változat. Fordítás; a német szöveg az irányadó.

## Röviden

A Peak & Pedal alkalmazásban nincs fiók, reklám vagy statisztikai eszköz. A túrák, útvonalak, fényképek, a pulzus és a beállítások csak az eszközödön vannak. A kiadó ebből semmit nem kap.

## Adatkezelő

{{NAME}}  
{{STRASSE}}  
{{ORT}}, {{LAND}}  
{{EMAIL}}

## Helymeghatározás

Az alkalmazás a pontos helyzetedet használja, hogy megmutasson a térképen, rögzítse a túrákat, navigáljon, és vészhelyzetben kiírja a koordinátákat. Túra közben ez a háttérben és zárolt képernyővel is fut, látható jelzéssel. Futó túra nélkül nincs háttérbeli hozzáférés. A felvétel az eszközön marad. Ha be van kapcsolva az iCloud-mentés, az Apple abba az alkalmazás adatait is elmenti. Androidon az automatikus mentés ennél az alkalmazásnál ki van kapcsolva.

## Fényképek és kamera

Fényképet készítesz, vagy egyenként választasz a galériából. Az alkalmazás kiolvassa a kép idejét és helyét, hogy az útvonalra tegye, és kicsinyített másolatot ment.

## Egészségügyi adatok

Ha csatlakoztatod az Apple Egészség vagy a Health Connect alkalmazást, az alkalmazás olvassa a pulzust, az edzéseket és azok távolságát. Megjeleníti őket a túráidban, nem adja tovább, nem adja el és nem használja reklámra. Oda semmit nem ír. A hozzáférést bármikor visszavonhatod a telefon beállításaiban. A pulzus csak akkor kerül megosztott fájlba, ha bekapcsolod; a biztonsági mentésed tartalmazza.

## Kapcsolatok és hívások

A vészhelyzeti kapcsolatokat te írod be. Az alkalmazás nem olvassa a névjegyeidet. A hívások és SMS-ek a telefon alkalmazásaiban nyílnak meg, és csak te küldöd el őket.

## Mi megy át az interneten

Egyes funkciók mások kiszolgálóit kérdezik. Ezek látják az IP-címedet és az adott területet vagy pontot, de a nevedet, a rögzített túráidat és az egészségügyi adataidat nem.

- Térkép: OpenFreeMap (látható terület)
- Domborzat és magasság: Mapterhorn (látható terület)
- Légi felvétel, ha be van kapcsolva, vagy fénykép nélküli csúcs vagy kilátó 3D nézetéhez: országtól függően basemap.at, Provincia autonoma di Bolzano – Alto Adige, swisstopo, ČÚZK, GURS, Bayerische Vermessungsverwaltung, LGL, HVBG, GeoSN, LVermGeo, LGLN, IGN France, IGN España, USGS vagy EOX (látható terület)
- Hivatalos térkép, ha be van kapcsolva, országtól függően: BEV, swisstopo, BKG, Bayerische Vermessungsverwaltung, IGN France, IGN España, Kartverket, ČÚZK, USGS vagy Natural Resources Canada (térképrészlet)
- Menedékházak, víz, utak: Overpass-kiszolgálók az OpenStreetMap adataival (látható terület)
- Útvonalak: BRouter (indulás, cél és köztes pontok)
- Időjárás: Open-Meteo (egy hely koordinátái)
- Lavinaveszély: SLF, lawinen.report vagy lawinen-warnung.eu, amikor Svájc, Liechtenstein, Nyugat-Ausztria, Karintia, Dél-Tirol vagy Trentino hegyeiben nyitsz meg egy helyet vagy útvonalat (koordináták nélkül)
- Lavinaveszély Norvégiában: a norvég NVE hatóság varsom.no szolgáltatása (nagyjából egy kilométerre kerekített koordináták)
- Lavinaveszély Franciaországban, hegyi időjárás Spanyolországban, valamint hivatalos térkép és légi felvétel Finnországban és Dániában: Météo-France, AEMET, Maanmittauslaitos és Klimadatastyrelsen a kiadó Cloudflare-nél futó közvetítőjén keresztül. A szolgáltatások csak a hegytömb számát vagy a térképrészletet tudják meg, az IP-címedet és a készülékedről semmit
- Hivatalos időjárási riasztások Ausztriában, Németországban, az USA-ban és Kanadában: GeoSphere Austria, Deutscher Wetterdienst, National Weather Service és Environment and Climate Change Canada (nagyjából egy kilométerre kerekített koordináták)
- Hivatalos időjárási riasztások Norvégiában: az alkalmazás a norvég MET Norway szolgálat egész országra szóló listáját tölti le a kiadó Cloudflare-nél futó közvetítőjén keresztül. A helyedet nem továbbítja
- Hivatalos időjárási riasztások a többi európai országban: ugyanezen az úton az európai EUMETNET – MeteoAlarm hálózatból. A helyedet itt sem továbbítja
- Házak és kempingek Új-Zélandon: Department of Conservation az Esri ArcGIS Online szolgáltatásán keresztül (a megnyitott hely koordinátái)
- Házak és menedékek az Alpokban és a Pireneusokban: refuges.info (a megnyitott hely környéke)
- Ellenőrzött útvonalak Írországban: Sport Ireland az Esri ArcGIS szolgáltatásán keresztül (térképrészlet, csak Írországban)
- További hivatalos útvonalak Svédországban, Skóciában és az Écrins Nemzeti Parkban: az alkalmazás GitHub Pages webhelyéről (térképrészlet egyfokos lépésekben)
- Keresés: a komoot Photon szolgáltatása (szöveg és a térkép közepe)
- Helyek fényképei: Wikimedia Commons, Wikidata, Wikipedia és Panoramax (a megnyitott hely neve vagy koordinátái). Ha ott nincs kép, de a helynek van saját honlapja, az alkalmazás annak előnézeti képét tölti be; ekkor a honlap látja az IP-címedet. Ha így sem talál semmit, az alkalmazás a Mapillaryt, a Meta Platforms Ireland szolgáltatását kérdezi a kiadó Cloudflare-nél futó közvetítőjén keresztül. A Meta csak a hely koordinátáit tudja meg, az IP-címedet és a készülékedről semmit. A Cloudflare a kiadó megbízásából kezeli az IP-címedet, hogy kézbesítse a választ és korlátozza a visszaéléseket. A közvetítő semmit nem tárol és nem naplóz. Csak ha a képaláírásra koppintasz, nyílik meg a mapillary.com a böngészőben, ahol a Meta úgy lát, mint bármely látogatót Ha egy útvonalat fényképekkel együtt offline mentesz, az alkalmazás ugyanezeket a képszolgáltatásokat kérdezi az útvonal menti menedékházakról, csúcsokról és megjelölt helyekről. A helyek honlapját ilyenkor nem kérdezi.

A naplóikért e kiszolgálók üzemeltetői felelnek. Néhányan világméretű hálózatot használnak, így az IP-címedet az EU-n kívül is kezelhetik. Ha ezt el akarod kerülni, mentsd el előre a területet, és használd a repülőgép üzemmódot.

## Strava

Csak ha saját API-hozzáféréssel csatlakoztatod a Stravát, cserél az alkalmazás túrákat közvetlenül az eszközöd és a Strava között. A hozzáférési adatok az eszközön maradnak, és nincsenek a mentésben.

## Megosztás és mentés

Útvonal, kép vagy mentés csak akkor hagyja el az eszközt, ha megosztod. Az első és az utolsó 500 méter kihagyható; elég hosszú nyomvonalnál ez eleve be van kapcsolva. A mentést az exportáláskor választott jelszó titkosítja (AES-256). A jelszót nem ismerjük, és nem tudjuk visszaállítani.

## Jogalapok

- Helyzet, fényképek és térképek: a kért funkció teljesítése (GDPR 6. cikk (1) b)
- Egészségügyi adatok: kifejezett hozzájárulásod, bármikor visszavonható (GDPR 9. cikk (2) a)
- E-mailek a kiadónak: jogos érdek, hogy válaszoljon (GDPR 6. cikk (1) f). Elintézés után törli őket, hacsak nincs megőrzési kötelezettség.

## App Store és Google Play

Az Apple és a Google a letöltéskor saját adatokat kezel, saját szabályai szerint. A kiadó csak összesített számokat lát, és ha engedélyezted, összeomlási jelentéseket.

A weboldal és a közvetlenül letölthető androidos alkalmazás a GitHubon (USA) található, amely ekkor látja és tárolja az IP-címedet.

## Megőrzés és törlés

Minden megmarad, amíg nem törlöd: {{t:tab.more}}, {{t:data.title}}, {{t:data.wipe}}. Az alkalmazás eltávolítása ugyanezt teszi. Törlendő fiók nincs.

## Gyermekek

Az alkalmazás nem 14 év alatti gyermekeknek szól, és nem gyűjt róluk adatot.

## Jogaid

A GDPR hozzáférést, helyesbítést, törlést, korlátozást, adathordozhatóságot és tiltakozást biztosít. Mivel az adatok az eszközödön vannak, a legtöbb jogodat magában az alkalmazásban gyakorolhatod. A többihez írj a fenti címre. Panaszt az osztrák hatóságnál (dsb.gv.at) vagy a lakóhelyed szerintinél tehetsz. Nincs automatikus döntés vagy profilalkotás.

## Változások

Ha valami fontos változik, az új változat itt és az alkalmazásban jelenik meg, új dátummal.
