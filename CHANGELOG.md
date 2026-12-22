# Changelog

Alle nennenswerten Änderungen an „Moorland Mayhem – Featherstorm“. Die Einträge sind nach den Build-Phasen aus [`docs/PLAN.md`](docs/PLAN.md) gruppiert, innerhalb einer Phase chronologisch (ältester Commit zuerst). Format angelehnt an [Keep a Changelog](https://keepachangelog.com/de/).

## [Unreleased]

### Phase 1 – Fundament + spielbarer Kern (2026-12-21)
- `0a43c9d` docs(deploy): tailscale serve + user systemd service
- `956c64d` feat(core): Scaffold, Konfiguration, RNG, Save, i18n, Audio, Tests
- `44d42b7` feat(game): spielbarer Kern-Loop

### Phase 2 – Systeme (2026-12-22)
- `aec496f` feat(game): Director- und Logik-Module (Spawn, Schwierigkeit u. a.)
- `7c93398` test(game): Abdeckung Difficulty-Clamp/-Schritte und Ziel-Konfiguration
- `fbcf1f8` fix(game): Typecheck, Lint, Tests und Build wieder grün

### Phase 3 – Karten, Modi, Runden-Dramaturgie (2026-12-22)
- `5062e3d` feat(game): Events, Mini-Bosse, Kettenreaktions-Framework
- `d0d9a35` fix(game): Integrations-Fixes für Events, Bosse und Kettenreaktionen
- `6228c38` feat(content): drei Karten, sechs Modi, interaktive Umgebungen

### Phase 4 – Meta & UI (2026-12-22)
- `300d495` feat(meta): Fortschritt, Erfolge, Herausforderungen, Speichern
- `d8f0425` feat(meta): Top-10-Highscore-Listen (Save v4 + Migration)
- `2ba908a` feat(ui): Einstellungen, Statistiken, Highscores, Fortschritt, Erfolge
- `e2f5057` fix(input): Runden-Tasten an Phasers Key-`down`-Event gebunden

### Phase 5 – Polish, Verifikation, README (2026-12-22)
- `0ef9e6e` refactor(game): GameScene in sceneSetup/sceneUpdate aufgeteilt
- `edc8cc1` feat(results): bester Treffer, Ø Reaktionszeit, Zieltypen, Events
- `c2b4c78` refactor(game): GameScene in Setup-/Update-Module aufgeteilt

### Doku & Publikation (2026-12-22)
- `eea40d4` changelog, license, plan log – `CHANGELOG.md` neu, `LICENSE` (MIT), README-Abschnitte „Lizenz“ und „Benchmark-Showcase“, Status-Log in `docs/PLAN.md` ergänzt
- `902018b` link benchmark showcase pull request – Showcase-Pull-Request-URL im README nachgetragen
- Veröffentlichung als `SiLenTTz/moorland-mayhem`; Showcase-Eintrag beim [Local-AI AMD Benchmark](https://github.com/KaiFelixBennett/local-ai-amd-benchmark) per Pull-Request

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
