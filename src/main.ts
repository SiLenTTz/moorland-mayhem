/**
 * Boot: settings + language from the savegame, Phaser game with the (placeholder) Boot
 * scene, audio unlock on first interaction, CSS variables from the palette.
 */
import './style.css';
import * as Phaser from 'phaser';
import { audio } from './audio/audio';
import { DEFAULT_MAP_ID } from './config/maps';
import { getLanguage, initLanguage, onLanguageChanged, t } from './core/i18n';
import { saveStore } from './core/save';
import { initSettings, onSettingsChanged } from './core/settings';
import { BootScene } from './game/scenes/BootScene';
import { MAP_PALETTES, UI_PALETTE } from './render/palette';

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

new Phaser.Game({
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
  scene: [BootScene],
});
