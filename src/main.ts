/** Moorland Mayhem – Featherstorm.
 * Boot: settings + language from the savegame, Phaser game with BootScene + GameScene,
 * DOM views on top (Title -> Menu -> Mode -> Map -> Game/HUD -> Pause/Results),
 * audio unlock on first interaction, CSS variables from the palette.
 */
import './style.css';
import * as Phaser from 'phaser';
import { audio } from './audio/audio';
import { DEFAULT_MAP_ID, MAP_LIST, type MapId } from './config/maps';
import { DEFAULT_MODE_ID, MODE_LIST, type ModeId } from './config/modes';
import { appEvents } from './core/events';
import { getLanguage, initLanguage, onLanguageChanged, t } from './core/i18n';
import { loadSave, saveStore } from './core/save';
import { initSettings, onSettingsChanged } from './core/settings';
import { GAME_SCENE_KEY, GameScene } from './game/GameScene';
import type { RoundResults } from './game/logic/roundResult';
import { todayDailySeed } from './game/logic/dailySeed';
import { BootScene } from './game/scenes/BootScene';
import { MAP_PALETTES, UI_PALETTE } from './render/palette';
import { HudView } from './ui/HudView';
import { MapSelectView, type MapCard } from './ui/MapSelectView';
import { MenuView } from './ui/MenuView';
import { ModeSelectView, type ModeCard } from './ui/ModeSelectView';
import { PauseView } from './ui/PauseView';
import { ResultsView } from './ui/ResultsView';
import { TitleView } from './ui/TitleView';
import { getUiLayer, type View } from './ui/ui';

const settings = initSettings(saveStore);
initLanguage(settings.language);

function applyDocumentTheme(): void {
  const root = document.documentElement;
  root.style.setProperty('--ui-bg', UI_PALETTE.background);
  root.style.setProperty('--ui-surface', UI_PALETTE.surface);
  root.style.setProperty('--ui-text', UI_PALETTE.text);
  root.style.setProperty('--ui-primary', UI_PALETTE.primary);
  root.style.setProperty('--ui-accent', UI_PALETTE.accent);
  root.style.setProperty('--ui-overlay', MAP_PALETTES[DEFAULT_MAP_ID].uiOverlay);
}

function applyDocumentLanguage(): void {
  document.documentElement.lang = getLanguage();
  document.title = t('app.title');
}

applyDocumentTheme();
applyDocumentLanguage();
onLanguageChanged(applyDocumentLanguage);
// Language setting changed in the UI → follow (also re-resolves 'auto').
onSettingsChanged(({ settings: next }) => initLanguage(next.language));

// Audio: apply persisted volumes, create the AudioContext on first pointer/key input.
audio.setVolumes(settings.volumes);
audio.unlock();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-container',
  backgroundColor: UI_PALETTE.background,
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  render: { antialias: true, roundPixels: false, powerPreference: 'high-performance' },
  // Audio runs on our own Web Audio manager; disable Phaser's to avoid a second AudioContext.
  audio: { noAudio: true },
  scene: [BootScene, GameScene],
});

// ------------------------------------------------------------------ view flow (DOM overlay over the canvas)

/** Mode + map chosen in the selection views; the results screen restarts with them. */
let selectedMode: ModeId = DEFAULT_MODE_ID;
let selectedMap: MapId = DEFAULT_MAP_ID;
const uiLayer = getUiLayer();
let overlay: View | null = null;
let hud: HudView | null = null;
let pauseView: PauseView | null = null;

function gameScene(): GameScene {
  return game.scene.getScene(GAME_SCENE_KEY) as GameScene;
}

async function showOverlay(view: View): Promise<void> {
  const previous = overlay;
  overlay = view;
  if (previous) await previous.detach();
  if (overlay === view) view.attach(uiLayer);
}

function closeOverlay(): Promise<void> {
  const previous = overlay;
  overlay = null;
  return previous ? previous.detach() : Promise.resolve();
}

function closePause(): Promise<void> {
  const previous = pauseView;
  pauseView = null;
  return previous ? previous.detach() : Promise.resolve();
}

function startRound(): void {
  void closePause();
  void closeOverlay();
  if (hud) void hud.destroy();
  hud = new HudView();
  hud.attach(uiLayer);
  appEvents.emit('map:changed', { mapId: selectedMap });
  game.scene.start(GAME_SCENE_KEY, { mode: selectedMode, map: selectedMap });
}

function showMenu(): void {
  game.scene.stop(GAME_SCENE_KEY);
  void closePause();
  if (hud) {
    void hud.destroy();
    hud = null;
  }
  void showOverlay(new MenuView({ onStart: showModeSelect, onBack: showTitle }));
}

/** Best score of a mode over all maps (null if never played). */
function bestScoreForMode(save: ReturnType<typeof loadSave>, mode: ModeId): number | null {
  const entries = Object.values(save.highscores[mode] ?? {});
  return entries.length ? Math.max(...entries.map((entry) => entry.score)) : null;
}

function showModeSelect(): void {
  const save = loadSave();
  const modes: ModeCard[] = MODE_LIST.map((config) => ({
    config,
    best: bestScoreForMode(save, config.id),
  }));
  const dailyBest = save.dailyBest[todayDailySeed()]?.score ?? null;
  void showOverlay(
    new ModeSelectView({
      modes,
      dailyBest,
      onSelect: (mode) => {
        selectedMode = mode;
        showMapSelect();
      },
      onBack: showMenu,
    }),
  );
}

function showMapSelect(): void {
  const save = loadSave();
  const maps: MapCard[] = MAP_LIST.map((config) => ({
    config,
    best: save.highscores[selectedMode]?.[config.id]?.score ?? null,
  }));
  void showOverlay(
    new MapSelectView({
      maps,
      onSelect: (map) => {
        selectedMap = map;
        startRound();
      },
      onBack: showModeSelect,
    }),
  );
}

function showTitle(): void {
  game.scene.stop(GAME_SCENE_KEY);
  void closePause();
  if (hud) {
    void hud.destroy();
    hud = null;
  }
  const best =
    selectedMode === 'daily'
      ? (loadSave().dailyBest[todayDailySeed()] ?? null)
      : (loadSave().highscores[selectedMode]?.[selectedMap] ?? null);
  void showOverlay(
    new TitleView({
      onStart: showMenu,
      bestScore: best?.score,
      bestRank: best?.rank,
    }),
  );
}

appEvents.on('game:booted', () => showTitle());

appEvents.on('game:roundEnd', ({ results }: { results: RoundResults }) => {
  if (hud) {
    void hud.destroy();
    hud = null;
  }
  void closePause();
  void showOverlay(new ResultsView({ results, onAgain: startRound, onMenu: showMenu }));
});

appEvents.on('game:state', ({ state }) => {
  if (state === 'paused') {
    if (pauseView) return;
    pauseView = new PauseView({
      onResume: () => gameScene().resume(),
      onRestart: () => startRound(),
      onMenu: () => showMenu(),
      onFinish: selectedMode === 'endless' ? () => gameScene().endRound() : undefined,
    });
    pauseView.attach(uiLayer);
    return;
  }
  void closePause();
});

// Dev-only test handle (not present in production builds): lets automated
// browser checks read live targets, weapon state and the current scene.
if (import.meta.env.DEV) {
  (window as unknown as { __mm: unknown }).__mm = {
    game,
    scene: () => gameScene(),
    targets: () =>
      gameScene().pool?.live.map((t) => ({ x: t.x, y: t.y, r: t.hitRadius, id: t.typeId })) ?? [],
  };
}
