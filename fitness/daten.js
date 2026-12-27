/* Flott: Lebensmittel, Aktivitäten und Übungen.
   Lebensmittel je 100 g (Getränke, mit ~ am Zeilenanfang, je 100 ml): Name|kcal|Eiweiß|Kohlenhydrate|Fett|Portionen (Name Gramm;…)
   Gerundete, übliche Durchschnittswerte. Reihenfolge ist egal, die App sucht nach dem Namen. */
const LEBENSMITTEL = `
Apfel|52|0.3|11.4|0.2|Stück 150
Banane|89|1.1|20|0.3|Stück 120
Birne|57|0.4|12.4|0.2|Stück 160
Orange|47|0.9|9.4|0.1|Stück 180
Mandarine|50|0.7|10.1|0.3|Stück 65
Grapefruit|42|0.6|8.9|0.1|Hälfte 150
Zitrone|35|0.7|3.2|0.6|Stück 80
Kiwi|61|1.1|11|0.6|Stück 75
Weintrauben|70|0.7|15.6|0.3|Handvoll 125
Erdbeeren|33|0.8|5.5|0.4|Handvoll 125
Himbeeren|36|1.3|4.8|0.3|Handvoll 125
Heidelbeeren|52|0.7|10|0.5|Handvoll 100
Kirschen|60|1|13|0.3|Handvoll 125
Pfirsich|42|0.8|8.9|0.1|Stück 130
Pflaume|47|0.7|10|0.2|Stück 35
Aprikose|45|0.9|8.5|0.1|Stück 45
Wassermelone|34|0.6|7.5|0.2|Scheibe 250
Honigmelone|45|0.8|10|0.1|Scheibe 200
Ananas|54|0.5|12|0.2|Scheibe 80
Mango|62|0.6|13.7|0.4|Stück 200
Avocado|160|2|1.8|14.7|Hälfte 80;Stück 160
Datteln, getrocknet|285|2|66|0.5|Stück 8
Rosinen|300|2.5|68|0.6|Esslöffel 15
Tomate|18|0.9|2.6|0.2|Stück 80
Gurke|13|0.6|1.8|0.2|Hälfte 200;Stück 400
Paprika, rot|34|1.1|6|0.4|Stück 160
Paprika, grün|21|1.1|2.9|0.2|Stück 160
Möhre / Karotte|36|0.9|6.8|0.2|Stück 80
Brokkoli, gekocht|33|3|2.7|0.3|Portion 200
Blumenkohl, gekocht|24|2|2.3|0.3|Portion 200
Zucchini|19|1.6|2.2|0.3|Stück 200
Aubergine|20|1|2.5|0.2|Stück 250
Spinat|20|2.6|0.6|0.4|Portion 200
Rahmspinat|65|2.5|4|4|Portion 200
Grünkohl, gekocht mit Fett|90|4|3.5|6.5|Portion 250
Rotkohl|55|1.2|9|1|Portion 180
Sauerkraut|20|1.5|1.5|0.3|Portion 180
Weißkohl|25|1.4|4.2|0.2|Portion 200
Rosenkohl, gekocht|40|4|3.5|0.5|Portion 200
Spargel, gekocht|18|2|2|0.1|Portion 300
Grüne Bohnen, gekocht|33|2.2|4.5|0.2|Portion 180
Erbsen, gekocht|75|5.5|10.5|0.5|Portion 150
Mais, Dose|85|2.8|15.5|1.4|Portion 100;Dose 285
Kidneybohnen, Dose|105|7.5|14.5|0.6|Portion 125;Dose 255
Kichererbsen, Dose|125|7|17|2.4|Portion 125;Dose 265
Linsen, gekocht|115|9|17|0.4|Portion 200
Linsen, trocken|335|24|50|1.6|Portion 70
Champignons|22|3.1|0.6|0.3|Portion 150
Zwiebel|35|1.2|7|0.2|Stück 80
Knoblauch|142|6|28|0.1|Zehe 4
Kopfsalat|14|1.3|1.1|0.2|Portion 60
Feldsalat|18|1.8|0.7|0.4|Portion 60
Rucola|25|2.6|2.1|0.7|Handvoll 25
Gemischter Salat ohne Dressing|18|1.2|2.5|0.2|Schale 150
Kürbis|26|1.1|4.6|0.1|Portion 200
Kohlrabi|25|2|3.7|0.2|Stück 200
Rote Bete, gekocht|45|1.6|8.5|0.1|Portion 150
Oliven, grün|145|1|1.5|15|Stück 4;Handvoll 30
Gewürzgurke|22|0.7|4|0.2|Stück 50
Kartoffeln, gekocht|72|1.9|15.5|0.1|Stück 80;Portion 250
Bratkartoffeln|140|2.2|18|6.5|Portion 250
Kartoffelpüree|90|2|13|3.2|Portion 250
Kartoffelsalat mit Mayonnaise|150|1.8|13|10|Portion 200
Kartoffelsalat mit Brühe|100|1.7|13.5|4|Portion 200
Pommes frites|290|3.8|36|14|Kleine Portion 100;Große Portion 170
Pommes frites, Backofen|200|3|29|7.5|Portion 150
Kroketten|195|3|25|9|Stück 25;Portion 150
Kartoffelpuffer|190|3|21|10|Stück 70
Kartoffelklöße|105|2|23|0.3|Stück 90
Süßkartoffel, gekocht|85|1.5|18.5|0.1|Portion 200
Reis, gekocht|130|2.7|28|0.3|Portion 180
Reis, trocken|350|7.5|77|0.8|Portion 65
Vollkornreis, gekocht|120|2.7|24.5|1|Portion 180
Nudeln, gekocht|155|5.5|30|0.9|Portion 220
Nudeln, trocken|355|12.5|71|1.6|Portion 100
Vollkornnudeln, gekocht|140|6|26|1.1|Portion 220
Spätzle|165|6|28|2.8|Portion 220
Gnocchi|155|3.8|33|0.4|Portion 250
Couscous, gekocht|125|4|25|0.4|Portion 180
Quinoa, gekocht|120|4.4|19|1.9|Portion 180
Bulgur, gekocht|110|3.6|21|0.4|Portion 180
Haferflocken|370|13.5|58.7|7|Portion 50;Esslöffel 10
Müsli, Früchte|350|9|62|6|Portion 60
Schoko-Müsli|410|9|62|13|Portion 60
Knuspermüsli|440|8|65|16|Portion 60
Cornflakes|378|7|84|0.9|Portion 40
Toastbrot|260|8|48|3.5|Scheibe 25
Vollkorntoast|245|9|40|3.7|Scheibe 25
Vollkornbrot|210|7|38|1.5|Scheibe 50
Schwarzbrot|200|6|38|1.2|Scheibe 45
Roggenmischbrot|225|6.5|45|1.1|Scheibe 45
Weißbrot|250|8|50|1.5|Scheibe 35
Brötchen|275|9|55|1.8|Stück 50
Körnerbrötchen|290|11|46|6|Stück 65
Vollkornbrötchen|240|9|42|2.5|Stück 60
Laugenbrezel|290|9|55|3.5|Stück 80
Rosinenbrot / Stuten|275|7|52|4|Scheibe 45
Croissant|410|8|45|21|Stück 60
Knäckebrot|340|10|65|1.8|Scheibe 11
Zwieback|390|11|74|4.5|Stück 10
Reiswaffel|385|8|81|3|Stück 8
Wrap / Tortilla|310|8|51|7.5|Stück 62
Butter|740|0.7|0.6|82|Teelöffel 5;Esslöffel 12
Margarine|650|0.2|0.4|72|Teelöffel 5;Esslöffel 12
Halbfettbutter|360|3.5|1|39|Teelöffel 5;Esslöffel 12
Olivenöl|885|0|0|100|Teelöffel 4;Esslöffel 10
Rapsöl|885|0|0|100|Teelöffel 4;Esslöffel 10
Ei, gekocht|140|12.5|0.7|10|Größe M 55;Größe L 62
Spiegelei|185|13|0.8|14.5|Stück 55
Rührei|165|11|1.5|13|Portion 130
Milch 3,5 %|65|3.4|4.8|3.5|Glas 200;Schuss 20
Milch 1,5 %|47|3.4|4.9|1.5|Glas 200;Schuss 20
Buttermilch|37|3.4|4|0.5|Glas 200
Joghurt 3,5 %|67|3.8|4.7|3.5|Portion 150
Joghurt 1,5 %|50|4|5|1.5|Portion 150
Fruchtjoghurt|98|3.3|14|3|Becher 150
Griechischer Joghurt 10 %|125|5|4|10|Portion 150
Skyr|63|11|4|0.2|Portion 150;Becher 450
Magerquark|67|12|4|0.2|Portion 150;Becher 500
Speisequark 20 %|100|11.5|3.5|4.5|Portion 150;Becher 250
Speisequark 40 %|145|10|3.2|10.5|Portion 150;Becher 250
Kräuterquark|110|8|3.5|7|Portion 50
Hüttenkäse|95|12|2.5|4|Portion 100;Becher 200
Sahne 30 %|295|2.4|3.2|30|Esslöffel 15;Becher 200
Saure Sahne 10 %|117|3|3.8|10|Esslöffel 20;Becher 200
Schmand 24 %|240|2.5|3.4|24|Esslöffel 20;Becher 200
Crème fraîche|295|2.4|2.6|30|Esslöffel 20;Becher 200
Frischkäse|255|6|3.5|24|Portion 25
Frischkäse, leicht|140|8|5|9|Portion 25
Gouda|355|24|0.1|29|Scheibe 25
Emmentaler|380|28.5|0.1|29.5|Scheibe 30
Edamer 30 %|255|29|0.1|15.5|Scheibe 25
Mozzarella|245|18.5|1|18.5|Kugel 125;Portion 60
Mozzarella, leicht|165|20|1|9|Kugel 125
Feta / Schafskäse|265|16|1|22|Portion 60
Camembert|300|20|0.5|24.5|Portion 40
Parmesan|400|33|0.1|29.5|Esslöffel 10
Reibekäse|365|25|1|29|Portion 40
Schmelzkäse|270|11|6|22|Ecke 25
Grillkäse / Halloumi|320|22|2|25|Stück 80
Eiweißpulver|385|78|7|5.5|Portion 30
Proteinriegel|360|33|34|11|Riegel 50
Proteinpudding|78|10|7|1.3|Becher 200
Kochschinken|110|20|1|3|Scheibe 25
Roher Schinken|215|26|0.5|12|Scheibe 12
Salami|370|21|1|31|Scheibe 8
Geflügelwurst|115|18|1.5|4|Scheibe 15
Leberwurst|320|15|1.5|28|Portion 25
Mettwurst|380|18|0.5|34|Portion 25
Mett|270|18|0.2|22|Portion 60
Fleischwurst / Lyoner|290|12|1|26.5|Scheibe 20
Bratwurst|290|13|1|26|Stück 120
Wiener Würstchen|275|13|1|24.5|Stück 50
Bockwurst|275|12|1|25|Stück 115
Currywurst mit Soße|220|9.5|9|16|Portion 220
Speck / Bacon|330|15|0.7|30|Scheibe 12
Hähnchenbrust, gebraten|150|30|0|3|Portion 150
Hähnchenbrust, roh|105|23|0|1.2|Portion 180
Hähnchenschenkel mit Haut|215|24|0|13|Stück 150
Halbes Hähnchen|210|25|0|12|Portion 350
Putenbrust, gebraten|145|29.5|0|2.7|Portion 150
Rindersteak, gebraten|175|28|0|7|Portion 180
Rinderhack|215|20|0|15|Portion 125
Gemischtes Hack|245|19|0|19|Portion 125
Tatar|115|21|0|3.5|Portion 125
Schweineschnitzel, natur|160|29|0|4.5|Stück 150
Schnitzel, paniert|230|18|14|11.5|Stück 180
Schweinefilet|130|27|0|2.5|Portion 150
Nackensteak vom Schwein|225|21|0.5|15.5|Stück 180
Kasseler|165|23|0.5|8|Portion 150
Schweinebraten|210|26|0.5|11.5|Portion 150
Rinderroulade|150|18|3|7|Stück 200
Gulasch|120|13|4|5.5|Portion 300
Frikadelle|230|16|9|14.5|Stück 100
Gyros|230|21|2|15|Portion 180
Pinkel / Grützwurst|400|10|12|35|Stück 100
Lachs, gebraten|215|22|0|14|Filet 125
Räucherlachs|180|22|0.5|10|Portion 50
Thunfisch im eigenen Saft|110|25|0|1|Dose 130
Thunfisch in Öl|190|25|0|10|Dose 130
Kabeljau / Seelachs|80|18|0|0.8|Filet 150
Fischstäbchen|195|13|18|8|Stück 30
Backfisch|220|13|15|12.5|Stück 150
Matjes|255|16|0.5|21|Filet 80
Krabben / Nordseegarnelen|90|19|0.5|1.3|Portion 80
Forelle|115|20|0|3.8|Stück 200
Räuchertofu|170|17|2|10|Portion 100
Tofu|125|13|1.5|7.5|Portion 125
Vegetarisches Hack|175|18|8|6.5|Portion 125
Hummus|250|7|11|19|Esslöffel 25
Falafel|260|9|25|13|Stück 25
Margherita-Pizza|245|10|30|9|Stück 330;Hälfte 165
Salami-Pizza|265|11|28|12|Stück 350;Hälfte 175
Döner Kebab|215|12|19|10|Stück 380
Dürüm|215|11.5|21|9.5|Stück 380
Hamburger|250|13|30|9|Stück 105
Cheeseburger|265|14|28|11|Stück 120
Doppelter Burger mit Käse|255|13|20|14|Stück 220
Chicken Nuggets|250|15|17|13.5|Stück 18
Spaghetti Bolognese|135|7|16.5|4.5|Teller 400
Spaghetti Carbonara|195|8|21|8.5|Teller 400
Lasagne|140|7.5|12|7|Portion 400
Käsespätzle|210|9|22|9.5|Portion 350
Chili con Carne|105|8|8.5|4|Teller 400
Linsensuppe|75|4.5|9|2|Teller 400
Erbsensuppe|80|5|8.5|2.8|Teller 400
Hühnersuppe mit Nudeln|45|3.5|4|1.6|Teller 400
Tomatensuppe|50|1|6|2.3|Teller 300
Kartoffelsuppe|65|1.8|8.5|2.5|Teller 400
Kürbissuppe|55|1|6|3|Teller 300
Currygericht mit Huhn und Reis|130|8|15.5|4|Teller 400
Gebratene Nudeln, Asia|160|5.5|22|5.5|Portion 400
Sushi, gemischt|150|5.5|28|1.8|Stück 28;Portion 250
Auflauf mit Nudeln und Käse|165|7|17|7.5|Portion 350
Omelett|155|11|1|12|Portion 150
Pfannkuchen|200|6.5|25|8|Stück 100
Milchreis|115|3.5|19|2.8|Portion 250
Grießbrei|105|3.7|15|3.3|Portion 250
Rote Grütze|85|0.5|20|0.1|Portion 125
Vanillesoße|100|3|15|3|Portion 60
Pudding|115|3|18|3.3|Becher 150
Tomatensoße|50|1.5|7|1.7|Portion 125
Bratensoße|45|1|5|2.3|Portion 60
Rahmsoße|110|1.5|5|9|Portion 60
Ketchup|105|1.2|24|0.1|Esslöffel 17
Mayonnaise|700|1|2|77|Esslöffel 15
Leichte Mayonnaise|260|0.5|9|25|Esslöffel 15
Senf|90|6|6|4.5|Teelöffel 10
Remoulade|460|1|9|47|Esslöffel 15
Pesto|450|5|6|45|Esslöffel 20
Joghurtdressing|140|1|7|12|Portion 30
Essig-Öl-Dressing|330|0.2|5|34|Portion 30
Honig|320|0.4|80|0|Teelöffel 8;Esslöffel 20
Marmelade|245|0.4|59|0.1|Teelöffel 10;Esslöffel 20
Nuss-Nougat-Creme|540|6|57|31|Teelöffel 10;Esslöffel 20
Erdnussbutter|610|25|14|50|Teelöffel 10;Esslöffel 20
Zucker|400|0|100|0|Teelöffel 5;Stück Würfel 3
Mandeln|610|21|6|53|Handvoll 25
Walnüsse|690|15|10|65|Handvoll 25
Haselnüsse|645|14|10|61|Handvoll 25
Cashewkerne|575|18|28|44|Handvoll 25
Erdnüsse, geröstet|610|26|11|50|Handvoll 25
Studentenfutter|480|13|36|31|Handvoll 25
Leinsamen|490|22|3|38|Esslöffel 10
Chiasamen|445|19|4|31|Esslöffel 10
Kürbiskerne|570|30|8|46|Esslöffel 10
Vollmilchschokolade|540|7|58|31|Stück 5;Riegel 17;Tafel 100
Zartbitterschokolade|545|7|46|35|Stück 5;Riegel 17;Tafel 100
Schokoriegel|480|4.5|62|23|Riegel 50
Gummibärchen|343|7|77|0.1|Handvoll 25;Tüte 200
Kartoffelchips|535|6|50|34|Handvoll 25;Tüte 175
Erdnussflips|500|11|52|27|Handvoll 25
Salzstangen|385|11|74|4.5|Handvoll 25
Popcorn, süß|430|7|75|10|Portion 50
Butterkekse|440|8|74|12|Stück 5
Schokokekse|490|6|64|23|Stück 12
Lebkuchen|390|6|67|10|Stück 40
Spekulatius|480|7|68|20|Stück 10
Christstollen|390|6|52|17|Scheibe 80
Apfelkuchen|230|3|34|9|Stück 130
Käsekuchen|270|8|27|14|Stück 140
Schokokuchen|390|6|48|19|Stück 90
Sahnetorte|320|4.5|30|20|Stück 120
Butterkuchen|390|6.5|48|19|Stück 80
Berliner / Krapfen|330|6|44|14|Stück 65
Donut|410|5.5|47|22|Stück 60
Muffin|390|5.5|50|18.5|Stück 90
Waffel|320|7|38|15|Stück 80
Vanilleeis|205|3.5|23|11|Kugel 60
Fruchteis / Sorbet|115|0.5|28|0.2|Kugel 60
Eis am Stiel mit Schokolade|315|4|29|20|Stück 80
~Wasser|0|0|0|0|Glas 200;Flasche 500
~Kaffee, schwarz|2|0.2|0.3|0|Tasse 150;Becher 250
~Milchkaffee|33|1.8|2.6|1.8|Tasse 250
~Cappuccino|38|2.1|3|2|Tasse 180
~Latte macchiato|48|2.6|3.7|2.6|Glas 300
~Tee, ungesüßt|1|0|0.1|0|Tasse 200
~Kakao|82|3.4|10.5|3|Tasse 200
~Orangensaft|44|0.7|9.3|0.2|Glas 200
~Apfelsaft|46|0.1|11|0.1|Glas 200
~Apfelschorle|26|0.1|6.2|0|Glas 200;Flasche 500
~Multivitaminsaft|48|0.4|11|0.1|Glas 200
~Cola|42|0|10.6|0|Glas 200;Dose 330;Flasche 500
~Cola ohne Zucker|0.3|0|0|0|Glas 200;Dose 330;Flasche 500
~Limonade|40|0|9.7|0|Glas 200;Dose 330;Flasche 500
~Eistee|28|0|6.8|0|Glas 200;Flasche 500
~Energydrink|46|0|11|0|Dose 250;Große Dose 500
~Malzbier|47|0.4|11|0|Flasche 330
~Haferdrink|46|0.8|7|1.3|Glas 200;Schuss 20
~Sojadrink, ungesüßt|33|3.3|0.2|2|Glas 200;Schuss 20
~Mandeldrink, ungesüßt|15|0.5|0.2|1.2|Glas 200;Schuss 20
~Smoothie|55|0.5|12|0.2|Flasche 250
~Pils|42|0.4|3|0|Glas 300;Flasche 330;Flasche groß 500
~Weizenbier|45|0.5|3.3|0|Glas 500
~Alkoholfreies Bier|24|0.4|5.3|0|Flasche 330;Glas 500
~Radler|41|0.2|6.5|0|Flasche 330;Glas 500
~Rotwein|83|0.1|2.5|0|Glas 150
~Weißwein, trocken|75|0.1|1|0|Glas 150
~Sekt|78|0.2|3|0|Glas 100
~Glühwein|105|0.1|12|0|Tasse 200
~Korn / Schnaps|210|0|0|0|Glas 20;Doppelter 40
~Proteinshake, fertig|60|7.5|5|0.8|Flasche 330
`.trim().split('\n').map(z => {
  const ml = z[0] === '~', [n, k, p, c, f, po] = z.slice(ml ? 1 : 0).split('|');
  return { id: 'b:' + n, n, k: +k, p: +p, c: +c, f: +f, ml, po: (po || '').split(';').filter(Boolean).map(x => { const i = x.lastIndexOf(' '); return [x.slice(0, i), +x.slice(i + 1)]; }) };
});

