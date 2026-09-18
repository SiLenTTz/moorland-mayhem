# US-05-04 — Grafik, Animation, Audio, Feel und Polish

> Epic: [EPIC-05](../epic-05-modi-meta-abnahme.md) · Quelle: [`docs/PRD.md`](../../../docs/PRD.md) — Abschnitte Grafische Richtung, Animation, Sound und Musik, Spielgefuehl und Polish

Die Akzeptanzkriterien sind die Anforderungen aus [`docs/prompt.md`](../../../docs/prompt.md)
(bytegleich mit der PRD), nicht gekuerzt und nicht erweitert.

## Story

**Als** Spielerin
**moechte ich** ein fertig wirkendes Cartoon-Arcade mit eigenem Audio und Feel spielen
**damit** Abnahmekriterien 5, 10 und 15 haltbar sind

## Akzeptanzkriterien (PRD)

- [ ] handgemalt wirkende Landschaften
- [ ] klare, humorvolle Silhouetten
- [ ] ausdrucksstarke Figuren
- [ ] starke, aber harmonische Farbpalette
- [ ] atmosphaerisches Licht
- [ ] weiche Nebel- und Wetterschichten
- [ ] lebendige Idle-Animationen
- [ ] Partikel fuer Federn, Staub, Wasser, Regen, Funken und Blaetter
- [ ] dezente dynamische Beleuchtung
- [ ] Parallax-Scrolling
- [ ] animierte Uebergaenge
- [ ] keine generische Standard-Bootstrap-Optik
- [ ] keine im finalen Spiel sichtbaren simplen Debug-Rechtecke
- [ ] Falls keine fertigen Bild-Assets verfuegbar sind, hochwertige eigene SVG-, Canvas- oder prozedurale Assets
- [ ] Platzhalter nur kurzfristig waehrend der Entwicklung, vor Abschluss ersetzen
- [ ] Falls Bildgenerierungswerkzeuge verfuegbar sind: einheitliches Design, transparente Hintergruende, passende Sprite-Abmessungen, konsistente Blickrichtungen
- [ ] Animation: Fluegelschlag
- [ ] Animation: Koerperneigung in Kurven
- [ ] Animation: Trefferreaktionen
- [ ] Animation: Ruestungsbruch
- [ ] Animation: Fluchtbewegungen
- [ ] Animation: Landung und Start
- [ ] Animation: Umgebungsobjekte
- [ ] Animation: Wetter
- [ ] Animation: Wasser
- [ ] Animation: Vegetation
- [ ] Animation: Menueuebergaenge
- [ ] Animation: Score-Popups
- [ ] Animation: Combo-Meilensteine
- [ ] Animation: Nachladen
- [ ] Animation: Fadenkreuz
- [ ] Animation: Mini-Boss-Phasen
- [ ] Animationen sollen weich ineinander uebergehen und duerfen die Eingabereaktion nicht verzoegern
- [ ] Audio: mehrere leicht unterschiedliche Schussvarianten
- [ ] Audio: Nachladen
- [ ] Audio: leeres Magazin
- [ ] Audio: normale Treffer
- [ ] Audio: Perfect Hits
- [ ] Audio: Combo-Meilensteine
- [ ] Audio: seltene Ziele
- [ ] Audio: Mini-Bosse
- [ ] Audio: Umgebungsketten
- [ ] Audio: Menueinteraktionen
- [ ] Audio: Wind, Wasser, Regen, Tiere und Vegetation
- [ ] Audio: dynamische Musikintensitaet
- [ ] Die Musik soll auf Rundenphase, Combo und Ereignisse reagieren
- [ ] Falls keine Audiodateien vorhanden sind, einfache hochwertige Soundeffekte prozedural mit der Web Audio API
- [ ] Das Spiel darf nicht wegen Browser-Autoplay-Regeln fehlschlagen
- [ ] Audio wird nach der ersten Nutzerinteraktion sauber initialisiert
- [ ] Regler: Gesamtlautstaerke
- [ ] Regler: Musik
- [ ] Regler: Soundeffekte
- [ ] Regler: Umgebungsgeraeusche
- [ ] Feel: Animation Easing
- [ ] Feel: kurze Scale-Punches
- [ ] Feel: Screenshake mit einstellbarer Intensitaet
- [ ] Feel: Partikel
- [ ] Feel: Sound-Pitch-Variation
- [ ] Feel: Farbblitze
- [ ] Feel: Hitstop von wenigen Millisekunden
- [ ] Feel: dynamische Combo-Musik
- [ ] Feel: besondere Effekte bei Rekorden
- [ ] Feel: animierte Ergebniszaehlung
- [ ] Feel: Konfetti oder Federschauer bei S-/SS-/SSS-Raengen
- [ ] Effekte muessen intensiv, aber lesbar bleiben. Der Spieler darf durch Partikel und Screenshake nicht die Ziele verlieren

## Nicht Teil dieser Story

Debug-Overlay (US-05-06).
