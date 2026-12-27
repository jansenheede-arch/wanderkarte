'use strict';
/* Zeichentrickfilm zum Erzählten: Zu jedem Satz erscheinen passende Figuren in passender Landschaft.
   Figuren: [Suchmuster, Bild, Bewegung, Landschaft?]. Bilder liegen in bilder/film/ (build/film.mjs holt sie). */
const FIGUREN = [
  // Dinosaurier und Urzeit
  [/Raubsaurier|Tyrannosaurus|Raptor|raptor|Raubtier.*(Dino|Zeit)|Spino|Megalo|Concavenator|Scipionyx|Ichthyovenator|Suchomimus|Alpkarakush|Majungasaurus|Rajasaurus|Cryolopho|Timurlengia|Smok|Mbiresaurus|Staurikosaurus/, 't-rex', 'lauf', 'urzeit'],
  [/Mosasaur|Meeressaurier|Fischsaurier|Predator|Fischjäger/, 'crocodile', 'schwimm', 'unterwasser'],
  [/Flugsaurier|Hatzego|Sordes|Arambourg/, 'flugsaurier', 'flieg', 'urzeit'],
  [/Dino(?!saurierei|saurierneste|s? ausgestorben)|[a-z]saurus|Langhals|Triceratops|Pflanzenfresser|Issi\b|Saurier/, 'sauropod', 'lauf', 'urzeit'],
  [/ Eier\b|eier\b|Nester|Ei steckten|im Ei\b/, 'nest-with-eggs', 'steh'],
  [/Mammut|Zwergelefant/, 'mammoth', 'lauf'], [/Dodo/, 'dodo', 'lauf'], [/Fußspur|Fußabdr|Abdruck/, 'paw-prints', 'steh'], [/Knochen|Skelett|Zähne|Zahn\b/, 'bone', 'steh'],
  [/Schädel/, 'skull', 'steh', 'hoehle'], [/versteiner|Ammonit/, 'spiral-shell', 'steh'],
  // Tiere
  [/Löwen?\b/, 'lion', 'lauf', 'savanne'], [/Elefant/, 'elephant', 'lauf', 'savanne'], [/Giraffe/, 'giraffe', 'lauf', 'savanne'], [/Zebra/, 'zebra', 'lauf', 'savanne'], [/Nashör|Nashorn/, 'rhinoceros', 'lauf', 'savanne'], [/Flusspferd/, 'hippopotamus', 'lauf'],
  [/Leopard|Jaguar|Puma|Luchs|Gepard|Ozelot/, 'leopard', 'lauf'], [/Tiger/, 'tiger', 'lauf', 'dschungel'], [/Gorilla/, 'gorilla', 'lauf', 'dschungel'], [/Orang-Utan/, 'orangutan', 'steh', 'dschungel'], [/Affe|Meerkatze|Schimpanse|Lemur|Pavian|Makak|Bonobo|Katta/, 'monkey', 'steh', 'dschungel'],
  [/Faultier/, 'sloth', 'steh', 'dschungel'], [/Panda/, 'panda', 'steh', 'dschungel'], [/Koala/, 'koala', 'steh'], [/Känguru|Wallab|Beuteltier/, 'kangaroo', 'huepf', 'savanne'], [/Eisbär/, 'polar-bear', 'lauf', 'eis'], [/Pinguin/, 'penguin', 'lauf', 'eis'], [/Bär/, 'bear', 'lauf', 'wald'],
  [/Wol(f|ve)|Wölfe|Schakal|Kojote/, 'wolf', 'lauf', 'wald'], [/Fuchs|Füchs/, 'fox', 'lauf', 'wald'], [/Rehe?\b|Hirsch|Antilope|Gazelle|Oryx|Gnu|Gams|Gämse/, 'deer', 'lauf'], [/Elch/, 'moose', 'lauf', 'wald'], [/Rentier/, 'deer', 'lauf', 'eis'], [/Wisent|Bison|Yak/, 'bison', 'lauf'],
  [/Wildschwein/, 'boar', 'lauf', 'wald'], [/Schwein\b|Schweine\b/, 'pig', 'lauf'], [/Büffel/, 'water-buffalo', 'lauf'], [/Stier|Rinder|Ochse/, 'ox', 'lauf', 'wiese'], [/Kühe|\bKuh\b/, 'cow', 'lauf', 'wiese'], [/Schafe?n?\b|Hirte/, 'ewe', 'lauf', 'wiese'], [/Ziege|Steinböck|Steinbock/, 'goat', 'lauf', 'berge'],
  [/Lama|Alpaka|Vikunja|Guanako/, 'llama', 'lauf', 'berge'], [/Kamel(?!lie)|Dromedar/, 'camel', 'lauf', 'wueste'], [/Pferd|Reiter|\breit|Ponys?\b|Lipizzaner/, 'horse', 'lauf', 'wiese'], [/Esel/, 'donkey', 'lauf'], [/Hunde?n?\b|[a-z]hunde?\b/, 'dog', 'lauf'], [/Katze|katze/, 'cat', 'lauf'], [/Hase|Kaninchen|Murmeltier/, 'rabbit', 'huepf', 'wiese'], [/Biber/, 'beaver', 'lauf'], [/Igel|Tenrek/, 'hedgehog', 'lauf'], [/Otter/, 'otter', 'schwimm'], [/Ratte|Maus|Agut/, 'rat', 'lauf'], [/Fledermaus|Fledermäuse|Flughund/, 'bat', 'flieg', 'nacht'], [/Eichhörn/, 'chipmunk', 'huepf', 'wald'], [/Dachs|Maulwurf/, 'badger', 'lauf'],
  [/Krokodil|Alligator|Kaiman/, 'crocodile', 'lauf', 'meer'], [/Schildkröt/, 'turtle', 'schwimm', 'unterwasser'], [/Schlange|Titanoboa|Anakonda/, 'snake', 'lauf', 'dschungel'], [/Eidechse|Leguan|Komodo|Waran|Chamäleon|Gecko/, 'lizard', 'lauf'], [/Fr[oö]sch|frösche/, 'frog', 'huepf'], [/Drache/, 'dragon-face', 'flieg'],
  [/Walhai|Hai\b|Haie/, 'shark', 'schwimm', 'unterwasser'], [/\bWale?n?\b|wale?\b|Urwal/, 'spouting-whale', 'schwimm', 'meer'], [/Delfin/, 'dolphin', 'springen', 'meer'], [/Robbe|Seekuh|Seekühe|Seelöwe|Seehund/, 'seal', 'schwimm', 'meer'], [/Korallen|Riff/, 'coral', 'steh', 'unterwasser'], [/Tintenfisch|Krake|Oktopus/, 'octopus', 'schwimm', 'unterwasser'], [/Krabbe|Krebs|Hummer|Languste/, 'crab', 'lauf', 'strand'], [/Garnele|Shrimp/, 'shrimp', 'steh'], [/Lachs|Fischer|angel/, 'fishing-pole', 'steh', 'meer'], [/bunte Fische|Fische schw/, 'tropical-fish', 'schwimm', 'unterwasser'], [/Muschel|Auster/, 'oyster', 'steh'],
  [/Adler|Falke|Kondor|Geier|Habicht|Fregatt/, 'eagle', 'flieg', 'berge'], [/Papagei(?!taucher)|\bAra\b|Aras|Sittich|Kakadu/, 'parrot', 'flieg', 'dschungel'], [/Papageitaucher|Möwe|Tölpel|Albatros/, 'bird', 'flieg', 'meer'], [/Flamingo|Ibis/, 'flamingo', 'steh', 'strand'], [/Schwan|Schwäne/, 'swan', 'flieg'], [/Eule/, 'owl', 'flieg', 'nacht'], [/Pfau/, 'peacock', 'lauf'], [/Tauben?\b/, 'dove', 'flieg'], [/Strauß|\bMoa\b|Elefantenvogel|Emus?\b|Nandu|Kiwi\b/, 'feather', 'fall'], [/Hahn|Huhn|Hühner/, 'rooster', 'lauf'], [/Enten?\b/, 'duck', 'schwimm'], [/Storch|störche|Störche|Reiher|Kranich|Pelikan|Schuhschnabel|Kolibri|Quetzal|Vogel|Vögel|vogel|vögel|Archaeopteryx|Tukan/, 'bird', 'flieg'],
  [/Schmetterling/, 'butterfly', 'flieg', 'wiese'], [/Biene|Honig/, 'honeybee', 'flieg', 'wiese'], [/Ameise/, 'ant', 'lauf'], [/Käfer/, 'lady-beetle', 'lauf'], [/Mücke/, 'mosquito', 'flieg'], [/Spinne/, 'spider', 'lauf'], [/Skorpion/, 'scorpion', 'lauf', 'wueste'],
  // Essen und Trinken
  [/Pizza/, 'pizza', 'steh', 'tisch'], [/Nudeln|Spaghetti|Pasta/, 'spaghetti', 'steh', 'tisch'], [/Sushi/, 'sushi', 'steh', 'tisch'], [/Reis\b|Reisgericht|Klebreis/, 'cooked-rice', 'steh', 'tisch'], [/Curry/, 'curry-rice', 'steh', 'tisch'], [/Suppe|suppe/, 'steaming-bowl', 'steh', 'tisch'], [/Eintopf|Brei\b|brei\b|Fondue|Couscous|Topf|Kloß|Klöße|klöße/, 'pot-of-food', 'steh', 'tisch'], [/Teigtasche|Dumpling|Ravioli|Mantu|Knödel/, 'dumpling', 'steh', 'tisch'], [/Fladenbrot|Fladen/, 'flatbread', 'steh', 'tisch'], [/Brot\b|Brötchen/, 'bread', 'steh', 'tisch'], [/Brezel/, 'pretzel', 'steh', 'tisch'], [/Croissant/, 'croissant', 'steh', 'tisch'],
  [/Käse|käse/, 'cheese-wedge', 'steh', 'tisch'], [/Pommes/, 'french-fries', 'steh', 'tisch'], [/Waffel/, 'waffle', 'steh', 'tisch'], [/Pfannkuchen|Crêpe/, 'pancakes', 'steh', 'tisch'], [/Hähnchen|Hühnchen/, 'poultry-leg', 'steh', 'tisch'], [/Fleisch|fleisch|Lamm|Braten|gegrillt|Schnitzel|Steak|Asado/, 'meat-on-bone', 'steh', 'tisch'], [/Speck|Wurst|Würst/, 'hot-dog', 'steh', 'tisch'], [/Taco/, 'taco', 'steh', 'tisch'], [/Burrito|gerollt|Wrap/, 'burrito', 'steh', 'tisch'], [/Hamburger|Burger/, 'hamburger', 'steh', 'tisch'], [/Salat/, 'green-salad', 'steh', 'tisch'], [/Bohnen|Linsen|Erbsen/, 'beans', 'steh', 'tisch'], [/Mais/, 'ear-of-corn', 'steh'], [/Kartoffel/, 'potato', 'steh'], [/Süßkartoffel|Maniok|Yams|Taro/, 'roasted-sweet-potato', 'steh'], [/Tomate/, 'tomato', 'steh'], [/Paprika|Chili|scharf/, 'hot-pepper', 'steh'], [/Gemüse|Karotte|Möhre/, 'carrot', 'steh'], [/Kohl\b|Weinblätter|Spinat/, 'leafy-green', 'steh'], [/Pilz/, 'mushroom', 'steh', 'wald'], [/Erdn[uü]ss/, 'peanuts', 'steh'], [/Banane|banane/, 'banana', 'steh'], [/Mango/, 'mango', 'steh'], [/Ananas/, 'pineapple', 'steh'], [/Kokos/, 'coconut', 'steh', 'strand'], [/Orange\b|Orangen/, 'tangerine', 'steh'], [/Zitrone/, 'lemon', 'steh'], [/Apfel|Äpfel/, 'red-apple', 'steh'], [/Traube|Wein\b/, 'grapes', 'steh'], [/Beere|beere/, 'blueberries', 'steh', 'wald'], [/Oliven/, 'olive', 'steh'], [/Avocado/, 'avocado', 'steh'],
  [/Schokolade|Kakao/, 'chocolate-bar', 'steh', 'tisch'], [/Kuchen|Torte|Gebäck|Süßigkeit|süß/, 'shortcake', 'steh', 'tisch'], [/Eis essen|Speiseeis|Eiscreme/, 'ice-cream', 'steh', 'tisch'], [/Kaffee|Tee\b|tee\b/, 'teacup-without-handle', 'steh', 'tisch'], [/Milch|Joghurt/, 'glass-of-milk', 'steh', 'tisch'], [/Fisch\b|Fische\b|fisch\b|Hering|Forelle/, 'fish', 'schwimm'], [/lecker|essen\b|isst man|Essen|Nationalgericht|Gericht\b|Speise/, 'fork-and-knife-with-plate', 'steh', 'tisch'],
  // Orte und Bauwerke
  [/Schl[oö]ss|Burg\b|Burgen|Festung/, 'castle', 'gross', 'wiese'], [/Kirche|Dom\b|Kathedrale|Kloster|Klöster|Kapelle/, 'church', 'gross', 'wiese'], [/Moschee/, 'mosque', 'gross', 'wueste'], [/Synagoge/, 'synagogue', 'gross'], [/Hindu/, 'hindu-temple', 'gross'], [/Pagode/, 'japanese-castle', 'gross'], [/Tempel|Ruine|Säule|Palast|Amphitheater|Kolosseum|Museum|römisch/, 'classical-building', 'gross'], [/Freiheitsstatue/, 'statue-of-liberty', 'gross', 'meer'], [/Statue|Moai|Steink[oö]pf/, 'moai', 'gross'], [/Eiffelturm/, 'eiffelturm', 'gross', 'stadt'], [/Pyramide/, 'pyramiden', 'gross', 'wueste'], [/Kaaba/, 'kaaba', 'gross', 'wueste'], [/Hochh[aä]us|Wolkenkratzer|Gebäude/, 'office-building', 'gross', 'stadt'], [/Häuser|Dorf|Dörfer|Haus\b/, 'houses', 'gross', 'wiese'], [/Hütte|Zelt|Jurte/, 'hut', 'gross'], [/Brücke/, 'bridge-at-night', 'gross', 'stadt'], [/Stadt|stadt|Straßen/, 'cityscape', 'gross', 'stadt'], [/Mauer/, 'brick', 'steh'],
  [/Vulkan|Krater|Lava/, 'volcano', 'gross', 'urzeit'], [/Gebirge|Berge?n?\b|Gipfel|Alpen|Himalaya|Anden|Hügel/, 'snow-capped-mountain', 'gross', 'berge'], [/Felsen?\b|Klippe|Stein\b|Steine\b|Steinen/, 'rock', 'steh'], [/Höhle/, 'candle', 'steh', 'hoehle'], [/Wüste|Dünen?|Sahara/, 'cactus', 'steh', 'wueste'], [/Insel|Strand|Strände|Bucht|Lagune|Atoll/, 'desert-island', 'gross', 'meer'], [/Meer\b|Ozean|Küste|\bSee\b|Seen\b|Fluss\b|Flüsse/, 'water-wave', 'steh', 'meer'], [/Wasserf[aä]ll/, 'droplet', 'fall', 'berge'], [/Regenwald|Dschungel|Urwald/, 'palm-tree', 'steh', 'dschungel'], [/Palme/, 'palm-tree', 'steh', 'strand'], [/Wald|Wälder|Baum\b|Bäume|Linde/, 'deciduous-tree', 'steh', 'wald'], [/Blume|Blüte|Tulpe|Orchidee/, 'tulip', 'steh', 'wiese'], [/Rosen?\b/, 'rose', 'steh', 'wiese'], [/Sonnenblume/, 'sunflower', 'steh', 'wiese'], [/Moor/, 'herb', 'steh', 'wiese'],
  [/Schnee|Eiszeit|\bEis\b|Gletscher|Eisberg/, 'snowflake', 'fall', 'eis'], [/Polarlicht|Nordlicht/, 'glowing-star', 'fall', 'nacht'], [/Regen\b|regnet/, 'cloud-with-rain', 'flieg'], [/Sonne\b/, 'sun-with-face', 'steh'], [/Mond\b/, 'full-moon-face', 'steh', 'nacht'], [/Stern/, 'star', 'fall', 'nacht'], [/Himmel|Wolke/, 'cloud', 'flieg'], [/Feuer\b|Lagerfeuer/, 'fire', 'steh', 'nacht'], [/Welt\b|Erde\b|Kontinent/, 'globe-showing-europe-africa', 'gross', 'nacht'],
  // Schätze
  [/Goldschatz|Schatz|Münze/, 'coin', 'fall', 'hoehle'], [/Krone|König|Kaiser|Fürst/, 'crown', 'steh'], [/Gold|gold|Silber/, 'coin', 'steh', 'hoehle'], [/Schmuck|Jade|Edelstein|Diamant|Bernstein|Smaragd|Perle/, 'gem-stone', 'steh', 'hoehle'], [/Ring\b/, 'ring', 'steh'], [/Tongefäß|Tonscherben|Tont[oö]pf|Krüge|Krug|Gefäß|Töpfe|Tonfigur|aus Ton/, 'amphora', 'steh', 'hoehle'], [/Schwert|Ritter|Krieger/, 'crossed-swords', 'steh'], [/Schild\b|Schild /, 'shield', 'steh'], [/Mumie|Grab\b|Gräber|Gräbern/, 'coffin', 'steh', 'hoehle'], [/Maske/, 'performing-arts', 'steh'], [/Schrift|Buch\b|Bücher|Tontafel/, 'scroll', 'steh'], [/Felsbild|Höhlenbild|malten|gemalt|Mosaik|Wandbild/, 'artist-palette', 'steh', 'hoehle'], [/Forscher|Archäolog|entdeckt/, 'magnifying-glass-tilted-left', 'steh'], [/Werkzeug|ausgegraben|graben/, 'pick', 'steh'],
  // Feste, Musik, Alltag
  [/Weihnacht|Nikolaus/, 'christmas-tree', 'steh', 'eis'], [/Oster/, 'rabbit-face', 'huepf', 'wiese'], [/Karneval|Fasching|Fest\b|Feste\b|[a-zäöü]{3}fest\b|feiert|gefeiert/, 'party-popper', 'steh', 'buehne'], [/Feuerwerk/, 'fireworks', 'gross', 'nacht'], [/Laterne|Lichterfest/, 'red-paper-lantern', 'steh', 'nacht'], [/Kerze/, 'candle', 'steh', 'nacht'], [/Trommel|Trommler/, 'drum', 'steh', 'buehne'], [/Gitarre|Laute\b|Zupf|Banjo|Ukulele/, 'guitar', 'steh', 'buehne'], [/Geige|Fiedel/, 'violin', 'steh', 'buehne'], [/Trompete|Horn\b|Dudelsack/, 'trumpet', 'steh', 'buehne'], [/Flöte/, 'flute', 'steh', 'buehne'], [/Akkordeon/, 'accordion', 'steh', 'buehne'], [/Klavier/, 'musical-keyboard', 'steh', 'buehne'], [/Musik|Lied|singen|Sänger|Gesang|Orchester|Oper|Harfe/, 'musical-notes', 'flieg', 'buehne'], [/Tanz|tanz|Tänz/, 'woman-dancing', 'steh', 'buehne'], [/Glocke/, 'bell', 'steh'],
  [/Olympi|Medaille|Weltmeister/, 'sports-medal', 'steh', 'buehne'], [/Bogensch/, 'bow-and-arrow', 'steh', 'wiese'], [/Krawatte|Anzüge/, 'necktie', 'steh'], [/baden\b|Quellen|Sauna|Geysir/, 'hot-springs', 'steh', 'berge'], [/Dicht(er|ung)|Gedicht|Sage\b|Märchen|Geschichten/, 'open-book', 'steh'], [/heiß\b(?!t)/, 'sun-with-face', 'steh', 'wueste'], [/Nuss|nuss|Nüsse|Pistazie|Mandel/, 'chestnut', 'steh'], [/Fußball/, 'soccer-ball', 'huepf', 'wiese'], [/Rugby/, 'rugby-football', 'huepf', 'wiese'], [/Cricket/, 'cricket-game', 'steh', 'wiese'], [/Baseball/, 'baseball', 'huepf', 'wiese'], [/Ski\b|Skifahr|Skispring/, 'skis', 'steh', 'eis'], [/Surf|Wasserski/, 'person-surfing', 'springen', 'meer'], [/Ringen|Ringkampf|Sumo/, 'person-wrestling', 'steh'], [/Fahrrad|Radrennen|Tour de/, 'bicycle', 'fahr', 'wiese'], [/Autos?\b|Rennwagen|Formel/, 'racing-car', 'fahr', 'stadt'], [/Bahn\b|Zug\b|Züge|Lokomotiv/, 'locomotive', 'fahr', 'wiese'], [/Bus\b|Busse/, 'bus', 'fahr', 'stadt'], [/Flugzeug|fliegen/, 'airplane', 'flieg', 'himmel'], [/Rakete|Weltraum|Raumfahrt/, 'rocket', 'flieg', 'nacht'], [/Kreuzfahrt/, 'passenger-ship', 'schwimm', 'meer'], [/Schiff|Seefahrer/, 'ship', 'schwimm', 'meer'], [/Boote?n?\b|Kanu|Gondel|Wikinger/, 'canoe', 'schwimm', 'meer'], [/Windmühle|Wind\b/, 'wind-face', 'steh', 'wiese'],
  [/Kinder|Mädchen|Junge\b|Jungen\b/, 'child', 'steh'], [/Hallo|begrüß|sprechen|spricht|Sprache/, 'waving-hand', 'steh', 'buehne'], [/Menschen|leben rund|Familie|Leute/, 'person-walking', 'lauf'], [/Geld|Euro|Dollar/, 'money-bag', 'steh', 'stadt'], [/Hut\b|Hüte/, 'top-hat', 'steh'], [/Tracht|Kleid|Kimono|Kilt/, 'dress', 'steh'], [/groß wie|Quadratkilometer|liegt|grenzt|Nachbar/, 'world-map', 'steh', 'himmel'], [/beten|Mutter Gottes/, 'candle', 'steh', 'nacht'],
];
// Echte Videos (Wikimedia Commons): [Suchmuster, Video, nur Länder?, nicht Länder?]. Urheber und Lizenz stehen in daten/videos.json.
const VIDEOS = [
  [/Mount Everest/, 'everest'], [/Monarchfalter/, 'schmetterling'], [/Leopard/, 'leopard', 'KE LK'], [/Löwen(?!felsen|höhle)/, 'loewe', 'KE TD BJ'], [/Elefant/, 'asienelefant', 'LK MM TH IN'], [/(?<!Zwerg)[Ee]lefanten(?!herde)/, 'elefant', 'ML TD KE CF GA NG BJ LY EH CG'], [/Tiger(?!nest)/, 'tiger', 'RU IN NP BD MM'], [/Panda/, 'panda'], [/Känguru/, 'kaenguru'], [/Koala/, 'koala'], [/[Pp]inguin/, 'pinguin'], [/Eisbär/, 'eisbaer'],
  [/Giraffe/, 'giraffe', 'NE TD LY EH'], [/Zebra/, 'zebra', 'TZ BW'], [/Lamas|Alpaka/, 'lama', 'PE BO'], [/[Kk]amel|Dromedar/, 'kamel', 'JO SA AE UZ LY TN SO'], [/Lemuren/, 'lemur'], [/[Gg]orilla/, 'gorilla'], [/Schimpanse/, 'schimpanse'], [/Komodo/, 'komodo'], [/Rentier/, 'rentier'], [/Elche/, 'elch'], [/Bison|Wisent/, 'bison', 'US'], [/(Braun|Grizzly)bär|leben Bären|Luchse und Bären|gibt es Bären/, 'baer'], [/hirsch/, 'hirsch', 'GB'],
  [/kleinste Vogel/, 'bienenelfe', 'CU'], [/Kolibri/, 'kolibri', 'JM'], [/Riesenschildkröte/, 'landschildkroete'], [/[Ss]childkröte/, 'schildkroete', 'GR TR CY OM GQ CV SV BB TV'], [/Delfine/, 'delfin', 'PT EG'], [/Buckelwal|Pottwal|Wale beobachten|Robben und Wale/, 'wal'], [/Seehund/, 'robbe'], [/Biber/, 'biber'], [/Murmeltier/, 'murmeltier'], [/wilde Affen/, 'affe'], [/Okapi/, 'okapi'], [/Gepard/, 'gepard'], [/Flamingo/, 'flamingo'], [/leben Jaguare|für Jaguare|Riesenotter, Jaguare/, 'jaguar'], [/Störche/, 'storch', 'LV BY'], [/Storch/, 'storch', 'BG'], [/Walhai/, 'walhai'], [/Luchse/, 'luchs'], 
  [/steht der Eiffelturm|am Eiffelturm/, 'eiffelturm'], [/Niagara/, 'niagara'], [/Iguazú/, 'iguazu'], [/Viktoria|Victoria/, 'victoria', 'ZM ZW'], [/Geysir/, 'geysir', 'IS'], [/Yellowstone/, 'oldfaithful', 'US'], [/Shinkansen|schnellsten? Züge/, 'shinkansen'], [/Ätna|Etna/, 'etna'], [/Yasur/, 'yasur'], [/aktive[rs]? Vulkan|Vulkane|Vulkan Nyi|Lavasee/, 'vulkan', 'IS ID SV NI'], [/Panamakanal|Panama-Kanal/, 'panamakanal'], [/Windmühlen/, 'windmuehle', 'NL'], [/Heißluftballon/, 'ballon'], [/Capoeira/, 'capoeira'], [/Tango/, 'tango', 'AR UY'], [/Eisberg/, 'eisberg'], [/Polarlicht/, 'polarlicht'], [/Moore?\b/, 'moor', 'EE DE'], [/Kerze/, 'kerze'], [/Kaffee/, 'kaffee'], [/[Bb]rot\b/, 'brot', 'PK IN TJ PS'], [/Nudel|Pasta/, 'nudeln', 'IT VA'], [/Kekse/, 'plaetzchen'], [/ liegt | grenzt | Nachbar/, 'erde'],
];
const GRUND = ['', ['airplane', 'himmel'], ['cityscape', 'stadt'], ['waving-hand', 'buehne'], ['bird', ''], ['sauropod', 'urzeit'], ['fork-and-knife-with-plate', 'tisch'], ['camera', ''], ['star-struck', 'nacht'], ['gem-stone', 'hoehle'], ['', 'himmel'], ['party-popper', 'buehne']];
const HEIMAT = { savanne: 'KE TZ UG ZA BW NA ZM ZW MZ AO MW RW BI SS CF CM NG GH TG BJ BF CI SN GM GN GW SL LR ML AU SZ LS', wueste: 'EG LY TN DZ MA EH MR NE TD SD ER DJ SO SA YE OM AE QA BH KW JO IQ SY IR AF TM UZ MN', eis: 'AQ GL IS', dschungel: 'BR GY SR CO EC PE VE CD CG GA GQ ST ID MY BN TH LA KH VN MM PH SG TL PG CR PA NI HN GT BZ SV LK BD MG IN', berge: 'CH AT LI AD NP BT KG TJ BO CL GE AM', meer: 'MV MU SC KM CV BS BB AG DM KN LC VC GD TT JM CU HT DO PR FJ SB VU NC WS TO KI TV NR MH FM PW NZ FO FK MT CY IE' };
// Landschaften: Himmel oben/unten, Boden hinten/vorne und Umrisse
const HUEGEL = 'M0 60Q25 38 50 56T100 50V100H0Z', FLACH = 'M0 74Q30 66 60 73T100 70V100H0Z', ZACKEN = 'M0 70L14 44L24 58L40 30L54 56L68 38L82 60L92 46L100 58V100H0Z', WELLEN = 'M0 66Q6 62 12.5 66T25 66T37.5 66T50 66T62.5 66T75 66T87.5 66T100 66V100H0Z';
const ORTE = {
  himmel: ['#7fd0f7', '#dff4ff', [[HUEGEL, '#9ed68a'], [FLACH, '#6fbf62']]], wiese: ['#8bd6fb', '#e6f8ff', [[HUEGEL, '#a9dc7f'], [FLACH, '#74c35a']]], wald: ['#a5dcf0', '#eaf8ea', [[ZACKEN, '#5fa35f'], [FLACH, '#4c8f4b']]], dschungel: ['#9fe3c9', '#e9fbd9', [[HUEGEL, '#3f9d62'], [FLACH, '#2c7d4c']]],
  savanne: ['#ffc46b', '#ffeebf', [[HUEGEL, '#e0a64a'], [FLACH, '#d08f35']]], wueste: ['#8fd4f5', '#fff0c9', [[HUEGEL, '#f3cd7c'], [FLACH, '#e6b358']]], berge: ['#8ecbf5', '#eef8ff', [[ZACKEN, '#8fa3bd'], [FLACH, '#7dbb66']]], eis: ['#9fd3f5', '#eefaff', [[ZACKEN, '#cfe9f7'], [FLACH, '#ffffff']]],
  meer: ['#8bd8fb', '#e6faff', [[WELLEN, '#3ba7de'], ['M0 78Q6 74 12.5 78T25 78T37.5 78T50 78T62.5 78T75 78T87.5 78T100 78V100H0Z', '#1f86c4']]], strand: ['#8bdcfb', '#eafcff', [[WELLEN, '#4db7e6'], [FLACH, '#f5dc9a']]], unterwasser: ['#46b8e8', '#12679e', [[HUEGEL, '#0f5a8a55'], [FLACH, '#d9c48a']]],
  stadt: ['#ffd9a8', '#fff3de', [['M0 100V52H9V40H18V58H26V30H36V50H44V44H55V62H62V36H70V54H79V46H88V60H100V100Z', '#a9b6d6'], [FLACH, '#7d8bb0']]], urzeit: ['#ffb27a', '#ffe9b8', [['M0 66L22 60L38 28L48 28L64 60L100 64V100H0Z', '#a9705a'], [FLACH, '#6da14d']]], hoehle: ['#4b3a5e', '#7a5a6b', [['M0 0H100V18Q90 34 82 18Q74 40 66 16Q56 30 48 14Q38 36 30 15Q20 32 12 16Q6 26 0 18Z', '#33274a'], [FLACH, '#5a4358']]],
  nacht: ['#1d2b64', '#4a5fa8', [[HUEGEL, '#2c3a72'], [FLACH, '#1f2a57']]], tisch: ['#ffe2c4', '#fff4e6', [['M0 68H100V100H0Z', '#e2725b'], ['M0 68H100V72H0Z', '#fff']]], buehne: ['#7b3fa0', '#c86fc9', [['M0 0H100V9Q87 18 75 9Q62 18 50 9Q37 18 25 9Q12 18 0 9Z', '#d8344a'], ['M0 74H100V100H0Z', '#b9793f']]],
};
const heimat = c => Object.keys(HEIMAT).find(k => HEIMAT[k].split(' ').includes(c)) || 'wiese';
let videoDaten = null, fVid = '', fVidSeit = 0, fVidNr = 0;
const videoListe = fetch('daten/videos.json').then(r => r.ok ? r.json() : {}).catch(() => ({})).then(d => videoDaten = d);
const film = document.getElementById('film'), fBuehne = film.querySelector('.szene'), fText = film.querySelector('p');
let fLand = null, fThema = 0, fOrt = '', fDa = [], fUhr = 0;
const URZEIT = ['t-rex', 'sauropod', 'flugsaurier', 'mammoth'];
const fBild = b => `bilder/film/${b}.svg`;

