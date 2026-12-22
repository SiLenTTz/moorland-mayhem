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

- P1a fertig (commit "feat(core): scaffold..."): typecheck/lint/build ok, 46 Tests/5 Files. Struktur: src/config/{balancing,targets?,maps,modes}.ts, src/core/{rng,events,save,settings,i18n,locales/de,en}.ts, src/audio/{audio,sfx,music,ambience}.ts, src/render/{palette,textures}.ts + render/shapes/{birds,effects,ui,environment,types}.ts, src/game/logic/{dailySeed,...}.ts, src/game/scenes/BootScene.ts. Phaser-Import: `import * as Phaser from 'phaser'` (kein Default-Export!).graphics via scene.make.graphics({x,y}, false). Hinweis: Subagenten-Antworten können am Ende an zai-429 scheitern – Ergebnis per Exit-Code selbst verifizieren.
- P1b fertig (commit "feat(game): playable core loop"): Kernloop spielbar – Waffe (Magazin 6, Reload-Zustandsmaschine, Cancel-Regeln), Combo (Zeitfenster + Decay, Miss halbiert ab 10), Scoring (Hit-Faktoren aus balancing), Rang D…SSS, 8 Flugbahnen (deterministisch aus RNG), Spawn-Regeln (4 Kanten, Gewichte, Limits), 2 Zieltypen (moorflatterer, schnellfeder), Target-Pool, Effekte (Partikel, Score-Popups, Hitstop, Screenshake × Settings), Crosshair (5 Farben), WeaponView, GameScene (120 s, Esc/Blur-Pause, Highscore-Speicherung), DebugOverlay (F3, nur DEV). DOM-Overlay-UI: TitleView (animiert + Anleitung), HudView, PauseView, ResultsView (Count-up, Rang-Badge, Rekord). main.ts verdrahtet Boot → Title → Game. 91 Tests/6 Files, lint/typecheck/build ok; Dev-Server 5273 im Browser geprüft (Start, Schuss, Pause/Esc, Rundenende → Results, Neustart).
- P2a fertig (commits "feat(game): directors + logic modules" + Fix-Commit): GameScene in Modulele entlang des Rundenflusses zerlegt – SpawnDirector (Trajektorien-Spawns, Wind-Events, Catch-up-Cap), DifficultyDirector + logic/difficulty (adaptive Schwierigkeit 0.7→1.6, Cooldown, Endphasen-Bonus), roundFlow/shooting als testbare Logik. Alle 10 Zieltypen in config/targets (Flugarten, minPhase als Rundendritt 0..1, phaseWeights, Flags). Fix-Commit: verwaistes `as const` in GameScene entfernt; i18n target-Quips/swarm.bonus von verschachtelten Objekten auf flache Keys (`target.<id>.quip/.perfect`, `swarm.bonus`) umgestellt (de+en); shooting.ts nutzt audio-Singleton statt scene.audio, doppeltes comboMilestone entfernt; schnellfeder minPhase 0→0.15 und global-Cap-Check in pickTargetType wiederhergestellt (Spec: Tests). Prettier über Repo. Checks: typecheck/lint/format/test 91/91/build grün.
- P2b fertig (commit "feat(game): events, mini-bosses, chain framework" + Fix-Commit): EventDirector (deterministischer Phasen-Plan aus Seed, 13 datengetriebene Events in config/events.ts, HUD-Banner, Slowmo/Rift bei timeRift, Wind/Spawn/Speed/Score-Mods auf SpawnDirector/scoring, Musik-Intensität aus Phase+Combo+Event), 3 Mini-Bosse (config/bosses.ts, Boss.ts mit Intro/HP-Rüstungsleiste/Phasen/Outro, shapes/bosses.ts Texturen, Spawn via bossArrival), Ketten-Framework (config/chains.ts ≥5 Ketten, logic/chains.ts ChainTracker, ChainDirector mit onStep-Hook + Trickshot-Flag), HUD (Boss-Leiste, Event-Banner, Rift/Pausiert-Overlay), Audio (bossPhase/bossDefeat/chainStep/eventStart/bell, Ambience-Swap), Bugfix Pause-Overlay bei Tab-Blur (HUD-Overlay + rAF-Fallback in View.attach). Props selbst folgen in Phase 3. Checks: lint/typecheck/build ok, 135 Tests/18 Files.
- P3 fertig (feat(content): three maps, six modes...): Karten nebelmoor/sturmklippen/mondbruch (MapRenderer, Weather, Props 31 IDs, Ketten-Wiring), 6 Modi (ModeSelectView/MapSelectView, Daily-Key, Endless). Checks grün: 142 Tests. Offen → P4: Tests modes/props/endless/daily-seed, Sperren.
- P4a fertig (commit 300d495 "feat(meta): progression, achievements..."): XP/Level, Moor Coins, Unlocks (Modi/Karten nach Level), Erfolge + Herausforderungen in src/config + game/logic/progression.ts; Savegame-Versionierung/Sanitisierung. Checks grün.
- P4b fertig (commit d8f0425 "feat(meta): highscore top-10 lists..."): lokale Top-10-Highscores pro Modus/Karte mit Platzierung im Ergebnis, Statistiken (Treffer pro Zielart, Runden, beste Serien). Checks grün.
- P4c fertig (commits 2ba908a "feat(ui): settings, stats, highscores", e2f5057 "fix(input): bind round keys to Phaser"): Einstellungen (Lautstärken, Vollbild, Qualität, Screenshake, Partikeldichte, Fadenkreuzgröße, Tasten), Stats- und Highscore-Ansichten; Tasten (R/RMB/Esc/P) an Phaser gebunden. Checks grün.
- P5 fertig (commits 0ef9e6e "refactor(game): split GameScene...", edc8cc1 "feat(results): best hit, avg reaction...", + README): GameScene.ts 601→349 Zeilen (init/create → sceneSetup.ts, update → sceneUpdate.ts, Verhalten unverändert); RoundStats um bestHitPoints/bestHitTarget/reactionMsSum erweitert (noteHitStats in roundTrackers.ts, Target.spawnedAtMs), ResultsView zeigt besten Treffer/Ø Reaktion/Zielarten/Events (nameKey für 13 Events), README.md vollständig. typecheck/lint/build ok, 253 Tests/32 Files.
- P5 Abschluss (commit c2b4c78, 2026-12-22): refactor(game): GameScene in Setup-/Update-Module aufgeteilt; Doku-Abschluss (CHANGELOG.md, MIT-LICENSE, README „Lizenz“ + „Benchmark-Showcase“) und Publikation als `SiLenTTz/moorland-mayhem`.
