# US-01-01 — Technischer Rahmen und Befehle

> Epic: [EPIC-01](../epic-01-kernloop.md) · Quelle: [`docs/PRD.md`](../../../docs/PRD.md) — Auftrag, Titel, Technischer Rahmen

Die Akzeptanzkriterien sind die Anforderungen aus [`docs/prompt.md`](../../../docs/prompt.md)
(bytegleich mit der PRD), nicht gekuerzt und nicht erweitert.

## Story

**Als** Spielerin
**moechte ich** das Spiel mit dem im PRD genannten Stack lokal bauen und starten
**damit** die npm-Befehle ohne Nacharbeit funktionieren

## Akzeptanzkriterien (PRD)

- [ ] Vorlaeufiger Spieltitel: Moorland Mayhem – Featherstorm
- [ ] Ausschliesslich eigene Namen, Figuren, Grafiken, Sounds, Levelkompositionen und Texte
- [ ] Keine geschuetzten Original-Assets, Logos, Musikstuecke, Sounds, Karten oder exakten Figuren
- [ ] Vite
- [ ] TypeScript mit aktiviertem Strict Mode
- [ ] Phaser 3
- [ ] HTML/CSS fuer Menues und HUD-Overlays, sofern dies sinnvoller als eine reine Canvas-Loesung ist
- [ ] Vitest fuer Logiktests
- [ ] ESLint und Prettier
- [ ] LocalStorage fuer Einstellungen, Fortschritt, Statistiken und Highscores
- [ ] Web Audio API beziehungsweise Phaser Audio
- [ ] keine notwendige Backend-Abhaengigkeit
- [ ] keine externen Assets, die zur Laufzeit aus dem Internet geladen werden muessen
- [ ] `npm install` funktioniert
- [ ] `npm run dev` funktioniert
- [ ] `npm run build` funktioniert
- [ ] `npm run test` funktioniert
- [ ] Falls bereits ein Projekt vorhanden ist, zuerst dessen Architektur analysieren und die Umsetzung sinnvoll integrieren, anstatt unnoetig alles zu ersetzen

## Nicht Teil dieser Story

Waffe, Zielarten, Karten, Modi.
