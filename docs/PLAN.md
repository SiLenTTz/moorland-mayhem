# Moorland Mayhem – Featherstorm: Umsetzungsplan (SSOT für Agenten)

Vollständige Auftragstext: `/home/silenttz/.hermes/cache/documents/doc_f74d5cf6d6d9_message.txt` (IMMER zuerst lesen).
Projektwurzel: `/home/silenttz/moorland-mayhem` (eigenständiges Git-Repo, keine Remote).

## Feste Entscheidungen

- Stack: Vite + TypeScript (strict) + Phaser 3 (Canvas/WebGL) + Vitest + ESLint + Prettier.
- Menüs/HUD als DOM/HTML/CSS-Overlay über der Phaser-Canvas (bessere Typo, i18n, Barrierefreiheit). Canvas nur für Spielwelt/Effekte.
- Dev-Server-Port **5273** (`server.port: 5273`, `strictPort: false`) – 5173–5183 sind auf dem Host belegt.
- **Keine externen Laufzeit-Assets.** Alle Grafiken prozedural: Phaser Graphics → `generateTexture` beim Boot (Vögel mit Frame-Animationen, Parallax-Layer, Props, Partikel). Audio vollständig prozedural mit Web Audio API (SFX-Synths, Loop-Sequenzer für Musik, Ambience-Noise/Filter). Audio erst nach erster Nutzerinteraktion initialisieren (resume on pointerdown/keydown), kein Autoplay-Fehler.
- Architektur-Layout:
  - `src/config/` (balancing, targets, maps, modes, achievements, challenges, unlocks – typisiert, zentral)
  - `src/core/` (RNG mulberry32 seed-basiert, EventBus typisiert, Savegame versioniert + Migrationen, i18n de/en, Settings, Quality)
  - `src/game/` (scenes: Boot, Title, GameScene; targets, trajectories, spawnDirector, difficultyDirector, scoring/combo, weapon, hitDetection, roundPhases, events, chainReactions, bosses, environment, wind/weather)
  - `src/audio/` (AudioManager: Busse master/music/sfx/ambience, SFX-Synths, MusicDirector mit Intensität)
  - `src/render/` (TextureFactory, ParticleFactory, Paletten)
  - `src/ui/` (DOM-Views: Title, MainMenu, ModeSelect, MapSelect, HowTo, Tutorial-Hinweise, HUD, Pause, Settings, Results, Highscores, Stats, Progress, Achievements, Credits)
  - `src/input/` (Maus/Touch/Gamepad, Keybindings, Pause bei Tab-Blur)
  - `tests/` (Vitest, reine Logik: scoring, combo, rank, rng, daily seed, difficulty clamp, spawn rules, weapon, save migration, achievements, i18n fallback)
- Spiellogik deterministisch und testbar (kein Phaser-Import in `src/core`, `src/game/logik/*`); Darstellung getrennt.
- Entity-Pooling für Ziele, Partikel, Score-Popups. Kein `any`. Keine Monolithen (<~400 Zeilen pro Datei).
- Savegame: `localStorage` Key `moorland-mayhem.save.v{n}` mit `schemaVersion` + Migrationen; Highscores pro Modus+Karte; Daily-Rekord pro Datum.
- i18n: Browsersprache → `de`/`en`, Fallback `de`. Fehlende Schlüssel → Fallback de → Schlüsselname.
- Debug-Overlay (F3) nur wenn `import.meta.env.DEV`; zeigt FPS, Targets, Partikel, Phase, Difficulty, Seed, Hitboxen, Pools.
- Screenshake/Partikel immer so dosiert, dass Ziele lesbar bleiben.

## Phasen (je Phase: Build, Lint, Tests grün, dann Git-Commit)

### Phase 1 – Fundament + spielbarer Kernloop
Scaffold, Tooling, Config, RNG, EventBus, Save, i18n, AudioManager (prozedural), TextureFactory, Boot/Title/GameScene, Waffe (6 Schuss, Nachladen R/RMB, Auto-Reload, Zustände), Fadenkreuz, Schuss-Feel (Shake, Mündungsfeuer, Rauch, Hitstop, Hitmarker, Score-Popup, Soundvarianten), Score/Combo-Kern, HUD, Ergebnisbildschirm, Highscore-Save, erste 2 Zieltypen mit Flugbahn (Linie/Sinus).

### Phase 2 – Systeme
Alle 10 Zieltypen (Optik, Silhouette, Animation, Bewegung, Spawnregel, Sound, Punkte, Hitbox, humorvolle Reaktion), Trajektorien (line, bezier, sine, spiral, dive, zigzag, hover, flee, formation, depth-shift), Spawn Director (datengetrieben), Difficulty Director (begrenzt), Scoring vollständig (Perfect Hit, Streak, Multikill, Schwarm, Longshot, Trickshot, Aufschlüsselung), Eventsystem (Ankündigung + Effekte), ≥5 Kettenreaktionen, 3 Mini-Bosse (Phasen, HP/Rüstungsanzeige, Intro/Outro).

### Phase 3 – Karten, Modi, Runden-Dramaturgie
Nebelmoor/Sturmklippen/Mondbruch (Parallax, Vordergrund-Verdeckung, Vegetation, Wetter, Ambience, exklusive Ziele/Props/Events/geheime Ketten), 6 Modi, Phasen-Dramaturgie (Einstieg→Beschleunigung→Zwischenereignis→Erholung→Finale→Spektakel).

### Phase 4 – Meta & UI
Progression (XP, Level, Freischaltungen, Fadenkreuz, HUD-Skins, Waffen-Skins, Abzeichen, Herausforderungen, Erfolge, Statistiken, Währung), alle Views, Settings inkl. Barrierefreiheit/Keybinding/Fullscreen/Qualität, Tutorial, Gamepad/Touch.

### Phase 5 – Polish, Verifikation, README
Musik-Intensität, Partikel, Menü-Übergänge, Ergebnis-Animation, Konfetti/Federn, Debug-Overlay, README, Browser-Durchlauf (Console fehlerfrei, mehrere Runden, Reload-Persistenz, Fullscreen, Fenstergrößen), Build/Lint/Tests grün.

## Status-Log (von jedem Agenten ergänzen)

- (leer)
