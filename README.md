# Moorland Mayhem – Featherstorm

Eigenstaendiges 2D-Arcade-Shooter-Spiel fuer den Browser. Der Auftrag steht
woertlich in [`docs/prompt.md`](docs/prompt.md) und ist bytegleich
[`docs/PRD.md`](docs/PRD.md). Epics, Stories und Tasks duerfen davon nicht
abweichen. Die Zuordnung steht in [`docs/prd-abdeckung.md`](docs/prd-abdeckung.md).

## Planung

| Epic | PRD-Abschnitte |
| --- | --- |
| [EPIC-01 Kernloop](epics/epic-01-kernloop/) | Auftrag, zentrales Ziel (Rahmen), technischer Rahmen, Zielplattform, Spielablauf |
| [EPIC-02 Ziele und Spawn](epics/epic-02-ziele-und-spawn/) | Zieltypen, Bewegungs- und Spawn-System |
| [EPIC-03 Punkte und Combo](epics/epic-03-punkte-und-combo/) | Treffer- und Punktesystem |
| [EPIC-04 Welt Events Bosse](epics/epic-04-welt-events-bosse/) | Interaktive Umgebung, Rundenstruktur, Mini-Bosse, Schauplaetze |
| [EPIC-05 Modi Meta Abnahme](epics/epic-05-modi-meta-abnahme/) | Spielmodi, Fortschritt, UI, Grafik, Animation, Sound, Feel, Einstellungen, Architektur, Performance, Tests, Abnahme, README, Vorgehensweise |

## Befehle (PRD)

```bash
npm install
npm run dev
npm run build
npm run test
```
