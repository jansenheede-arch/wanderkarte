/* Flott: Kurse. Jede Bewegung: [Kennung, Name, Ziel, Anleitung, 1 = beide Seiten]. Der Clip liegt unter clips/<Kennung>.mp4, Ausnahmen in CLIP. */
const CLIP = { ausfall_y: 'ausfall_t', rueckfall: 'ausfall', bb_bruecke: 'bruecke_y', bb_schnell: 'bb_sitz', bb_aufzug: 'bb_liegen', bb_hocke: 'squat', butterfly: 'butterfly_kabel', rumheben_kh: 'rumheben' };
/* Echte Aufnahmen von wger.de. Alle anderen Clips zeigen die computererzeugte Trainerin. */
const ECHT = new Set('kniebeuge beinpresse rumheben beinbeuger hipthrust waden bankdruecken brustpresse schraegbank schulterdruecken seitheben latzug klimmzugmaschine rudern_kabel rudern_lh facepull bizeps_kabel trizeps_kabel ausfall_kh schulter_kh rudern_kh pullover_kh reverse_kh curls_kh trizeps_kh kreuzheben bulgarisch hammercurls hackenschmidt abduktion dips_barren butterfly_kabel'.split(' '));
const clipName = id => CLIP[id] || id;
const BEWEGUNGEN = [
  ['berg', 'Berghaltung', 'Haltung', 'Steh aufrecht, Füße hüftbreit. Hebe beim Einatmen die Arme, senke sie beim Ausatmen. Schultern bleiben tief.'],
  ['vorbeuge', 'Stehende Vorbeuge', 'Beine hinten, Rücken', 'Beuge dich aus der Hüfte nach vorn und lass Kopf und Arme hängen. Knie dürfen gebeugt sein.'],
  ['hund', 'Herabschauender Hund', 'Rückseite, Schultern', 'Aus dem Vierfüßler die Hüfte nach oben hinten schieben. Hände fest am Boden, Rücken lang. Knie dürfen gebeugt bleiben.'],
  ['brett', 'Brett', 'Bauch, Schultern', 'Hände unter den Schultern, Körper bildet eine gerade Linie. Bauch fest, ruhig weiteratmen. Leichter: Knie absetzen.'],
  ['kobra', 'Kobra', 'Rücken, Brust', 'Bauchlage, Hände neben der Brust. Hebe das Brustbein aus der Rückenkraft, Ellenbogen nah am Körper, Schultern weg von den Ohren.'],
  ['katze', 'Katze und Kuh', 'Wirbelsäule', 'Im Vierfüßlerstand: beim Ausatmen den Rücken rund machen, beim Einatmen Brust und Blick heben. Langsam im Atemrhythmus.'],
  ['kind', 'Kindhaltung', 'Rücken, Entspannung', 'Setz dich auf die Fersen, Oberkörper auf die Oberschenkel, Arme nach vorn. Atme tief in den Rücken.'],
  ['krieger1', 'Krieger I', 'Beine, Hüfte', 'Großer Schritt nach vorn, vorderes Knie über dem Fuß. Hinteres Bein gestreckt, Arme nach oben.', 1],
  ['krieger2', 'Krieger II', 'Beine, Schultern', 'Weiter Schritt, vorderes Knie gebeugt, Arme waagerecht nach vorn und hinten. Blick über die vordere Hand.', 1],
  ['baum', 'Baum', 'Gleichgewicht', 'Verlagere das Gewicht auf ein Bein, den anderen Fuß an die Wade oder den Oberschenkel, nicht ans Knie. Blick auf einen festen Punkt.', 1],
  ['stuhl', 'Stuhl', 'Beine, Rücken', 'Beuge die Knie, als würdest du dich setzen. Gewicht auf den Fersen, Arme nach oben, Rücken lang.'],
  ['ausfall_y', 'Tiefer Ausfallschritt', 'Hüftbeuger', 'Hinteres Knie am Boden, Hüfte nach vorn unten sinken lassen. Oberkörper aufrecht, Gesäß leicht anspannen.', 1],
  ['bruecke_y', 'Schulterbrücke', 'Gesäß, Rücken', 'Rückenlage, Füße aufgestellt. Rolle das Becken Wirbel für Wirbel hoch, halte und rolle langsam ab.'],
  ['knie', 'Knie zur Brust', 'Unterer Rücken, Gesäß', 'Rückenlage, ein Knie mit beiden Händen zur Brust ziehen. Das andere Bein bleibt lang am Boden.', 1],
  ['boot', 'Boot', 'Bauch', 'Lehne dich mit geradem Rücken zurück und hebe die Beine. Leichter: Knie gebeugt lassen.'],
  ['ruhe', 'Schlussentspannung', 'Entspannung', 'Leg dich bequem auf den Rücken, Arme neben dem Körper. Schließ die Augen und lass den Atem fließen.'],
  ['sitzbeuge', 'Vorbeuge im Sitzen', 'Beine hinten, Rücken', 'Beine lang, aus der Hüfte nach vorn beugen, bis es hinten zieht. Nicht federn, Rücken möglichst lang.'],
  ['halbspagat', 'Halbspagat', 'Beine hinten', 'Hinteres Knie am Boden, vorderes Bein lang auf der Ferse. Hüfte bleibt über dem hinteren Knie, mit langem Rücken nach vorn neigen.', 1],
  ['spagat', 'Längsspagat', 'Beine hinten, Hüftbeuger', 'Vorderes Bein lang nach vorn, hinteres lang nach hinten. Nur so tief sinken, wie du ruhig atmen kannst. Hände oder feste Kissen tragen das Gewicht.', 1],
  ['spagat_q', 'Querspagat im Sitzen', 'Oberschenkel innen', 'Aufrecht sitzen und die Beine weit öffnen, Knie und Zehen zeigen nach oben. Aus der Hüfte nach vorn neigen.'],
  ['oberschenkel', 'Oberschenkel vorn', 'Oberschenkel vorn', 'Auf einem Bein stehen, Ferse zum Gesäß ziehen, Knie nebeneinander. Halt dich bei Bedarf an der Wand fest.', 1],
  ['beinhinten', 'Oberschenkel hinten', 'Oberschenkel hinten', 'Ein Bein gestreckt nach vorn auf die Ferse, das andere beugen. Mit geradem Rücken nach vorn lehnen.', 1],
  ['wade', 'Wade an der Wand', 'Waden', 'Hände an die Wand, ein Bein weit nach hinten. Hintere Ferse am Boden lassen und die Hüfte nach vorn schieben.', 1],
  ['brust', 'Brust öffnen', 'Brust, Schultern', 'Hände hinter dem Rücken verschränken, Schulterblätter zusammen, Arme sanft nach hinten oben heben.'],
  ['schulter', 'Schulter dehnen', 'Hintere Schulter', 'Einen Arm gestreckt vor die Brust führen und mit dem anderen heranziehen. Schulter tief lassen.', 1],
  ['trizeps_d', 'Trizeps über Kopf', 'Trizeps', 'Einen Arm heben, Unterarm hinter den Kopf. Mit der anderen Hand den Ellenbogen sanft ziehen.', 1],
  ['nacken', 'Nacken seitlich', 'Nacken', 'Neige den Kopf langsam zur Seite, bis es am Hals zieht. Die Gegenschulter bleibt tief. Nicht kreisen, nicht ziehen.'],
  ['seite', 'Seitbeuge', 'Seite, Rücken', 'Arme nach oben, langsam zur Seite lang machen. Beide Füße bleiben fest am Boden.'],
  ['marsch', 'Marschieren', 'Aufwärmen', 'Auf der Stelle gehen, Knie locker heben, Arme schwingen mit. Federnd bleiben.'],
  ['steptouch', 'Step Touch', 'Ganzer Körper', 'Schritt zur Seite, den anderen Fuß heransetzen. Arme öffnen und schließen im Takt.'],
  ['merengue', 'Merengue', 'Hüfte, Beine', 'Kleine Schritte auf der Stelle, abwechselnd ein Knie beugen. Die Hüfte schwingt dadurch von selbst.'],
  ['salsa', 'Salsa zur Seite', 'Beine, Hüfte', 'Schritt zur Seite, zurück in die Mitte, kurz warten. Dann zur anderen Seite. Zähle: 1, 2, 3, Pause.'],
  ['cumbia', 'Cumbia-Rückschritt', 'Beine', 'Ein Fuß tippt nach hinten, der Körper dreht leicht mit. Zurück zur Mitte und Seite wechseln.'],
  ['squatwippe', 'Kniebeuge mit Wippen', 'Beine, Gesäß', 'Breiter Stand, in die Hocke gehen und zweimal federn. Knie zeigen nach außen, Rücken bleibt gerade.'],
  ['armwelle', 'Arme hoch und Schritt', 'Schultern, Ausdauer', 'Bei jedem Schritt zur Seite einen Arm nach oben strecken. Bauch bleibt fest.'],
  ['sprung', 'Hampelmann im Takt', 'Ausdauer', 'Beine auf und zu, Arme schwingen hoch. Leichter: abwechselnd nur zur Seite tippen.'],
  ['hundred', 'Hundert', 'Bauch', 'Beine schräg heben, Kopf und Schultern leicht abheben. Mit gestreckten Armen klein pumpen: fünf Takte ein-, fünf Takte ausatmen. Leichter: Knie gebeugt.'],
  ['rollup', 'Aufrollen', 'Bauch, Wirbelsäule', 'Aus der Rückenlage Wirbel für Wirbel aufrollen und genauso langsam ablegen. Kein Schwung. Leichter: Knie beugen und die Oberschenkel halten.'],
  ['einbein', 'Einbeinige Streckung', 'Bauch', 'Kopf und Schultern abgehoben, ein Knie heranziehen, das andere Bein lang. Im Atemrhythmus wechseln. Leichter: Kopf ablegen.'],
  ['crisscross', 'Diagonales Einrollen', 'Seitliche Bauchmuskeln', 'Hände am Hinterkopf, Schulter zum gegenüberliegenden Knie drehen. Aus dem Bauch drehen, nicht am Kopf ziehen.'],
  ['beinkreise', 'Beinkreise', 'Hüfte, Bauch', 'Rückenlage, ein Bein nach oben, kleine Kreise ziehen. Das Becken bleibt ruhig. Leichter: Knie leicht beugen.', 1],
  ['sidekick', 'Beinschwung in Seitlage', 'Hüfte, Gesäß', 'Seitlage, oberes Bein auf Hüfthöhe vor und zurück führen. Der Rumpf bleibt ganz still.', 1],
  ['saw', 'Säge', 'Rücken, Beine hinten', 'Im Grätschsitz drehen und mit der Hand am gegenüberliegenden Fuß vorbeistreichen. Beide Sitzknochen bleiben am Boden.'],
  ['swimming', 'Schwimmen', 'Rücken, Gesäß', 'Bauchlage, Arme und Beine leicht anheben und gegengleich paddeln. Blick zum Boden. Leichter: nur die Beine.'],
  ['beinsenken', 'Beine senken', 'Unterer Bauch', 'Rückenlage, Beine nach oben. Langsam nur so tief senken, wie der untere Rücken am Boden bleibt. Leichter: Knie beugen.'],
  ['crunch', 'Bauchpresse', 'Bauch', 'Füße aufgestellt, Hände am Kopf. Schultern vom Boden lösen, ausatmen, langsam zurück. Der Kopf bleibt locker.'],
  ['kickback', 'Beinheben im Vierfüßler', 'Gesäß', 'Im Vierfüßler ein gebeugtes Bein nach hinten oben drücken, bis der Oberschenkel waagerecht ist. Kein Hohlkreuz.', 1],
  ['hydrant', 'Seitliches Beinheben', 'Gesäß seitlich, Hüfte', 'Im Vierfüßler ein gebeugtes Bein zur Seite heben. Das Becken bleibt gerade, die Arme gestreckt.', 1],
  ['muschel', 'Muschel', 'Gesäß seitlich', 'Seitlage, Knie gebeugt, Füße zusammen. Oberes Knie öffnen, ohne dass das Becken nach hinten kippt.', 1],
  ['beinheben', 'Beinheben in Seitlage', 'Oberschenkel außen, Hüfte', 'Seitlage, oberes Bein gestreckt heben und langsam senken. Die Zehen zeigen nach vorn.', 1],
  ['sumo', 'Breite Kniebeuge', 'Oberschenkel innen, Gesäß', 'Breiter Stand, Zehen nach außen. Gerade nach unten beugen, die Knie folgen den Zehen.'],
  ['standkick', 'Bein nach hinten im Stand', 'Gesäß', 'Leicht vorbeugen, ein Bein gestreckt nach hinten heben. Bei Bedarf an einer Wand festhalten.', 1],
  ['squat', 'Kniebeuge', 'Beine, Gesäß', 'Hüfte nach hinten und unten, Fersen bleiben am Boden, Brust aufrecht. Leichter: auf einen Stuhl setzen und aufstehen.'],
  ['bruecke', 'Beckenheben', 'Gesäß', 'Rückenlage, Fersen in den Boden, Hüfte heben, oben zwei Sekunden halten.'],
  ['bruecke_ein', 'Beckenheben einbeinig', 'Gesäß', 'Ein Bein gestreckt, das Becken bleibt gerade. Leichter: beide Füße am Boden lassen.', 1],
  ['rueckfall', 'Ausfallschritt rückwärts', 'Beine, Gesäß', 'Schritt nach hinten, Knie fast zum Boden, Seite wechseln. Leichter: kleinerer Schritt.'],
  ['planke', 'Unterarmstütz', 'Bauch', 'Ellenbogen unter den Schultern, Körper gerade. Leichter: Knie absetzen.'],
  ['seitstuetz', 'Seitstütz', 'Seitlicher Bauch', 'Körper seitlich in einer Linie, Hüfte hoch. Leichter: unteres Knie am Boden.', 1],
  ['deadbug', 'Käfer', 'Tiefer Bauch', 'Rückenlage, gegengleich Arm und Bein strecken. Der untere Rücken bleibt am Boden.'],
  ['climber', 'Bergsteiger', 'Bauch, Ausdauer', 'In der Liegestützposition die Knie abwechselnd zur Brust ziehen. Leichter: langsam gehen statt laufen.'],
  ['bb_liegen', 'Beckenboden im Liegen', 'Beckenboden', 'Füße aufgestellt. Beim Ausatmen Beckenboden sanft schließen und nach innen oben heben, etwa fünf Sekunden halten, dann ganz loslassen. Bauch, Gesäß und Oberschenkel bleiben locker.'],
  ['bb_sitz', 'Beckenboden im Sitzen', 'Beckenboden', 'Aufrecht sitzen. Stell dir vor, du hältst Wasser und Winde zurück. Beim Ausatmen anspannen, beim Einatmen vollständig lösen.'],
  ['bb_stand', 'Beckenboden im Stehen', 'Beckenboden im Alltag', 'Hüftbreit stehen, Knie locker. Kurz anspannen, zwei Sekunden halten, lösen. Hilft vor dem Heben, Husten oder Niesen.'],
  ['bb_vier', 'Beckenboden im Vierfüßler', 'Beckenboden, tiefer Bauch', 'Rücken lang. Beim Ausatmen Beckenboden und Unterbauch sanft nach innen ziehen, beim Einatmen loslassen. Weiteratmen, nicht pressen.'],
  ['bb_bruecke', 'Beckenboden mit Beckenheben', 'Beckenboden, Gesäß', 'Erst Beckenboden anspannen, dann das Becken heben. Oben weiteratmen, unten vollständig lösen.'],
  ['bb_schnell', 'Schnelle Kegel', 'Beckenboden, Reaktion', 'Aufrecht sitzen. Beckenboden kurz und kräftig anspannen und sofort wieder ganz lösen. Nicht die Luft anhalten.'],
  ['bb_aufzug', 'Aufzug', 'Beckenboden, Kontrolle', 'Stell dir einen Aufzug vor: in drei Stufen immer etwas stärker anspannen, kurz oben bleiben, in drei Stufen wieder lösen.'],
  ['bb_hocke', 'Kegel mit Kniebeuge', 'Beckenboden, Beine', 'Vor dem Hochkommen Beckenboden anspannen und ausatmen, beim Absenken lösen und einatmen.']
].map(([id, n, ziel, tipp, wechsel]) => ({ id, n, ziel, tipp, wechsel: !!wechsel }));
const bewegung = id => BEWEGUNGEN.find(b => b.id === id);
const KURSARTEN = {
  Yoga: 'Beweglichkeit, Kraft und ruhiger Atem.',
  Pilates: 'Langsame, genaue Übungen für die Körpermitte.',
  'Bauch, Beine, Po': 'Kräftigt genau diese Bereiche. Fett an einer bestimmten Stelle lässt sich damit nicht wegtrainieren, das gelingt nur über das Körpergewicht insgesamt. Die Muskeln darunter werden aber fester.',
  'Kegelübungen': 'Beckenbodentraining für Männer, umgangssprachlich auch Potenzmuskel-Training. Die Übungen eignen sich genauso für Frauen. Nach einer Operation oder Geburt und bei Schmerzen erst ärztlich oder physiotherapeutisch abklären.',
  Dehnen: 'Bis es zieht, nie bis es schmerzt.',
  Tanz: 'Einfache Latin-Schritte für die Ausdauer, ähnlich wie Zumba.'
};
/* Programme: [Bewegung, Sekunden]; Bewegungen mit zwei Seiten zählen je Seite */
const PROGRAMME = [
  {"id":"y1","art":"Yoga","t":"yoga","stufe":0,"n":"Sanfter Morgen","k":"Wach werden und beweglich in den Tag","p":[["berg",45],["seite",45],["katze",60],["hund",40],["ausfall_y",30],["kobra",40],["kind",45],["vorbeuge",40],["berg",30]]},
  {"id":"y2","art":"Yoga","t":"yoga","stufe":1,"n":"Sonnengruß","k":"Fließend, drei Runden","p":[["berg",20],["vorbeuge",25],["brett",20],["kobra",25],["hund",35],["ausfall_y",20],["vorbeuge",20],["berg",15],["berg",20],["vorbeuge",25],["brett",20],["kobra",25],["hund",35],["ausfall_y",20],["vorbeuge",20],["berg",15],["berg",20],["vorbeuge",25],["brett",20],["kobra",25],["hund",35],["ausfall_y",20],["vorbeuge",20],["berg",15]]},
  {"id":"y3","art":"Yoga","t":"yoga","stufe":1,"n":"Kraft und Balance","k":"Stehhaltungen für Beine und Mitte","p":[["berg",30],["stuhl",35],["krieger1",35],["krieger2",35],["baum",35],["brett",30],["boot",30],["hund",40],["bruecke_y",45],["kind",45],["ruhe",60]]},
  {"id":"y4","art":"Yoga","t":"yoga","stufe":0,"n":"Abend und Schlaf","k":"Ruhig, fast alles am Boden","p":[["katze",60],["kind",60],["sitzbeuge",60],["bruecke_y",45],["knie",45],["ruhe",180]]},
  {"id":"s1","art":"Dehnen","t":"dehnen","stufe":0,"n":"Nach dem Laufen","k":"Beine und Hüfte, auch nach dem Wandern","p":[["wade",30],["oberschenkel",30],["beinhinten",30],["ausfall_y",30],["knie",30]]},
  {"id":"s2","art":"Dehnen","t":"dehnen","stufe":0,"n":"Ganzer Körper","k":"Nach dem Krafttraining","p":[["brust",40],["schulter",30],["trizeps_d",30],["seite",40],["oberschenkel",30],["beinhinten",30],["ausfall_y",30],["sitzbeuge",40],["kind",45]]},
  {"id":"s3","art":"Dehnen","t":"dehnen","stufe":0,"n":"Nacken und Schultern","k":"Kurze Pause vom Schreibtisch","p":[["nacken",60],["schulter",30],["trizeps_d",30],["brust",45],["seite",45]]},
  {"id":"t1","art":"Tanz","t":"tanzen","stufe":0,"n":"Latin-Tanz zum Einstieg","k":"Zumba-ähnlich, einfache Schritte","p":[["marsch",60],["steptouch",60],["merengue",60],["salsa",75],["steptouch",45],["cumbia",60],["armwelle",60],["merengue",60],["salsa",60],["marsch",60],["seite",45],["vorbeuge",30]]},
  {"id":"t2","art":"Tanz","t":"tanzen","stufe":2,"n":"Latin-Tanz mit Tempo","k":"Zumba-ähnlich, schweißtreibend","p":[["marsch",60],["steptouch",60],["merengue",75],["squatwippe",45],["salsa",75],["armwelle",60],["sprung",40],["cumbia",75],["marsch",30],["steptouch",60],["merengue",75],["squatwippe",45],["salsa",75],["armwelle",60],["sprung",40],["cumbia",75],["marsch",30],["marsch",60],["seite",45],["vorbeuge",40],["oberschenkel",25]]},
  { id: 'p1', art: 'Pilates', t: 'pilates', stufe: 0, n: 'Pilates zum Einstieg', k: 'Grundübungen in ruhigem Tempo', p: [['katze', 45], ['bruecke', 45], ['deadbug', 45], ['beinkreise', 30], ['crunch', 40], ['muschel', 35], ['swimming', 30], ['kind', 40]] },
  { id: 'p2', art: 'Pilates', t: 'pilates', stufe: 1, n: 'Starke Mitte', k: 'Bauch, Rücken und Haltung', p: [['hundred', 50], ['rollup', 50], ['einbein', 45], ['beinkreise', 30], ['crisscross', 40], ['saw', 50], ['sidekick', 35], ['swimming', 40], ['planke', 35], ['kind', 40]] },
  { id: 'p3', art: 'Pilates', t: 'pilates', stufe: 2, n: 'Pilates fordernd', k: 'Zwei Runden, wenig Pause', p: [...Array(2).fill([['hundred', 60], ['rollup', 55], ['einbein', 50], ['crisscross', 45], ['beinsenken', 40], ['seitstuetz', 30], ['swimming', 45]]).flat(), ['saw', 50], ['kind', 45]] },
  { id: 'b1', art: 'Bauch, Beine, Po', t: 'homeworkout', stufe: 0, n: 'Sanft formen', k: 'Alles am Boden, gelenkschonend', p: [['bruecke', 45], ['muschel', 35], ['beinheben', 30], ['kickback', 30], ['crunch', 40], ['deadbug', 40], ['knie', 25]] },
  { id: 'b2', art: 'Bauch, Beine, Po', t: 'homeworkout', stufe: 1, n: 'Po und Oberschenkel', k: 'Für Gesäß, Innen- und Außenseite', p: [['marsch', 60], ['squat', 45], ['sumo', 45], ['rueckfall', 45], ['standkick', 30], ['kickback', 35], ['hydrant', 35], ['bruecke_ein', 30], ['beinheben', 35], ['oberschenkel', 25], ['ausfall_y', 25]] },
  { id: 'b3', art: 'Bauch, Beine, Po', t: 'homeworkout', stufe: 2, n: 'Rundum fordernd', k: 'Zwei Runden mit Tempo', p: [['marsch', 60], ...Array(2).fill([['squat', 50], ['sumo', 45], ['rueckfall', 50], ['kickback', 35], ['hydrant', 30], ['bruecke_ein', 30], ['crisscross', 40], ['beinsenken', 35], ['climber', 30], ['planke', 40]]).flat(), ['kind', 45]] },
  { id: 's4', art: 'Dehnen', t: 'dehnen', stufe: 0, n: 'Der Weg zum Spagat', k: 'Vorstufen für Einsteiger, drei- bis viermal in der Woche', p: [['marsch', 90], ['squat', 40], ['beinhinten', 30], ['ausfall_y', 40], ['halbspagat', 45], ['sitzbeuge', 45], ['spagat_q', 60], ['kind', 40]] },
  { id: 's5', art: 'Dehnen', t: 'dehnen', stufe: 2, n: 'Spagat vertiefen', k: 'Längs und quer, erst nach einigen Wochen mit den Vorstufen', p: [['marsch', 90], ['sprung', 30], ['squat', 40], ['rueckfall', 40], ['hund', 40], ['ausfall_y', 45], ['halbspagat', 45], ['spagat', 45], ['oberschenkel', 25], ['spagat', 60], ['spagat_q', 90], ['knie', 30], ['kind', 45]] },
  { id: 'k1', art: 'Kegelübungen', t: 'pilates', stufe: 0, n: 'Kegel 1: Muskel finden', k: 'Woche 1 bis 2, täglich. Anspannen und vor allem loslassen lernen', p: [['bb_liegen', 90], ['bb_sitz', 60], ['bb_vier', 60], ['bb_liegen', 60], ['kind', 40]] },
  { id: 'k2', art: 'Kegelübungen', t: 'pilates', stufe: 1, n: 'Kegel 2: Kraft aufbauen', k: 'Ab Woche 3, drei- bis viermal in der Woche', p: [['katze', 40], ['bb_liegen', 60], ['bb_schnell', 40], ['bb_bruecke', 60], ['bb_vier', 60], ['deadbug', 45], ['bb_aufzug', 60], ['bb_stand', 60], ['kind', 40]] },
  { id: 'k4', art: 'Kegelübungen', t: 'pilates', stufe: 2, n: 'Kegel 3: Komplettprogramm', k: 'Ab Woche 7. Beckenboden mit Gesäß, Rumpf, Hüfte und Beinen', p: [['marsch', 60], ['katze', 40], ['bb_aufzug', 60], ['bb_schnell', 45], ['bb_bruecke', 60], ['bruecke_ein', 25], ['muschel', 30], ['deadbug', 45], ['bb_hocke', 60], ['bb_stand', 60], ['bb_schnell', 45], ['ausfall_y', 30], ['kind', 45]] },
  { id: 'k3', art: 'Kegelübungen', t: 'pilates', stufe: 0, n: 'Kegel für zwischendurch', k: 'Im Sitzen und Stehen, unauffällig und überall möglich', p: [['bb_sitz', 60], ['bb_schnell', 40], ['bb_stand', 60], ['bb_sitz', 40]] }
];
/* Ablauf mit Zeiten; vor jeder Bewegung ein paar Sekunden zum Einnehmen der Haltung */
function ablauf(p) {
  const l = []; let z = 0; const uebergang = p.art === 'Tanz' ? 0 : 6;
  p.p.forEach(([id, s]) => { const b = bewegung(id); for (const seite of b.wechsel ? ['rechts', 'links'] : ['']) { l.push({ id, seite, ab: z, start: z + uebergang, bis: z + uebergang + s }); z += uebergang + s; } });
  return l;
}
/* Beckenboden im Takt: Sekunden anspannen, Sekunden loslassen */
const TAKT = { bb_liegen: [5, 5], bb_sitz: [5, 5], bb_vier: [5, 5], bb_bruecke: [6, 6], bb_stand: [2, 4], bb_schnell: [1, 2], bb_aufzug: [9, 9], bb_hocke: [3, 3] };
const kursDauer = p => ablauf(p).at(-1).bis;
if (typeof module !== 'undefined') module.exports = { BEWEGUNGEN, PROGRAMME, KURSARTEN, CLIP, ECHT, clipName, ablauf, kursDauer, bewegung, TAKT };
