# US-05-07 — Tests, README, Abnahme und Vorgehensweise

> Epic: [EPIC-05](../epic-05-modi-meta-abnahme.md) · Quelle: [`docs/PRD.md`](../../../docs/PRD.md) — Abschnitte Tests, Abnahmekriterien, README, Vorgehensweise, zentrales Ziel

Die Akzeptanzkriterien sind die Anforderungen aus [`docs/prompt.md`](../../../docs/prompt.md)
(bytegleich mit der PRD), nicht gekuerzt und nicht erweitert.

## Story

**Als** Spielerin
**moechte ich** nachweisen, dass das Spiel das PRD vollstaendig erfuellt
**damit** kein Demo-Geruest und kein Tutorial- oder Game-Jam-Prototyp ausgeliefert wird

## Akzeptanzkriterien (PRD)

- [ ] Zentrales Ziel: kein Demo-Geruest und keinen blossen Prototyp, sondern ein rundes, umfangreiches Spiel
- [ ] Zentrales Ziel: sehr direktes und praezises Schiessgefuehl
- [ ] Zentrales Ziel: hochwertige, humorvolle Cartoon-Praesentation
- [ ] Zentrales Ziel: zahlreiche unterschiedliche Ziele und Ereignisse
- [ ] Zentrales Ziel: motivierendes Punkte-, Combo- und Fortschrittssystem
- [ ] Zentrales Ziel: mehrere Spielmodi und Schauplaetze
- [ ] Zentrales Ziel: flueessige Animationen und starke audiovisuelle Rueckmeldung
- [ ] Zentrales Ziel: vollstaendige Menues, Einstellungen, Statistiken und Highscores
- [ ] Zentrales Ziel: saubere, wartbare und erweiterbare Architektur
- [ ] Zentrales Ziel: hohe technische und visuelle Qualitaet
- [ ] automatisiert: Punkteberechnung
- [ ] automatisiert: Combo-Logik
- [ ] automatisiert: Rangberechnung
- [ ] automatisiert: Seed-Zufallsgenerator
- [ ] automatisiert: Daily-Challenge-Seed
- [ ] automatisiert: Schwierigkeitsbegrenzung
- [ ] automatisiert: Spawnregeln
- [ ] automatisiert: Munitions- und Nachladesystem
- [ ] automatisiert: Savegame-Migration
- [ ] automatisiert: Achievement-Bedingungen
- [ ] automatisiert: Lokalisierungs-Fallbacks
- [ ] manuell: Start einer Runde
- [ ] manuell: Schiessen und Treffen
- [ ] manuell: Fehlschuesse
- [ ] manuell: Nachladen
- [ ] manuell: leeres Magazin
- [ ] manuell: Pausieren und Fortsetzen
- [ ] manuell: Rundenende
- [ ] manuell: Speichern eines Highscores
- [ ] manuell: erneutes Laden der Seite
- [ ] manuell: Wechsel von Modus und Karte
- [ ] manuell: Audioeinstellungen
- [ ] manuell: Fullscreen
- [ ] manuell: verschiedene Fenstergroessen
- [ ] Abnahme 1: Das Spiel nach `npm install` und `npm run dev` ohne manuelle Nacharbeit startet
- [ ] Abnahme 2: Eine vollstaendige Runde vom Hauptmenue bis zum Ergebnisbildschirm spielbar ist
- [ ] Abnahme 3: Mindestens drei Karten und sechs Spielmodi auswaehlbar sind
- [ ] Abnahme 4: Alle wichtigen Ziele eigene Optik und eigenes Verhalten besitzen
- [ ] Abnahme 5: Schiessen, Treffen und Nachladen audiovisuell ueberzeugend wirken
- [ ] Abnahme 6: Punkte, Combo, Munition, Zeit und Highscores korrekt funktionieren
- [ ] Abnahme 7: Fortschritt und Einstellungen nach einem Reload erhalten bleiben
- [ ] Abnahme 8: Daily Challenges deterministisch reproduzierbar sind
- [ ] Abnahme 9: Menues und HUD professionell und zusammenhaengend gestaltet sind
- [ ] Abnahme 10: Keine offensichtlichen Platzhalter, fehlenden Assets oder leeren Ansichten verbleiben
- [ ] Abnahme 11: Keine kritischen Konsolenfehler auftreten
- [ ] Abnahme 12: Build, Lint und Tests erfolgreich durchlaufen
- [ ] Abnahme 13: Das Spiel auch nach mehreren aufeinanderfolgenden Runden stabil bleibt
- [ ] Abnahme 14: Ein vollstaendiges README vorhanden ist
- [ ] Abnahme 15: Das Endergebnis deutlich ueber einen einfachen Tutorial- oder Game-Jam-Prototyp hinausgeht
- [ ] README: Installation
- [ ] README: Entwicklungsstart
- [ ] README: Produktionsbuild
- [ ] README: Tests
- [ ] README: Steuerung
- [ ] README: Spielmodi
- [ ] README: Zielarten
- [ ] README: Karten
- [ ] README: Architektur
- [ ] README: Asset-Herkunft
- [ ] README: Erweiterungsmoeglichkeiten
- [ ] README: Debug-Modus
- [ ] README: bekannte, tatsaechlich verbleibende Einschraenkungen
- [ ] Vorgehensweise 1: Untersuche zuerst das Repository und die vorhandenen Dateien
- [ ] Vorgehensweise 2: Erstelle eine kurze interne Umsetzungsplanung
- [ ] Vorgehensweise 3: Sorge zuerst fuer einen vollstaendigen spielbaren Kernloop
- [ ] Vorgehensweise 4: Erweitere ihn anschliessend um Inhalte, Modi, Karten und Fortschritt
- [ ] Vorgehensweise 5: Fuehre nach groesseren Schritten Build und Tests aus
- [ ] Vorgehensweise 6: Oeffne das Spiel, sofern Browserwerkzeuge verfuegbar sind, und pruefe es visuell
- [ ] Vorgehensweise 7: Behebe Fehler, unklare UI, schlechte Lesbarkeit und schwaches Spielgefuehl selbststaendig
- [ ] Vorgehensweise 8: Hinterlasse keine zentralen Funktionen nur als TODO
- [ ] Vorgehensweise 9: Triff bei kleinen Unklarheiten selbst vernuenftige Entscheidungen
- [ ] Vorgehensweise 10: Frage nur nach, wenn ein echter externer Blocker besteht
- [ ] Vorgehensweise 11: Hoere nicht nach dem Scaffold oder der ersten spielbaren Szene auf
- [ ] Vorgehensweise 12: Nutze die verbleibende Arbeitszeit vorrangig fuer sichtbare Qualitaet, Spieltiefe und Stabilitaet

## Nicht Teil dieser Story

Implementierung der Systeme in anderen Epics; hier Nachweis und Doku.
