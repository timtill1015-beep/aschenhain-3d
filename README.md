# Aschenhain · Die Mondpforte

Ein kurzes 3D-Fantasy-Abenteuer im Nebelwald. Besiege die Geweihwächter,
birg drei Runen und öffne die Mondpforte. Jeder Schrein ist anders, und das
Lagerfeuer heilt dich, wenn du dort rastest. An der Mondpforte wartet der
Mondhirsch: Verlasse die leuchtenden Angriffszonen und greife erst an, wenn
sein Panzer nach der Attacke offen ist.

Hinter der Mondpforte folgt der Sternenhof: zum Altar gehen, die Inschrift
lesen und die drei Zeichen in der richtigen Reihenfolge berühren. Beim
Betreten des Hofes wird erneut gespeichert; das Rätsel startet beim Laden
am Anfang, ohne dass der Boss noch einmal besiegt werden muss.

Abseits der Hauptpfade warten Erlenmühle, Köhlerlager und Rabenwarte.
Im Atlas sind diese Orte markiert. Jedes geborgene Relikt erzählt
ein Stück der Geschichte, erhöht das Lebensmaximum um acht Punkte und wird
auch ohne gefundene Rune gespeichert.

Die **Nachtprobe** im Hauptmenü ist ein separater Arena-Modus: drei
Gegnerwellen auf Zeit, 30 LP Erholung zwischen den Wellen und eine Bestzeit
im eigenen Browser. Der Story-Spielstand wird dabei nicht verändert.

Im **Training** lernst du Hieb, Ausweichen, Parade und Konter an einem
Übungswächter. Ein Fehler kostet keine Lebenspunkte und der Story-Spielstand
sowie die Nachtproben-Bestzeit bleiben unverändert.

Bei der Erlenmühle liegt der **Erlenstollen**. Öffne das Gitter über
zwei getrennte Schieber und hole das Wurzelherz. Es gibt +12 maximale LP,
ist einmalig und wird im selben lokalen Spielstand gespeichert.

Über **M** oder die Kartentaste kannst du ein Reiseziel wählen. Die
gestrichelte Linie zeigt die Luftlinie, keinen begehbaren Pfad. Der
Kompass führt dich zum gewählten Ort, bis du wieder auf „Automatisch“
schaltest. Der Erlenstollen wird erst nach der Entdeckung auswählbar.

Am Erlenbach steht der **Versunkene Schrein**. Lies den verwitterten
Altar und aktiviere seine drei Zeichen in der richtigen Reihenfolge.
Der Gezeitenstein ist das vierte Relikt und gibt +8 maximale LP.

## Spielen

**Aschenhain.html** herunterladen und in einem Browser mit WebGL 2 öffnen.
Diese Datei enthält das Spiel, den Renderer, Geometrie, Materialien und
Sound. Kein Server, Konto oder Download im Spiel nötig. Wenn eine
Dateivorschau keine Skripte ausführt, die Datei direkt im Browser öffnen.

- **WASD / Pfeile:** bewegen
- **Leertaste:** angreifen
- **Umschalt:** ausweichen
- **Q / Parade:** Nahkampfangriffe von vorn im richtigen Moment abwehren. Der nächste Treffer gegen diesen Wächter zählt kurzzeitig doppelt. Flächenangriffe bleiben nicht parierbar.
- **E:** interagieren
- **M / Kartensymbol:** Weltkarte mit eigener Position und Runenstatus; pausiert das Spiel
- **Esc:** Pause; dort lässt sich die Grafikqualität wechseln
- **Touch:** Stick links, Angriff/Ausweichen/Aktion rechts

Jede geborgene Rune setzt einen Checkpoint. Nach einer Niederlage oder
beim erneuten Öffnen kannst du mit allen geborgenen Runen am letzten Schrein
fortsetzen. Fortschritt bleibt im selben Browser an derselben Spieladresse;
wenn der Browser Speichern blockiert, gilt der Checkpoint nur bis zum Schließen.

## Weiterbauen

`index.html` ist der Web-Einstieg. `src/` enthält Spielmechanik, Welt,
Modelle, UI und Audio; `vendor/` enthält Three.js r170 mit dessen MIT-Lizenz.
Der Offline-Export und der Web-Einstieg werden mit `python3 scripts/build.py`
aus den Quelldateien erzeugt. Zum lokalen Entwickeln
`python3 -m http.server 8000` ausführen und `http://localhost:8000` öffnen.

Kein Nachbearbeitungs-Stack, keine dynamischen Schattenkarten und keine
externen Texturen. Der Wald verwendet wiederverwendete Geometrie und
Instancing; Touch startet mit einem kleineren Geländeraster und einfacheren
Bodendeckern. Der flüssige Modus passt die Renderauflösung bei Last an.

## Prüfungen

`scripts/check-game.cjs` prüft Desktop- und Touch-Bewegung und erzeugt
Screenshots. `scripts/check-adventure.cjs` prüft die eigenständige HTML-Datei:
echte Eingabe für Kampf, Runen, Durchgang und Neustart; kontrollierte
Positionierung verkürzt die Laufwege. Die Browserprüfungen benötigen
Playwright und Chromium; die mitgelieferten Standardpfade sind an die
Testumgebung angepasst und über Umgebungsvariablen änderbar.