/* Aktivitäten. MET für leicht / mittel / intensiv (gerundet nach dem Compendium of Physical Activities).
   art: 'lauf', 'geh', 'berg' und 'rad' rechnen mit der Strecke, wenn eine angegeben ist. */
const AKTIVITAETEN = [
  ['joggen', 'Joggen', 'Draußen', [7, 9, 11.5], 'lauf'], ['wandern', 'Wandern', 'Draußen', [4, 5.5, 7], 'berg'],
  ['spazieren', 'Spazierengehen', 'Draußen', [2.8, 3.5, 4.5], 'geh'], ['walking', 'Nordic Walking', 'Draußen', [4.8, 6, 7], 'geh'],
  ['rad', 'Radfahren', 'Draußen', [5, 7, 10], 'rad'], ['ebike', 'E-Bike', 'Draußen', [3.5, 4.5, 6], ''],
  ['mtb', 'Mountainbike', 'Draußen', [6, 8.5, 11], ''], ['inliner', 'Inlineskaten', 'Draußen', [6, 8, 11], ''],
  ['garten', 'Gartenarbeit', 'Draußen', [2.8, 4, 5.5], ''], ['reiten', 'Reiten', 'Draußen', [3.5, 5.5, 7], ''],
  ['ski', 'Skilanglauf', 'Draußen', [6.8, 9, 12], ''], ['paddeln', 'Paddeln', 'Draußen', [2.8, 5, 8], ''],
  ['kraft', 'Krafttraining', 'Studio', [3.5, 5, 6], ''], ['laufband', 'Laufband', 'Studio', [4.5, 8.5, 11], 'lauf'],
  ['crosstrainer', 'Crosstrainer', 'Studio', [4.5, 6, 8], ''], ['ergometer', 'Fahrrad-Ergometer', 'Studio', [4.5, 7, 9], ''],
  ['rudern', 'Rudergerät', 'Studio', [5, 7, 10], ''], ['stepper', 'Stepper / Treppe', 'Studio', [5, 7.5, 9.3], ''],
  ['spinning', 'Spinning-Kurs', 'Studio', [7, 8.8, 11], ''],
  ['homeworkout', 'Eigengewicht-Training', 'Zu Hause', [3.5, 4.5, 7], ''], ['hiit', 'HIIT / Zirkel', 'Zu Hause', [6, 8, 10], ''],
  ['yoga', 'Yoga', 'Zu Hause', [2.3, 3, 4], ''], ['pilates', 'Pilates', 'Zu Hause', [2.5, 3, 4], ''],
  ['dehnen', 'Dehnen', 'Zu Hause', [2, 2.3, 2.8], ''], ['seil', 'Seilspringen', 'Zu Hause', [8.5, 11, 12], ''],
  ['tanzen', 'Tanzen', 'Zu Hause', [3, 5, 7.5], ''], ['putzen', 'Hausputz', 'Zu Hause', [2.3, 3.3, 4], ''],
  ['schwimmen', 'Schwimmen', 'Vereine und Spiele', [5, 7, 9.8], ''], ['fussball', 'Fußball', 'Vereine und Spiele', [6, 7.5, 10], ''],
  ['handball', 'Handball', 'Vereine und Spiele', [6, 8, 12], ''], ['tennis', 'Tennis', 'Vereine und Spiele', [5, 7, 8], ''],
  ['badminton', 'Badminton', 'Vereine und Spiele', [4.5, 5.5, 7], ''], ['volleyball', 'Volleyball', 'Vereine und Spiele', [3, 4, 6], ''],
  ['tischtennis', 'Tischtennis', 'Vereine und Spiele', [3, 4, 5.5], ''], ['basketball', 'Basketball', 'Vereine und Spiele', [5, 6.5, 8], ''],
  ['boxen', 'Boxen / Kampfsport', 'Vereine und Spiele', [5.5, 7.8, 10.3], ''], ['klettern', 'Klettern', 'Vereine und Spiele', [5, 6.5, 8], ''],
  ['anderes', 'Andere Aktivität', 'Vereine und Spiele', [3, 5, 7.5], '']
].map(([id, n, g, met, art]) => ({ id, n, g, met, art }));

