# US-01-04 — Architektur-Kern

> Epic: [EPIC-01](../epic-01-kernloop.md) · Quelle: [`docs/PRD.md`](../../../docs/PRD.md) — Abschnitt Architektur (Kernmodule fuer den Loop)

Die Akzeptanzkriterien sind die Anforderungen aus [`docs/prompt.md`](../../../docs/prompt.md)
(bytegleich mit der PRD), nicht gekuerzt und nicht erweitert.

## Story

**Als** Spielerin
**moechte ich** eine modulare, typisierte Grundlage haben
**damit** Waffe, Szenen und Eingabe erweiterbar bleiben

## Akzeptanzkriterien (PRD)

- [ ] Szenen und Zustandsverwaltung
- [ ] Waffenlogik
- [ ] Eingabeverwaltung
- [ ] UI (soweit fuer Kernloop noetig)
- [ ] Konfigurationen
- [ ] typisierte Konfigurationsobjekte
- [ ] klar getrennte Spiellogik und Darstellung
- [ ] definierte Scene-Lifecycle-Methoden
- [ ] Eventkommunikation ohne unkontrollierte globale Zustaende
- [ ] Balancierungswerte sollen zentral konfigurierbar sein

## Nicht Teil dieser Story

Savegame-Migration, Audio Manager, Lokalisierung, Tests-Liste (EPIC-05).
