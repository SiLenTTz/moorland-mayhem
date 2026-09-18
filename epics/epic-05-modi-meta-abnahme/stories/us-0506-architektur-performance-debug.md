# US-05-06 — Architektur Rest, Performance und Debug

> Epic: [EPIC-05](../epic-05-modi-meta-abnahme.md) · Quelle: [`docs/PRD.md`](../../../docs/PRD.md) — Abschnitte Architektur, Performance

Die Akzeptanzkriterien sind die Anforderungen aus [`docs/prompt.md`](../../../docs/prompt.md)
(bytegleich mit der PRD), nicht gekuerzt und nicht erweitert.

## Story

**Als** Spielerin
**moechte ich** modulare Systeme, 60 FPS und ein entwicklungsinternes Debug-Overlay haben
**damit** Abnahmekriterien 11, 12 und 13 haltbar sind

## Akzeptanzkriterien (PRD)

- [ ] Szenen und Zustandsverwaltung
- [ ] Ziel- und Entity-System
- [ ] Flugbahnen
- [ ] Spawn Director
- [ ] Difficulty Director
- [ ] Treffererkennung
- [ ] Waffenlogik
- [ ] Punkte- und Combo-System
- [ ] Eventsystem
- [ ] Audio Manager
- [ ] Particle Manager
- [ ] Savegame und Migration
- [ ] Lokalisierung
- [ ] Eingabeverwaltung
- [ ] UI
- [ ] Konfigurationen
- [ ] Tests
- [ ] typisierte Konfigurationsobjekte
- [ ] Entity-Pooling fuer haeufig erzeugte Objekte
- [ ] klar getrennte Spiellogik und Darstellung
- [ ] definierte Scene-Lifecycle-Methoden
- [ ] Eventkommunikation ohne unkontrollierte globale Zustaende
- [ ] deterministische, separat testbare Berechnungen
- [ ] versioniertes Savegame-Schema
- [ ] sauberes Aufraeumen von Timern, Listenern und Audio
- [ ] keine unnoetigen any-Typen
- [ ] keine riesigen monolithischen Dateien
- [ ] Balancierungswerte sollen zentral konfigurierbar sein
- [ ] stabile 60 FPS
- [ ] Object Pooling
- [ ] sparsame Partikelnutzung
- [ ] keine Speicherlecks zwischen Runden
- [ ] keine staendig neu erzeugten grossen Objekte im Update-Loop
- [ ] reduzierte Qualitaetsstufen fuer schwaechere Geraete
- [ ] performante Hitboxpruefung
- [ ] Begrenzung gleichzeitig aktiver Audioquellen
- [ ] korrektes Pausieren in inaktiven Browser-Tabs
- [ ] Debug: FPS
- [ ] Debug: aktive Ziele
- [ ] Debug: aktive Partikel
- [ ] Debug: Spawnphase
- [ ] Debug: Difficulty-Faktor
- [ ] Debug: Seed
- [ ] Debug: Hitboxen
- [ ] Debug: Speicher- beziehungsweise Poolinformationen
- [ ] Der Debug-Modus darf im normalen Spiel nicht sichtbar sein

## Nicht Teil dieser Story

Kernwaffe (US-01-03) erneut implementieren; hier Rest und Qualitaet.