function filmOrt(o) {
  if (o === fOrt) return; fOrt = o;
  const [a, b, f] = ORTE[o], alt = film.querySelector('.ort');
  const e = document.createElement('div'); e.className = 'ort'; e.style.background = `linear-gradient(${a},${b})`;
  e.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none">${f.map(([d, c], i) => `<path d="${d}" fill="${c}" class="s${i}"/>`).join('')}</svg>` + (['nacht'].includes(o) ? '<i></i>'.repeat(14) : '');
  e.querySelectorAll('i').forEach((s, i) => { s.style.cssText = `left:${(i * 37) % 97}%;top:${(i * 23) % 48}%;animation-delay:${i * .23}s`; });
  film.insertBefore(e, fBuehne); if (alt) setTimeout(() => alt.remove(), 700);
}
// Text → höchstens drei verschiedene Figuren, in der Reihenfolge ihres Vorkommens
function filmFiguren(t) {
  const r = [];
  for (const [m, b, art, o] of FIGUREN) { const x = t.match(m); if (x && !r.some(f => f.b === b)) r.push({ b, art, o, i: x.index }); }
  const trex = r.some(f => f.b === 't-rex') && !/Langhals/.test(t);
  return r.filter(f => !(trex && f.b === 'sauropod')).sort((a, b) => a.i - b.i).slice(0, 3);
}
function filmZeig(figuren) {
  fBuehne.querySelectorAll('.fig').forEach(e => { e.classList.add('weg'); setTimeout(() => e.remove(), 450); });
  fDa = figuren.map(f => f.b); const n = figuren.length;
  figuren.forEach((f, i) => {
    const mehr = ['lauf', 'huepf', 'schwimm', 'flieg'].includes(f.art) && n < 3 && !f.text ? 2 : f.art === 'fall' ? 7 : 1;
    for (let k = 0; k < mehr; k++) {
      const e = document.createElement('div'); e.className = `fig ${f.art}`;
      const x = f.art === 'blase' ? 50 : figuren[1]?.art === 'blase' ? 50 : f.art === 'fall' ? 6 + (k * 31) % 88 : n === 1 ? (mehr > 1 ? [38, 68][k] : 50) : (100 / (n + 1)) * (i + 1) + k * 13;
      e.style.cssText = `left:${x}%;--k:${k ? .62 : 1};--n:${n > 1 ? .82 : 1};animation-delay:${(i * .25 + k * .3).toFixed(2)}s;z-index:${k ? 1 : 2}`;
      e.innerHTML = f.text ? `<b>${f.text}</b>` : `<img src="${fBild(f.b)}" alt="">`;
      const im = e.querySelector('img'); if (im) im.onerror = () => e.remove();
      fBuehne.append(e);
    }
  });
}
// Echte Videos zum Satz, in der Reihenfolge der Wörter. Der Zeichentrick läuft darunter weiter und bleibt sichtbar, falls ein Video nicht lädt.
function videosFuer(t) {
  if (!videoDaten || [3, 5, 9, 10].includes(fThema)) return [];
  const r = [];
  for (const [m, v, nur, ohne] of VIDEOS) { const x = t.match(m); if (x && videoDaten[v] && (v !== 'erde' || fThema === 1) && (!nur || nur.split(' ').includes(fLand.c)) && !ohne?.split(' ').includes(fLand.c)) r.push({ v, i: x.index }); }
  return r.sort((a, b) => a.i - b.i).map(x => x.v);
}
function videoRaus(e) { const v = e.querySelector('video'); v.onplaying = v.ontimeupdate = null; v.pause(); URL.revokeObjectURL(v.src); e.remove(); }
function videoWeg() { fVid = ''; fVidNr++; film.querySelectorAll('.video').forEach(videoRaus); }
function videoReihe(liste) { const k = liste.join(); if (k === fVid) return; fVid = k; fVidSeit = Date.now(); videoZeig(liste, 0, ++fVidNr); }
const videoHol = k => fetch(`video/${k}.mp4`).then(r => { if (!r.ok) throw 0; return r.blob(); });
async function videoZeig(liste, i, nr) {
  const k = liste[i % liste.length], d = videoDaten[k];
  try {
    const b = await videoHol(k); if (nr !== fVidNr || film.hidden) return;
    const e = document.createElement('div'), v = document.createElement('video'), q = document.createElement('small'); e.className = 'video';
    v.muted = v.playsInline = true; v.loop = liste.length < 2; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.src = URL.createObjectURL(b);
    q.textContent = `Video: ${d.von} · ${d.liz}`; e.append(v, q); e.style.opacity = 0; film.insertBefore(e, fText);
    v.onplaying = () => { e.style.opacity = 1; if (i === 0) fVidSeit = Date.now(); setTimeout(() => film.querySelectorAll('.video').forEach(x => { if (x !== e && e.isConnected && !(x.compareDocumentPosition(e) & 2)) videoRaus(x); }), 450); };
    if (liste.length > 1) { videoHol(liste[(i + 1) % liste.length]).catch(() => {}); let weiter = false; v.ontimeupdate = () => { if (!weiter && (v.currentTime > 3.6 || v.ended) && nr === fVidNr) { weiter = true; videoZeig(liste, i + 1, nr); } }; }
    await v.play();
  } catch { if (nr === fVidNr && !film.querySelector('.video')) videoWeg(); }
}
function filmStart(thema, l) {
  videoWeg();
  clearTimeout(fUhr); fThema = thema; fLand = l; fOrt = ''; fDa = []; fBuehne.textContent = ''; fText.textContent = '';
  film.querySelectorAll('.ort').forEach(e => e.remove());
  film.hidden = false; filmLage(); requestAnimationFrame(filmLage); filmGrund();
}
function filmGrund() {
  const [b, o] = GRUND[fThema] || ['', 'wiese']; filmOrt(o || heimat(fLand.c));
  filmZeig(fThema === 10 ? [{ text: flagge(fLand.c), art: 'fahne' }] : fThema === 1 ? [{ b, art: 'flieg' }, { text: fLand.e, art: 'gross' }] : [{ b, art: b === 'bird' ? 'flieg' : 'steh' }]);
}
// Wird bei jedem vorgelesenen Satz aufgerufen
function filmSatz(t, e) {
  if (film.hidden) return; fText.textContent = e?.textContent || t;
  if (/^Tippe |^Jetzt weißt du/.test(t)) return;
  if (t.startsWith('gruss:')) { filmOrt('buehne'); if (fDa[0] !== t) { filmZeig([{ b: 'waving-hand', art: 'steh' }, { text: `<q>${e.firstChild.textContent}</q>`, art: 'blase' }]); fDa[0] = t; } return; }
  const vi = videosFuer(t).length; if (vi) videoReihe(videosFuer(t));
  if (fThema === 10) { if (/Flagge an/.test(t) || !fDa.length) return; const f = filmFiguren(t.replace(/Flagge|Streifen/g, '')).filter(f => !['snow-capped-mountain', 'globe-showing-europe-africa'].includes(f.b)).slice(0, 1); filmZeig([{ text: flagge(fLand.c), art: 'fahne' }, ...f.map(f => ({ ...f, art: 'steh' }))]); return; }
  let f = filmFiguren(t);
  if (fThema === 6) f = f.filter(x => !['lauf', 'fall', 'gross', 'huepf'].includes(x.art)).map(x => ({ ...x, art: 'steh', o: 'tisch' })); // beim Essen läuft nichts über den Tisch
  if (fThema === 5 && !f.some(x => URZEIT.includes(x.b))) { const d = fDa.find(b => URZEIT.includes(b)); f = d ? [{ b: d, art: d === 'flugsaurier' ? 'flieg' : 'lauf', o: 'urzeit' }, ...f.slice(0, 1).map(x => ({ ...x, o: '' }))] : f; } // der Dino bleibt im Bild
  if (!f.length) return;
  if (!vi && fVid && Date.now() - fVidSeit > 6000) videoWeg(); // neuer Satz ohne Video: zurück zum Zeichentrick
  const o = f.find(x => x.o)?.o; if (o) filmOrt(o); else if (fThema === 4 || fThema === 7) filmOrt(heimat(fLand.c));
  if (f.map(x => x.b).join() !== fDa.join()) filmZeig(f);
}
function filmLage() {
  if (film.hidden) return; const b = document.getElementById('blatt').getBoundingClientRect(), quer = b.left > innerWidth * .3 && b.width < innerWidth * .75;
  film.style.width = film.classList.contains('voll') ? '' : quer ? b.left + 'px' : ''; film.style.height = film.classList.contains('voll') ? '' : quer ? '100%' : b.top + 24 + 'px';
}
function filmEnde(warte = 0) { clearTimeout(fUhr); const zu = () => { film.hidden = true; videoWeg(); film.classList.remove('voll'); fBuehne.textContent = ''; }; if (warte) fUhr = setTimeout(zu, warte); else zu(); }
film.addEventListener('click', e => { if (e.target.closest('button')) { if (film.classList.contains('voll')) { film.classList.remove('voll'); filmLage(); } else filmEnde(); return; } film.classList.toggle('voll'); filmLage(); });
new ResizeObserver(filmLage).observe(document.getElementById('blatt')); addEventListener('resize', filmLage);
