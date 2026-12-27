// Alle Quellen der Nachrichten-App. Neue Zeitung: eine Zeile ergänzen, fertig.
// [Name, Land, Art, Sprache, { Rubrik: RSS-Adresse }]
// Art: zeitung | zeitschrift | sender | sport     Rubrik "auto": wird aus dem Text erkannt
// Land "auto": wird aus dem Text erkannt, Meldungen über andere Länder fallen weg
//
// Nicht aufgenommen: russische Staatsmedien (RT, Sputnik, RIA, Iswestija, Rossijskaja Gaseta …),
// deren Verbreitung in der EU verboten ist. Russland läuft über unabhängige Medien.

const google = suche => `https://news.google.com/rss/search?q=${encodeURIComponent(suche + ' when:1d')}&hl=de&gl=DE&ceid=DE:de`;

export const QUELLEN = [
  // Emsland
  ['NOZ Emsland', 'emsland', 'zeitung', 'de', { auto: 'https://www.noz.de/lokales/emsland/rss', Panorama: 'https://www.noz.de/lokales/rss' }],
  ['NDR Emsland', 'emsland', 'sender', 'de', { auto: 'https://www.ndr.de/nachrichten/niedersachsen/osnabrueck_emsland/index-rss.xml' }],
  ['Polizei Emsland', 'emsland', 'sender', 'de', { Panorama: 'https://www.presseportal.de/rss/dienststelle_104234.rss2' }],
  ['Presseschau Emsland', 'emsland', 'zeitung', 'de', { auto: google('Emsland OR Meppen OR Papenburg OR "Lingen (Ems)"'), Sport: google('"SV Meppen" OR "HSG Nordhorn-Lingen"'), Wirtschaft: google('Emsland Wirtschaft OR "Meyer Werft"') }],

  // Deutschland
  ['tagesschau', 'deutschland', 'sender', 'de', { Politik: 'https://www.tagesschau.de/inland/index~rss2.xml', Wirtschaft: 'https://www.tagesschau.de/wirtschaft/index~rss2.xml', Wissen: 'https://www.tagesschau.de/wissen/index~rss2.xml' }],
  ['tagesschau Ausland', 'auto', 'sender', 'de', { Politik: 'https://www.tagesschau.de/ausland/index~rss2.xml' }],
  ['DIE ZEIT', 'deutschland', 'zeitung', 'de', { Politik: 'https://newsfeed.zeit.de/politik/deutschland/index', Wirtschaft: 'https://newsfeed.zeit.de/wirtschaft/index', Kultur: 'https://newsfeed.zeit.de/kultur/index', Wissen: 'https://newsfeed.zeit.de/wissen/index', Sport: 'https://newsfeed.zeit.de/sport/index' }],
  ['FAZ', 'deutschland', 'zeitung', 'de', { Politik: 'https://www.faz.net/rss/aktuell/politik/inland/', Wirtschaft: 'https://www.faz.net/rss/aktuell/wirtschaft/', Kultur: 'https://www.faz.net/rss/aktuell/feuilleton/', Panorama: 'https://www.faz.net/rss/aktuell/gesellschaft/', Sport: 'https://www.faz.net/rss/aktuell/sport/' }],
  ['Süddeutsche Zeitung', 'deutschland', 'zeitung', 'de', { Politik: 'https://rss.sueddeutsche.de/rss/Politik', Wirtschaft: 'https://rss.sueddeutsche.de/rss/Wirtschaft', Kultur: 'https://rss.sueddeutsche.de/rss/Kultur', Panorama: 'https://rss.sueddeutsche.de/rss/Panorama', Sport: 'https://rss.sueddeutsche.de/rss/Sport' }],
  ['WELT', 'deutschland', 'zeitung', 'de', { Politik: 'https://www.welt.de/feeds/section/politik/deutschland.rss', Wirtschaft: 'https://www.welt.de/feeds/section/wirtschaft.rss', Kultur: 'https://www.welt.de/feeds/section/kultur.rss', Panorama: 'https://www.welt.de/feeds/section/vermischtes.rss', Sport: 'https://www.welt.de/feeds/section/sport.rss' }],
  ['DER SPIEGEL', 'deutschland', 'zeitschrift', 'de', { Politik: 'https://www.spiegel.de/politik/deutschland/index.rss', Wirtschaft: 'https://www.spiegel.de/wirtschaft/index.rss', Kultur: 'https://www.spiegel.de/kultur/index.rss', Wissen: 'https://www.spiegel.de/wissenschaft/index.rss', Panorama: 'https://www.spiegel.de/panorama/index.rss', Sport: 'https://www.spiegel.de/sport/index.rss' }],
  ['stern', 'deutschland', 'zeitschrift', 'de', { auto: 'https://www.stern.de/feed/standard/alle-nachrichten/' }],
  ['Spektrum der Wissenschaft', 'deutschland', 'zeitschrift', 'de', { Wissen: 'https://www.spektrum.de/alias/rss/spektrum-de-rss-feed/996406' }],
  ['Sportschau', 'deutschland', 'sport', 'de', { Sport: 'https://www.sportschau.de/index~rss2.xml' }],
  ['kicker', 'deutschland', 'sport', 'de', { Sport: 'https://newsfeed.kicker.de/news/aktuell' }],

  // Russland
  ['Meduza', 'russland', 'zeitung', 'en', { auto: 'https://meduza.io/rss/en/all' }],
  ['The Moscow Times', 'russland', 'zeitung', 'en', { auto: 'https://www.themoscowtimes.com/rss/news', Kultur: 'https://www.themoscowtimes.com/rss/arts-and-life' }],
  ['Nowaja Gaseta Europa', 'russland', 'zeitung', 'en', { auto: 'https://novayagazeta.eu/feed/rss/en' }],
  ['The Insider', 'russland', 'zeitschrift', 'en', { auto: 'https://theins.ru/en/feed' }],
  ['Presseschau Russland', 'russland', 'zeitung', 'de', { auto: google('Russland OR Moskau OR Kreml'), Sport: google('Russland Sport') }],

  // Indien
  ['The Hindu', 'indien', 'zeitung', 'en', { Politik: 'https://www.thehindu.com/news/national/feeder/default.rss', Wirtschaft: 'https://www.thehindu.com/business/feeder/default.rss', Kultur: 'https://www.thehindu.com/entertainment/feeder/default.rss', Wissen: 'https://www.thehindu.com/sci-tech/feeder/default.rss', Sport: 'https://www.thehindu.com/sport/feeder/default.rss' }],
  ['Times of India', 'indien', 'zeitung', 'en', { auto: 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms', Sport: 'https://timesofindia.indiatimes.com/rssfeeds/4719148.cms' }],
  ['Indian Express', 'indien', 'zeitung', 'en', { auto: 'https://indianexpress.com/section/india/feed/', Sport: 'https://indianexpress.com/section/sports/feed/' }],
  ['Frontline', 'indien', 'zeitschrift', 'en', { auto: 'https://frontline.thehindu.com/feeder/default.rss' }],
  ['India Today', 'indien', 'zeitschrift', 'en', { auto: 'https://www.indiatoday.in/rss/1206578' }],
  ['Presseschau Indien', 'indien', 'zeitung', 'de', { auto: google('Indien') }],

  // Südkorea
  ['Yonhap', 'suedkorea', 'sender', 'de', { auto: 'https://de.yna.co.kr/RSS/news.xml' }],
  ['Yonhap Englisch', 'suedkorea', 'sender', 'en', { Politik: 'https://en.yna.co.kr/RSS/national.xml', Wirtschaft: 'https://en.yna.co.kr/RSS/economy.xml', Kultur: 'https://en.yna.co.kr/RSS/culture.xml', Sport: 'https://en.yna.co.kr/RSS/sports.xml' }],
  ['Korea Herald', 'suedkorea', 'zeitung', 'en', { Politik: 'https://www.koreaherald.com/rss/kh_National', Wirtschaft: 'https://www.koreaherald.com/rss/kh_Business', Kultur: 'https://www.koreaherald.com/rss/kh_LifenCulture', Sport: 'https://www.koreaherald.com/rss/kh_Sports' }],
  ['Korea Times', 'suedkorea', 'zeitung', 'en', { auto: 'https://www.koreatimes.co.kr/www/rss/rss.xml', Politik: 'https://www.koreatimes.co.kr/www/rss/nation.xml' }],
  ['Hankyoreh', 'suedkorea', 'zeitung', 'en', { auto: 'https://english.hani.co.kr/rss/' }],
  ['JoongAng Daily', 'suedkorea', 'zeitung', 'en', { auto: 'https://koreajoongangdaily.joins.com/xmls/joins' }],
  ['Presseschau Südkorea', 'suedkorea', 'zeitung', 'de', { auto: google('Südkorea OR Seoul') }],

  // China
  ['South China Morning Post', 'china', 'zeitung', 'en', { Politik: 'https://www.scmp.com/rss/4/feed', Wirtschaft: 'https://www.scmp.com/rss/92/feed', Kultur: 'https://www.scmp.com/rss/94/feed', Sport: 'https://www.scmp.com/rss/95/feed' }],
  ['China Daily', 'china', 'zeitung', 'en', { Politik: 'https://www.chinadaily.com.cn/rss/china_rss.xml', Wirtschaft: 'https://www.chinadaily.com.cn/rss/bizchina_rss.xml', Kultur: 'https://www.chinadaily.com.cn/rss/culture_rss.xml', Sport: 'https://www.chinadaily.com.cn/rss/sports_rss.xml' }, 'staatlich'],
  ['Global Times', 'china', 'zeitung', 'en', { auto: 'https://www.globaltimes.cn/rss/outbrain.xml' }, 'staatlich'],
  ['Hong Kong Free Press', 'china', 'zeitung', 'en', { auto: 'https://hongkongfp.com/feed/' }],
  ['Sixth Tone', 'china', 'zeitschrift', 'en', { auto: 'https://www.sixthtone.com/rss' }, 'staatlich'],
  ['The Diplomat', 'china', 'zeitschrift', 'en', { Politik: 'https://thediplomat.com/regions/east-asia/feed/' }],
  ['Presseschau China', 'china', 'zeitung', 'de', { auto: google('China OR Peking') }],

  // USA
  ['New York Times', 'usa', 'zeitung', 'en', { Politik: 'https://rss.nytimes.com/services/xml/rss/nyt/US.xml', Wirtschaft: 'https://rss.nytimes.com/services/xml/rss/nyt/Business.xml', Kultur: 'https://rss.nytimes.com/services/xml/rss/nyt/Arts.xml', Wissen: 'https://rss.nytimes.com/services/xml/rss/nyt/Science.xml', Sport: 'https://rss.nytimes.com/services/xml/rss/nyt/Sports.xml' }],
  ['Washington Post', 'usa', 'zeitung', 'en', { Politik: 'https://feeds.washingtonpost.com/rss/national' }],
  ['Los Angeles Times', 'usa', 'zeitung', 'en', { auto: 'https://www.latimes.com/world-nation/rss2.0.xml', Sport: 'https://www.latimes.com/sports/rss2.0.xml' }],
  ['NPR', 'usa', 'sender', 'en', { auto: 'https://feeds.npr.org/1003/rss.xml' }],
  ['TIME', 'usa', 'zeitschrift', 'en', { auto: 'https://time.com/feed/' }],
  ['The Atlantic', 'usa', 'zeitschrift', 'en', { auto: 'https://www.theatlantic.com/feed/all/' }],
  ['The New Yorker', 'usa', 'zeitschrift', 'en', { auto: 'https://www.newyorker.com/feed/news' }],
  ['ESPN', 'usa', 'sport', 'en', { Sport: 'https://www.espn.com/espn/rss/news' }],
  ['Presseschau USA', 'usa', 'zeitung', 'de', { auto: google('USA OR Washington OR "Weißes Haus"') }],
].map(([name, land, art, sprache, feeds, hinweis]) => ({ name, land, art, sprache, feeds, hinweis }));

// Videos: öffentlich-rechtliche Mediatheken über MediathekViewWeb (Titel, Dauer und Videodatei, alles deutsch)
export const VIDEO_THEMEN = ['tagesschau', 'tagesschau in 100 Sekunden', 'tagesschau24', 'tagesthemen', 'heute', 'heute journal', 'ZDFheute', 'heute Xpress', 'Hallo Niedersachsen', 'NDR Info', 'Niedersachsen 18.00', 'Morgenmagazin', 'Mittagsmagazin', 'DW Nachrichten', 'ARTE Journal', 'Weltspiegel', 'Europamagazin', 'Brisant'];
export const VIDEO_SPORT = ['Sportschau', 'sportstudio', 'ZDF SPORTreportage', 'Sport', 'Wintersport', 'Sportclub', 'Fußball'];
export const VIDEO_SUCHE = { emsland: ['Emsland', 'Meppen', 'Papenburg', 'Lingen', 'Meyer Werft'], russland: ['Russland', 'Putin', 'Moskau'], indien: ['Indien', 'Modi'], suedkorea: ['Südkorea', 'Seoul'], china: ['China', 'Peking'], usa: ['USA', 'Trump', 'Washington'] };
