# EPIC-01 — Spielbarer Kernloop

**Status:** draft · **Quelle:** [`docs/PRD.md`](../../docs/PRD.md)

## 1. Ziel

Technischen Rahmen, Zielplattform und den grundlegenden Spielablauf aus dem
PRD umsetzen: Standardrunde ungefaehr 120 Sekunden, Fadenkreuz, Waffe mit
sechs Schuss, unmittelbares Schussgefuehl, gewaltfrei-cartoonhaft.

## 2. Phasen und Tasks

### P0 — Technischer Rahmen

**P0-T1 Stack und Befehle**
Vite; TypeScript mit aktiviertem Strict Mode; Phaser 3; HTML/CSS fuer Menues
und HUD-Overlays, sofern dies sinnvoller als eine reine Canvas-Loesung ist;
Vitest fuer Logiktests; ESLint und Prettier; LocalStorage fuer Einstellungen,
Fortschritt, Statistiken und Highscores; Web Audio API beziehungsweise Phaser
Audio; keine notwendige Backend-Abhaengigkeit; keine externen Assets, die zur
Laufzeit aus dem Internet geladen werden muessen. Befehle `npm install`,
`npm run dev`, `npm run build`, `npm run test`. Falls bereits ein Projekt
vorhanden ist, zuerst Architektur analysieren und integrieren, anstatt
unnoetig alles zu ersetzen. Ausschliesslich eigene Namen, Figuren, Grafiken,
Sounds, Levelkompositionen und Texte. Titel: Moorland Mayhem – Featherstorm.
Datei: `package.json`, `tsconfig.json`, `vite.config.ts`.
Story: US-01-01.

**P0-T2 Zielplattform**
Desktop-Browser; Maussteuerung; 16:9-Darstellung; Fullscreen-Unterstuetzung;
Chrome, Edge und Firefox; sinnvoll skalierbar auf kleineren Displays;
optionale Touch-Unterstuetzung; optional spielbar mit Gamepad; Layout darf
bei anderen Seitenverhaeltnissen nicht auseinanderbrechen. Stabile 60 FPS auf
einem durchschnittlichen modernen Rechner.
Story: US-01-02.

### P1 — Kernloop und Waffe

**P1-T1 Runde und Steuerung**
Eine Standardrunde dauert ungefaehr 120 Sekunden und besteht aus mehreren
zunehmend hektischen Phasen. Der Spieler bewegt ein animiertes Fadenkreuz mit
der Maus und schiesst per Linksklick auf vorbeifliegende oder in der Umgebung
versteckte Ziele.
Story: US-01-03.

**P1-T2 Waffe**
Magazin mit sechs Schuss; deutlich sichtbare Munitionsanzeige; kurze,
befriedigende Schussanimation; Rueckstoss; Muendungsfeuer; Rauchpartikel;
Sound-Layer fuer Schuss, Mechanik und Umgebungshall; Nachladefunktion ueber
rechte Maustaste oder `R`; automatisches Nachladen bei leerem Magazin;
abbrechbares oder taktisch bewusst ausgeloestes Nachladen; klar
unterscheidbare Zustaende fuer schussbereit, leer und nachladend.
Story: US-01-03.

**P1-T3 Schussgefuehl**
Kurze Kamerabewegung beziehungsweise Screenshake; Fadenkreuz-Impuls;
Muendungsblitz; Partikel; Trefferblitz; Hitmarker; schwebende Punkteanzeige;
Combo-Feedback; kurze Soundvariationen; optional minimale Zeitlupe bei
besonders wertvollen Treffern. Das Spiel bleibt gewaltfrei-cartoonhaft. Keine
realistische Gewaltdarstellung und kein Blut. Zentrales Ziel: sehr direktes
und praezises Schiessgefuehl; hochwertige, humorvolle Cartoon-Praesentation;
flueessige Animationen und starke audiovisuelle Rueckmeldung.
Story: US-01-03.

### P2 — Architektur-Kern

**P2-T1 Module laut PRD (Kern)**
Szenen und Zustandsverwaltung; Waffenlogik; Eingabeverwaltung;
Konfigurationen; typisierte Konfigurationsobjekte; klar getrennte Spiellogik
und Darstellung; definierte Scene-Lifecycle-Methoden; Eventkommunikation ohne
unkontrollierte globale Zustaende. Balancierungswerte zentral konfigurierbar.
Story: US-01-04.

## DoD dieses Epics

Eine Runde startet, schiesst, laedt nach und endet nach etwa 120 Sekunden.
Stack und Plattform entsprechen dem PRD.