/* Übungen: id|Name|Muskel|Ort (S Studio, H zu Hause ohne Geräte, K zu Hause mit Kurzhanteln)|Einheit (w Wiederholungen, s Sekunden)|Gewicht (1 ja)|Bewegungsmuster|Ausführung */
const UEBUNGEN = `
kniebeuge|Kniebeuge mit Langhantel|Beine|S|w|1|knie|Füße schulterbreit, Rücken gerade. Hüfte nach hinten und unten, Knie zeigen in Richtung der Zehen.
beinpresse|Beinpresse|Beine|S|w|1|knie|Füße mittig aufsetzen, langsam senken. Der untere Rücken bleibt am Polster, die Knie oben nicht ganz durchstrecken.
beinstrecker|Beinstrecker|Beine|S|w|1|knie2|Knie auf Höhe der Drehachse. Oben kurz halten, langsam ablassen.
rumheben|Rumänisches Kreuzheben|Beine hinten|S|w|1|huefte|Knie leicht gebeugt, Hüfte nach hinten schieben. Hantel nah am Bein, Rücken gerade.
beinbeuger|Beinbeuger|Beine hinten|S|w|1|huefte2|Fersen zum Gesäß ziehen, Becken bleibt liegen, langsam zurück.
hipthrust|Hüftheben mit Langhantel|Gesäß|S|w|1|huefte2|Schulterblätter auf der Bank, Hüfte heben bis zur geraden Linie, Gesäß anspannen.
waden|Wadenheben am Gerät|Waden|S|w|1|waden|Voller Weg: tief dehnen, oben eine Sekunde halten.
bankdruecken|Bankdrücken|Brust|S|w|1|druckH|Schulterblätter zusammen, Stange zur unteren Brust senken, Füße fest am Boden.
brustpresse|Brustpresse|Brust|S|w|1|druckH2|Griffe auf Brusthöhe, Schultern tief, gleichmäßig drücken.
schraegbank|Schrägbankdrücken mit Kurzhanteln|Brust|S|w|1|druckH2|Bank auf 30 Grad. Hanteln seitlich der Brust senken, oben zusammenführen.
butterfly|Butterfly am Gerät|Brust|S|w|1|brust|Ellenbogen leicht gebeugt, Arme vor der Brust schließen, langsam öffnen.
schulterdruecken|Schulterdrücken am Gerät|Schultern|S|w|1|druckV|Rücken am Polster, über den Kopf drücken, nicht ins Hohlkreuz gehen.
seitheben|Seitheben mit Kurzhanteln|Schultern|SK|w|1|seit|Arme bis Schulterhöhe heben, Ellenbogen führt, kein Schwung.
latzug|Latzug|Rücken|S|w|1|zugV|Stange zur oberen Brust ziehen, Ellenbogen nach unten, Schultern tief.
klimmzugmaschine|Klimmzug mit Unterstützung|Rücken|S|w|1|zugV2|Aus gestreckten Armen hochziehen, langsam ablassen. Das Gewicht ist hier die Unterstützung.
rudern_kabel|Rudern am Kabelzug|Rücken|S|w|1|zugH|Aufrecht sitzen, Griff zum Bauch ziehen, Schulterblätter zusammen.
rudern_lh|Langhantelrudern|Rücken|S|w|1|zugH2|Oberkörper vorgebeugt, Rücken gerade, Stange zum Bauchnabel.
facepull|Face Pull am Kabel|Hintere Schulter|S|w|1|hinten|Seil zum Gesicht ziehen, Ellenbogen hoch, Hände auseinander.
bizeps_kabel|Bizepscurls am Kabel|Bizeps|S|w|1|bizeps|Ellenbogen bleiben am Körper, ohne Schwung beugen.
trizeps_kabel|Trizepsdrücken am Kabel|Trizeps|S|w|1|trizeps|Ellenbogen fest an der Seite, unten ganz strecken.
bauchmaschine|Bauchpresse am Gerät|Bauch|S|w|1|rumpf2|Mit dem Bauch einrollen, nicht mit den Armen ziehen.
goblet|Goblet-Kniebeuge|Beine|K|w|1|knie|Hantel vor der Brust halten, tief in die Hocke, Fersen am Boden.
ausfall_kh|Ausfallschritte mit Kurzhanteln|Beine|SK|w|1|knie2|Großer Schritt, hinteres Knie fast zum Boden. Zahl gilt je Bein.
rumheben_kh|Rumänisches Kreuzheben mit Kurzhanteln|Beine hinten|K|w|1|huefte|Hanteln an den Beinen entlang führen, Hüfte nach hinten, Rücken gerade.
bruecke_kh|Beckenheben mit Hantel|Gesäß|K|w|1|huefte2|Hantel auf die Hüfte legen, Becken heben, oben zwei Sekunden halten.
boden_druecken|Bodendrücken mit Kurzhanteln|Brust|K|w|1|druckH|Auf dem Rücken liegend drücken, Oberarme setzen kurz auf dem Boden auf.
schulter_kh|Schulterdrücken mit Kurzhanteln|Schultern|K|w|1|druckV|Im Stand oder Sitz über den Kopf drücken, Bauch fest.
rudern_kh|Einarmiges Rudern|Rücken|K|w|1|zugH|Auf einem Stuhl abstützen, Hantel zur Hüfte ziehen. Zahl gilt je Arm.
pullover_kh|Überzüge mit Kurzhantel|Rücken|K|w|1|zugV|Auf dem Rücken, Hantel mit fast gestreckten Armen hinter den Kopf und zurück.
reverse_kh|Vorgebeugtes Seitheben|Hintere Schulter|K|w|1|hinten|Oberkörper vor, Arme zur Seite heben, Schulterblätter zusammen.
curls_kh|Bizepscurls mit Kurzhanteln|Bizeps|K|w|1|bizeps|Ohne Schwung beugen, langsam absenken.
trizeps_kh|Trizepsstrecken über Kopf|Trizeps|K|w|1|trizeps|Hantel hinter dem Kopf senken, Ellenbogen zeigen nach vorn.
waden_kh|Wadenheben mit Kurzhanteln|Waden|K|w|1|waden|Auf einer Stufe, Ferse tief senken, oben halten.
squat|Kniebeuge ohne Gewicht|Beine|H|w|0|knie|Hüfte nach hinten und unten, Fersen bleiben am Boden, Brust aufrecht.
ausfall|Ausfallschritte rückwärts|Beine|H|w|0|knie2|Schritt nach hinten, Knie fast zum Boden. Zahl gilt je Bein.
bruecke|Beckenheben|Gesäß|HK|w|0|huefte|Rückenlage, Fersen in den Boden, Hüfte heben und zwei Sekunden halten.
bruecke_ein|Beckenheben einbeinig|Gesäß|H|w|0|huefte2|Ein Bein gestreckt, Becken bleibt gerade. Zahl gilt je Bein.
waden_h|Wadenheben auf der Stufe|Waden|H|w|0|waden|Ferse tief senken, hoch auf die Zehen, oben halten.
liegestuetz|Liegestütze|Brust|HK|w|0|druckH2|Körper bildet eine Linie, Ellenbogen schräg nach hinten. Leichter: auf den Knien.
liegestuetz_erh|Liegestütze erhöht|Brust|H|w|0|druckH|Hände auf Sofa oder Tisch, Körper gerade. Je höher, desto leichter.
pike|Pike-Liegestütze|Schultern|H|w|0|druckV|Hüfte hoch, Kopf zwischen den Händen Richtung Boden senken.
handtuch|Rudern unter dem Tisch|Rücken|H|w|0|zugH|Unter einen stabilen, schweren Tisch legen, Kante greifen, Brust zur Kante ziehen. Vorher prüfen, ob er kippt.
schwimmer|Schwimmer in Bauchlage|Rücken|HK|w|0|zugV|Brust leicht anheben, Arme von vorn zur Hüfte ziehen, Schulterblätter zusammen.
superman|Superman|Unterer Rücken|HK|s|0|hinten|In Bauchlage Arme und Beine leicht anheben und halten, Blick zum Boden.
dips|Dips am Stuhl|Trizeps|H|w|0|trizeps|Hände an der Stuhlkante, Ellenbogen nach hinten beugen. Stuhl an die Wand stellen.
planke|Unterarmstütz|Bauch|SHK|s|0|rumpf|Ellenbogen unter den Schultern, Körper gerade, Bauch und Gesäß fest.
seitstuetz|Seitstütz|Bauch seitlich|SHK|s|0|rumpf2|Körper seitlich in einer Linie. Zeit gilt je Seite.
deadbug|Dead Bug|Bauch|SHK|w|0|rumpf3|Rückenlage, gegengleich Arm und Bein strecken, unterer Rücken bleibt am Boden.
climber|Bergsteiger|Bauch und Ausdauer|HK|s|0|kondi|In der Liegestützposition die Knie abwechselnd zügig zur Brust ziehen.
burpee|Burpees|Ganzer Körper|H|w|0|kondi2|Hocke, Liegestützposition, zurück, Strecksprung. Leichter: ohne Sprung.
kreuzheben|Kreuzheben mit Langhantel|Beine hinten|S|w|1|huefte|Stange dicht am Schienbein, Rücken gerade, aus den Beinen hochdrücken. Lass dir die Technik zeigen.
bulgarisch|Bulgarische Kniebeuge|Beine|SK|w|1|knie2|Hinterer Fuß auf einer Bank, vorderes Knie bleibt über dem Fuß. Zahl gilt je Bein.
hackenschmidt|Hackenschmidt-Kniebeuge|Beine|S|w|1|knie|Rücken fest am Polster, langsam senken, Fersen bleiben auf der Platte.
abduktion|Abduktoren am Gerät|Gesäß|S|w|1|huefte2|Aufrecht sitzen, Knie nach außen drücken, langsam zurück.
dips_barren|Dips am Barren|Trizeps|S|w|0|trizeps|Oberkörper leicht vor, Ellenbogen nach hinten beugen, Schultern tief halten.
hammercurls|Hammercurls|Bizeps|SK|w|1|bizeps|Daumen zeigen nach oben, Ellenbogen bleiben am Körper, ohne Schwung.
`.trim().split('\n').map(z => { const [id, n, m, ort, e, kg, muster, tipp] = z.split('|'); return { id, n, m, ort, e, kg: kg === '1', muster, tipp, ...(id === 'klimmzugmaschine' ? { hilfe: true } : {}) }; });
if (typeof module !== 'undefined') module.exports = { LEBENSMITTEL, AKTIVITAETEN, UEBUNGEN };
