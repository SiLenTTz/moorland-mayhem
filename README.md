# Moorland Mayhem – Featherstorm

Ein 2D-Arcade-Shooter für den Browser: Vögel über dem Moor abschießen, Combos aufbauen,
in 120 Sekunden möglichst viele Punkte machen – gegen die Uhr, gegen die Highscore-Liste
und gegen Boss-Vögel. Gebaut mit Vite, TypeScript (strict) und Phaser 3.90; sämtliche
Grafiken und Sounds werden zur Laufzeit prozedural erzeugt (100 % Code, keine Assets).

## Inhaltsverzeichnis

- [Features](#features)
- [Installation](#installation)
- [Entwicklung](#entwicklung)
- [Produktionsbuild](#produktionsbuild)
- [Über Tailscale spielen](#über-tailscale-spielen)
- [Tests und Codequalität](#tests-und-codequalität)
- [Steuerung](#steuerung)
- [Spielprinzip](#spielprinzip)
- [Spielmodi](#spielmodi)
- [Zielarten](#zielarten)
- [Karten](#karten)
- [Punkte, Combo und Rang](#punkte-combo-und-rang)
- [Fortschritt](#fortschritt)
- [Architektur](#architektur)
- [Asset-Herkunft](#asset-herkunft)
- [Erweitern](#erweitern)
- [Debug-Modus](#debug-modus)
- [Bekannte Einschränkungen](#bekannte-einschränkungen)

## Features

- Sechs Spielmodi (Classic, Blitz, Precision, Endless, Daily, Zen), drei Karten mit
  eigener Stimmung, Tages-Seed für den Daily-Modus.
- Zehn Vogelarten mit unterschiedlichem Flugverhalten, Panzerung, Täuschung, Schwarm-
  und Zeit-Effekten; Bosse mit mehreren Phasen.
- Dynamische Events (Nebel, Seitenwind, Gewitter, Regenfront, Zeitriss, Goldener
  Schwarm, …), Kettenreaktionen (Chain Director) und interaktive Requisiten.
- Combo-System mit Multiplikator, Perfect-Treffer, Multikills, Rang D bis SSS.
- Meta-Fortschritt: XP, Level, Moor Coins, Freischaltungen, Erfolge, Herausforderungen,
  lokale Top-10-Highscores pro Modus/Karte, Statistiken.
- Endergebnis mit Trefferquote, bestem Treffer, Ø Reaktionszeit, getroffenen Zielarten
  und erlebten Events.
- Musik- und Soundeffekte per Web-Audio-Synthese, Intensität folgt dem Rundenverlauf.

## Installation

Voraussetzungen: Node.js ≥ 20 und npm.

```bash
npm install
```

## Entwicklung

```bash
npm run dev
```

Der Dev-Server startet auf <http://localhost:5273> (Port ist in `vite.config.ts`
festgelegt). Hot Module Replacement ist aktiv; der Debug-Modus (F3) steht nur im
Dev-Build zur Verfügung.

## Produktionsbuild

```bash
npm run build     # statisches Bundle in dist/
npm run preview   # Produktionsbuild lokal ausliefern (Vorschau)
```

Der Build ist ein vollständig statisches Paket (`dist/`) und kann auf beliebigem
statischem Hosting (GitHub Pages, Netlify, nginx, …) abgelegt werden.

## Über Tailscale spielen

Der Produktionsbuild läuft auf `silenttz-server` als User-Systemd-Service
(`moorland-mayhem.service`, statisches `dist/` auf `127.0.0.1:5280`) und wird
über `tailscale serve` nur im Tailnet ausgeliefert:

**https://silenttz-server.tail6d2826.ts.net:5280/**

Deploy nach Änderungen (Build + Service-Restart, danach ist die neue Version live):

```bash
./scripts/deploy.sh        # oder: npm run deploy
```

Die Tailscale-Weiterleitung ist dauerhaft eingerichtet (`--bg`) und muss nicht
erneut gestartet werden; Status prüfen mit `tailscale serve status`.

## Tests und Codequalität

```bash
npm run test       # Vitest (Logik-Tests ohne Browser-DOM)
npm run typecheck  # tsc --noEmit (strict, noUncheckedIndexedAccess)
npm run lint       # ESLint (flat config)
npm run format     # Prettier – formatiert alle Dateien
```

Alle vier Checks sollten vor jedem Commit grün sein. Die Tests decken die reine
Spiellogik (Scoring, Runden-Auswertung, Spawning, Fortschritt, Erfolge, Highscores)
ab; die Phaser-Szene selbst wird nicht im Test gerendert.

## Steuerung

| Eingabe                    | Aktion                                             |
| -------------------------- | -------------------------------------------------- |
| Maus bewegen               | Zielen (Fadenkreuz folgt der Maus)                 |
| Linke Maustaste            | Schießen (Magazin: 6 Schuss)                       |
| `R` oder rechte Maustaste  | Nachladen                                          |
| `Esc` / `P`                | Pause / Fortsetzen                                 |
| `F3`                       | Debug-Overlay (nur im Dev-Build)                   |

## Spielprinzip

Eine Runde dauert je nach Modus 60–180 Sekunden (Endless ohne Timer). Vögel fliegen in
unterschiedlichen Tiefen über das Moor; jeder Treffer bringt Grundpunkte × Combo-
Multiplikator. Perfekte Treffer (Mitte des Trefferkreises) und Multikills erhöhen den
Multiplikator, ein Fehlschuss oder ein entflogener Vogel bricht die Serie (außer im
Zen-Modus). Events, Bosse und Kettenreaktionen sorgen für Runden-Dramaturgie.

## Spielmodi

| Modus       | Freischaltung | Kurzbeschreibung                                                                         |
| ----------- | ------------- | ---------------------------------------------------------------------------------------- |
| Classic     | Level 1       | 120 s Runde mit allen Events, Bossen und Kettenreaktionen.                               |
| Zen         | Level 1       | 180 s, Combo wird nicht durch Fehlschüsse zerstört, ruhige Musik – entspanntes Zielen.   |
| Daily       | Level 1       | Tages-Seed – alle spielen am selben Tag dieselbe Runde; eigene Highscore-Liste.          |
| Blitz       | Level 2       | 60 s, kurzes Combo-Fenster, schneller steigender Multiplikator, hohe Spawnrate.          |
| Precision   | Level 3       | Begrenzte Gesamtmunition, kein Auto-Reload – Trefferquote und Perfect-Treffer zählen.    |
| Endless     | Level 5       | Kein Timer – steigende Phasen und zufällige Events; Runde manuell beenden.               |

## Zielarten

Grundpunkte gelten vor Combo-Multiplikator; schnellere oder gepanzerte Vögel bringen
mehr Punkte.

| Art            | Punkte | Verhalten                                                                    |
| -------------- | ------ | ---------------------------------------------------------------------------- |
| Moorflatterer  | 100    | Standard-Vogel, fliegt in Formationen – der Einstieg.                        |
| Schnellfeder   | 150    | Deutlich schneller als der Moorflatterer, kurze Reaktionszeit nötig.        |
| Korkenzieher   | 180    | Schraubt sich in engen Kurven durchs Bild – Vorhalten statt nachziehen.      |
| Panzerpelz     | 300    | Gepanzert, braucht mehrere Treffer.                                          |
| Goldschnabel   | 500    | Selten, schnell; Treffer löst kurzzeitige Zeitlupe aus.                      |
| Nebelflüsterer | 250    | Fliegt in Formation und hüllt die Umgebung in Nebel (Sicht eingeschränkt).   |
| Täuscher       | 50     | Lockvogel – sieht aus wie ein wertvolles Ziel, bringt aber kaum Punkte.      |
| Schwarmvogel   | 80     | Erscheint im Schwarm; Multikills möglich.                                    |
| Kurvensegler   | 220    | Pendelt in der Tiefe (Größenänderung) – schwerer zu treffen.                 |
| Sturmvogel     | 400    | Erscheint nur bei Wind, fliegt in Formation, schnell und wertvoll.           |

## Karten

| Karte          | Freischaltung | Stimmung                                                                   |
| -------------- | ------------- | -------------------------------------------------------------------------- |
| Nebelmoor      | Level 1       | Warmes Abendlicht, Schilf, Wasser, Nebelbänke und morsches Holz.           |
| Sturmklippen   | Level 2       | Küste mit Leuchtturm, Wellen, Regenfronten und starkem Wind.               |
| Mondbruch      | Level 4       | Vollmond, Glühwürmchen, leuchtende Pflanzen und Geisterlicht.              |

Jede Karte definiert Himmel-/Bodenpalette, Requisiten (Props), Wetter-Neigung und
Ambiente-Klang; das Rendering geschieht prozedural über den `MapRenderer`.

## Punkte, Combo und Rang

- **Grundpunkte** pro Art (siehe Tabelle) × **Combo-Multiplikator**; Perfect-Treffer
  und Multikills geben Zusatzboni (`src/game/logic/scoring.ts`).
- **Combo**: Treffer in Serie erhöhen die Combo; der Multiplikator steigt stufenweise.
  Ein Fehlschuss oder entflogener Vogel bricht die Combo (Modus-abhängig).
- **Rang** am Rundenende anhand des Scores (`src/config/balancing.ts`):

  | Rang | Score ab |
  | ---- | -------- |
  | D    | 0        |
  | C    | 2 500    |
  | B    | 6 000    |
  | A    | 12 000   |
  | S    | 20 000   |
  | SS   | 32 000   |
  | SSS  | 50 000   |

## Fortschritt

- **XP & Level**: Jede Runde bringt XP (Score, Rang, Bonusziele). Level schalten Modi,
  Karten und Kosmetik frei (`src/game/logic/progression.ts`).
- **Moor Coins**: In-Game-Währung für Freischaltungen; pro Runde nach Leistung.
- **Unlocks**: Modi, Karten und Extras mit Level-Anforderung (siehe Tabellen oben).
- **Erfolge**: Einmalige Ziele (`src/config/achievements.ts`), z. B. erste Perfect-Serie,
  Boss besiegt, Rang S erreicht.
- **Herausforderungen**: Tägliche/wöchentliche Aufgaben (`src/config/challenges.ts`).
- **Highscores & Statistiken**: Lokale Top-10 pro Modus/Karte und Lebenszeit-Statistik
  (Treffer pro Zielart, Runden, beste Serien) – gespeichert im `localStorage`
  (`src/core/save.ts`), mit Sanitisierung beim Laden (`saveSanitize.ts`).

## Architektur

```
src/
├── config/      Daten: Balancing, Modi, Karten, Ziele, Events, Bosse, Props, Ketten,
│                Erfolge, Herausforderungen (reine Konstanten, keine Logik)
├── core/        EventBus, i18n + locales (de/en), RNG (deterministisch), Savegame,
│                Settings
├── audio/       Web-Audio-Synthese: sfx, music, ambience (kein Sample-Material)
├── render/      Prozedurale Texturen (Graphics → generateTexture), MapRenderer,
│                Partikel/Wetter
├── game/        Phaser-Szene & Logik:
│   ├── GameScene.ts      Szene-Fassade (Felder, öffentliche API, Pause, Rundenende)
│   ├── sceneSetup.ts     init/create: Kamera, Renderer, Wetter, Props, Input, Tasten
│   ├── sceneUpdate.ts    update-Loop: Zeit, Spawning, Directors, Boss, HUD-Events
│   ├── shooting.ts       Schießen/Nachladen/Spawnen, Treffer-Anwendung
│   ├── Target.ts         Einzelner Vogel (Sprite, Plan, Aktivierung)
│   ├── DebugOverlay.ts   F3-Overlay (nur import.meta.env.DEV)
│   ├── SpawnDirector/ChainDirector/EventDirector/Boss  Runden-Dramaturgie
│   └── logic/            Reine Funktionen: scoring, spawnRules, roundResult,
│                roundTrackers, progression, dailySeed (volllständig testbar)
└── ui/          DOM-Overlays: Menü, HUD, Ergebnisse, Einstellungen, Statistiken,
                 Highscores, Codex; Widgets + Formatierung
```

**Datenfluss**

- Savegame (`core/save.ts`) ↔ UI-Ansichten: Laden/Speichern mit Sanitisierung; die
  Szene erhält nur das, was sie braucht (Modus, Karte, Seed).
- EventBus (`core/events.ts`): Die Szene emittiert HUD-Events (Zeit, Combo, Munition,
  Boss-Phasen, Event-Ankündigungen); `HudView` und Audio reagieren darauf, ohne die
  Szene direkt zu kennen.
- Directors: `SpawnDirector` (Wellen/Phasen), `EventDirector` (Event-Auswahl und
  -Timing), `ChainDirector` (Kettenreaktionen) und `Boss` lesen den Rundenzustand
  (Phase, Combo, Zeit) und planen deterministisch per seeded RNG.
- Rundenende: `buildRoundResults()` fasst `RoundStats` + Rang + Highscore-Platzierung
  zusammen; `ResultsView` rendert daraus die Ergebnisliste (inkl. bestem Treffer,
  Ø Reaktionszeit, getroffenen Zielarten und Events).

**Deterministisches Design**: Alle zufälligen Entscheidungen (Spawns, Events, Wind,
Partikel) laufen über seeded RNG-Instanzen (`rng`, `spawnRng`, `fxRng`). Daily-Modus
und Replay-Tests sind dadurch reproduzierbar; reine Logik in `game/logic/` kennt
kein DOM und keine Phaser-Szene.

## Asset-Herkunft

Zu 100 % prozedural – es gibt keine externen, lizenzierten oder geschützten Assets:

- **Grafik**: Phaser `Graphics` → `generateTexture` (Vögel, Bosse, Requisiten,
  Fadenkreuz, Partikel), Karten-Hintergründe per `MapRenderer`, keine Bilddateien.
- **Audio**: Web-Audio-Synthesizer (`src/audio/`) für Schüsse, Treffer, UI, Musik und
  Ambiente – keine Samples, keine Musik-Dateien.
- **Schrift/Icons**: Systemfont-Stack und CSS-gezeichnete Icons; keine Webfonts.

## Erweitern

| Vorhaben                    | Dateien                                                                                   |
| --------------------------- | ----------------------------------------------------------------------------------------- |
| Neue Zielart                | `src/config/targets.ts` (Config + `TARGET_TYPE_LIST`), `src/render/shapes/birds.ts` (Textur), i18n `views.target.<id>.name` in `src/core/locales/views.ts`, ggf. `spawnRules.ts` |
| Neues Event                 | `src/config/events.ts` (Config mit `announceKey`/`nameKey`), `EventDirector.ts` (Effekt), i18n `event.<id>` + `views.event.<id>` |
| Neue Prop / interaktives Element | `src/config/props.ts`, `Props.ts`, Rendering in `src/render/`                           |
| Neue Karte                  | `src/config/maps.ts`, `MapRenderer.ts`/`src/render/`, Unlock in `progression.ts`, i18n `map.<id>`/`map.<id>.desc` |
| Neuer Modus                 | `src/config/modes.ts`, Rundenlogik in `GameScene.ts`/`sceneUpdate.ts`, Unlock in `progression.ts`, i18n `mode.<id>`/`mode.<id>.desc` |
| Neuer Erfolg / Herausforderung | `src/config/achievements.ts` bzw. `challenges.ts`, Auswertung in `game/logic/`         |
| Neuer UI-Text               | `src/core/locales/views.ts` (DE) **und** `en.ts` – `VIEWS_EN` ist auf die DE-Keys typisiert |

Regeln: TypeScript strict ohne `any`, keine externen Assets oder Laufzeit-Abhängigkeiten
außer Phaser, Verhalten nur über Config/Daten ändern, Dateien unter 400 Zeilen halten.

## Debug-Modus

Im Dev-Build (`npm run dev`) öffnet **F3** das Debug-Overlay (`src/game/DebugOverlay.ts`):
aktuelle Phase, Seed, aktive Events, Ziel-Zähler und FPS. Zusätzlich existiert im Dev-Modus
ein Handle `window.__mm` (siehe `src/main.ts`) für manuelle Inspektion. Beides ist im
Produktionsbuild nicht vorhanden (`import.meta.env.DEV`).

## Bekannte Einschränkungen

- **Kein Gamepad**: ausschließlich Maus + Tastatur.
- **Touch nur basisch**: Zielen/Schießen per Pointer funktioniert, Nachladen hat einen
  Button, aber die UI ist Desktop-first (keine dedizierten Touch-Layouts).
- **Highscores nur lokal**: Top-10-Listen und Statistiken liegen im `localStorage`;
  keine Cloud, kein Online-Vergleich, kein Kontosystem.
- **Musik prozedural und schlicht**: Synthi-Loops mit Intensitätsstufen statt
  komponierter Soundtracks.
- **Fadenkreuz-Größe nur in Stufen**: `crosshairSize` bietet wenige vordefinierte
  Größen, keine freie Skalierung; auf sehr hohen Auflösungen wird das Zielen leichter.
- **Ein Spieler, keine Mehrspieler- oder Replay-Funktion** (Determinismus über Seeds
  ist vorhanden, wird aber UI-seitig nicht als Replay angeboten).
- **Nur Deutsch/Englisch**; weitere Sprachen erfordern neue Locale-Dateien.
- **Keine persisteden Einstellungen über den Browser hinaus** (Export/Import des
  Savegames ist nicht vorgesehen).

## Benchmark-Showcase

„Moorland Mayhem – Featherstorm“ wurde von lokalen KI-Agenten gebaut (Hermes Agent + Subagenten auf glm-5.4 via z.ai) – in fünf Phasen nach der Spezifikation von Jan Pfrommer, jede Phase mit Tests und Browser-E2E verifiziert. Das Spiel wird als Community-Showcase beim **[Local-AI AMD Benchmark](https://github.com/KaiFelixBennett/local-ai-amd-benchmark)** eingereicht.

- Showcase-Pull-Request: https://github.com/KaiFelixBennett/local-ai-amd-benchmark/pull/18
- Kein Benchmark-Run: Es gibt kein Server-Log und keine Geschwindigkeitsmessung, der Eintrag enthält deshalb keine Benchmark-Zahlen.

## Lizenz

Dieses Projekt steht unter der [MIT-Lizenz](LICENSE).

Copyright (c) 2026 Jan Pfrommer
