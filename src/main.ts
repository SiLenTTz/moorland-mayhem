/** Moorland Mayhem – Featherstorm.
 * Boot: settings + language from the savegame, Phaser game with BootScene + GameScene,
 * DOM views on top (Title -> Game/HUD -> Pause/Results), audio unlock on first interaction,
 * CSS variables from the palette.
 */
import './style.css';
import * as Phaser from 'phaser';
import { audio } from './audio/audio';
import { DEFAULT_MAP_ID } from './config/maps';
import { appEvents } from './core/events';
import { getLanguage, initLanguage, onLanguageChanged, t } from './core/i18n';
import { loadSave, saveStore } from './core/save';
import { initSettings, onSettingsChanged } from './core/settings';
import { GAME_SCENE_KEY, GameScene } from './game/GameScene';
import type { RoundResults } from './game/logic/roundResult';
import { BootScene } from './game/scenes/BootScene';
import { MAP_PALETTES, UI_PALETTE } from './render/palette';
import { HudView } from './ui/HudView';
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

const ROUND_MODE = 'classic' as const;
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
  appEvents.emit('map:changed', { mapId: DEFAULT_MAP_ID });
  game.scene.start(GAME_SCENE_KEY, { mode: ROUND_MODE, map: DEFAULT_MAP_ID });
}

function showTitle(): void {
  game.scene.stop(GAME_SCENE_KEY);
  void closePause();
  if (hud) {
    void hud.destroy();
    hud = null;
  }
  const best = loadSave().highscores[ROUND_MODE]?.[DEFAULT_MAP_ID] ?? null;
  void showOverlay(
    new TitleView({ onStart: startRound, bestScore: best?.score, bestRank: best?.rank }),
  );
}

appEvents.on('game:booted', () => showTitle());

appEvents.on('game:roundEnd', ({ results }: { results: RoundResults }) => {
  if (hud) {
    void hud.destroy();
    hud = null;
  }
  void closePause();
  void showOverlay(new ResultsView({ results, onAgain: startRound, onMenu: showTitle }));
});

appEvents.on('game:state', ({ state }) => {
  if (state === 'paused') {
    if (pauseView) return;
    pauseView = new PauseView({
      onResume: () => gameScene().resume(),
      onRestart: () => startRound(),
      onMenu: () => showTitle(),
    });
    pauseView.attach(uiLayer);
    return;
  }
  void closePause();
});
