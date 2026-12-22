/**
 * AudioManager (module singleton): master/music/sfx/ambience buses, lazy AudioContext
 * creation after the first user interaction, voice limiting and the public SFX API.
 * Every play* method is a no-op until `ready`.
 */
import { appEvents } from '../core/events';
import type { EventAmbience } from '../config/events';
import { DEFAULT_SETTINGS, type Volumes } from '../core/settings';
import type { MapId } from '../config/maps';
import { DEFAULT_MAP_ID } from '../config/maps';
import { Ambience } from './ambience';
import { MusicDirector } from './music';
import {
  createImpulseResponse,
  createNoiseBuffer,
  playBossIntro,
  playBell,
  playBossDefeat,
  playBossPhase,
  playChainStep,
  playEventStart,
  playComboMilestone,
  playEmptyClick,
  playHit,
  playPerfectHit,
  playRareTarget,
  playReloadEnd,
  playReloadStart,
  playShot,
  playUiClick,
  playUiHover,
  type SfxKit,
  type Synth,
} from './sfx';

/** Hard cap on simultaneously sounding sfx sources. */
/** Event ambience requests are mapped onto the existing map profiles. */
const EVENT_AMBIENCE_MAP: Readonly<Record<EventAmbience, MapId>> = {
  rain: 'sturmklippen',
  storm: 'sturmklippen',
  night: 'mondbruch',
  fireflies: 'nebelmoor',
  frogs: 'nebelmoor',
};

export const MAX_VOICES = 24;

/** Sound family of an interactive prop hit (see `audio.prop`). */
export type PropSound = 'bell' | 'splash' | 'clang' | 'creak' | 'chime' | 'thud';
const UNLOCK_EVENTS: readonly (keyof WindowEventMap)[] = ['pointerdown', 'keydown'];

type AudioContextCtor = typeof AudioContext;

function resolveAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext ??
    null
  );
}

class AudioManager {
  private ctx: AudioContext | null = null;
  private kit: SfxKit | null = null;
  private master: GainNode | null = null;
  private music: GainNode | null = null;
  private sfx: GainNode | null = null;
  private ambienceBus: GainNode | null = null;
  private musicDirector: MusicDirector | null = null;
  private ambience: Ambience | null = null;
  private readonly voices = new Set<AudioScheduledSourceNode>();
  private unlockAttached = false;
  private volumes: Volumes = DEFAULT_SETTINGS.volumes;
  private pendingIntensity = 0.2;
  private pendingMap: MapId = DEFAULT_MAP_ID;
  private musicWanted = true;

  /** True once the AudioContext exists (after the first user interaction). */
  get ready(): boolean {
    return this.ctx !== null && this.kit !== null;
  }

  get context(): AudioContext | null {
    return this.ctx;
  }

  get activeVoices(): number {
    return this.voices.size;
  }

  /** Register one-time listeners that create the AudioContext on first pointer/key input. */
  unlock(): void {
    if (this.ready || this.unlockAttached || typeof window === 'undefined') return;
    this.unlockAttached = true;
    for (const type of UNLOCK_EVENTS) {
      window.addEventListener(type, this.onFirstInteraction, { once: true, capture: true });
    }
  }

  private readonly onFirstInteraction = (): void => {
    this.detachUnlockListeners();
    this.init();
  };

  private detachUnlockListeners(): void {
    for (const type of UNLOCK_EVENTS) {
      window.removeEventListener(type, this.onFirstInteraction, { capture: true });
    }
    this.unlockAttached = false;
  }

  private init(): void {
    const Ctor = resolveAudioContextCtor();
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.connect(ctx.destination);
    const music = ctx.createGain();
    music.connect(master);
    const sfx = ctx.createGain();
    sfx.connect(master);
    const ambienceBus = ctx.createGain();
    ambienceBus.connect(master);
    this.master = master;
    this.music = music;
    this.sfx = sfx;
    this.ambienceBus = ambienceBus;

    const reverb = ctx.createConvolver();
    reverb.buffer = createImpulseResponse(ctx);
    const reverbOut = ctx.createGain();
    reverbOut.gain.value = 0.9;
    reverb.connect(reverbOut);
    reverbOut.connect(master);

    const noise = createNoiseBuffer(ctx);
    this.kit = { ctx, out: sfx, reverb, noise, random: Math.random };
    this.applyVolumes();

    this.ambience = new Ambience(ctx, ambienceBus, noise);
    this.ambience.setMap(this.pendingMap);
    this.ambience.start();

    this.musicDirector = new MusicDirector(ctx, music);
    this.musicDirector.setIntensity(this.pendingIntensity);
    if (this.musicWanted) this.musicDirector.start();

    void ctx.resume();
    appEvents.emit('audio:unlocked', { sampleRate: ctx.sampleRate });
  }

  /** Voice-limited execution of a synth recipe. */
  private play(synth: (kit: SfxKit) => ReturnType<Synth>): void {
    const kit = this.kit;
    if (!kit || this.voices.size >= MAX_VOICES) return;
    for (const node of synth(kit)) {
      this.voices.add(node);
      node.onended = () => {
        this.voices.delete(node);
      };
    }
  }

  /* ----------------------------------- sfx ----------------------------------- */

  shot(): void {
    this.play((kit) => playShot(kit));
  }
  emptyClick(): void {
    this.play(playEmptyClick);
  }
  reloadStart(): void {
    this.play(playReloadStart);
  }
  reloadEnd(): void {
    this.play(playReloadEnd);
  }
  hit(): void {
    this.play(playHit);
  }
  perfectHit(): void {
    this.play(playPerfectHit);
  }
  comboMilestone(level: number): void {
    this.play((kit) => playComboMilestone(kit, level));
  }
  uiClick(): void {
    this.play(playUiClick);
  }
  uiHover(): void {
    this.play(playUiHover);
  }
  rareTarget(): void {
    this.play(playRareTarget);
  }
  bossIntro(): void {
    this.play(playBossIntro);
  }
  bossPhase(phase: number): void {
    this.play((kit) => playBossPhase(kit, phase));
  }
  bossDefeat(): void {
    this.play(playBossDefeat);
  }
  chainStep(step: number): void {
    this.play((kit) => playChainStep(kit, step));
  }
  eventStart(): void {
    this.play(playEventStart);
  }
  bell(): void {
    this.play(playBell);
  }
  /** Interactive prop hit – mapped onto the existing synth kit per sound family. */
  prop(sound: PropSound): void {
    switch (sound) {
      case 'bell':
        this.bell();
        return;
      case 'splash':
        this.hit();
        return;
      case 'clang':
        this.emptyClick();
        return;
      case 'creak':
        this.reloadStart();
        return;
      case 'chime':
        this.perfectHit();
        return;
      default:
        this.comboMilestone(1);
    }
  }
  /** Swap the ambience layer while an event runs (null restores the map profile). */
  setEventAmbience(kind: EventAmbience | null): void {
    this.ambience?.setMap(kind ? EVENT_AMBIENCE_MAP[kind] : this.pendingMap);
  }

  /* --------------------------------- control --------------------------------- */

  /** Music intensity 0–1 (calm ↔ frantic). Stored and applied when the context starts later. */
  setIntensity(intensity: number): void {
    const value = Math.min(1, Math.max(0, intensity));
    this.pendingIntensity = value;
    this.musicDirector?.setIntensity(value);
  }

  setMapAmbience(mapId: MapId): void {
    this.pendingMap = mapId;
    this.ambience?.setMap(mapId);
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicWanted = enabled;
    if (!this.musicDirector) return;
    if (enabled) this.musicDirector.start();
    else this.musicDirector.stop();
  }

  /** Perceptual (squared) volume curve per bus. */
  setVolumes(volumes: Volumes): void {
    this.volumes = { ...volumes };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    const curve = (value: number): number => value * value;
    const t = this.ctx?.currentTime ?? 0;
    this.master?.gain.setTargetAtTime(curve(this.volumes.master), t, 0.05);
    this.music?.gain.setTargetAtTime(curve(this.volumes.music), t, 0.05);
    this.sfx?.gain.setTargetAtTime(curve(this.volumes.sfx), t, 0.05);
    this.ambienceBus?.gain.setTargetAtTime(curve(this.volumes.ambience), t, 0.05);
  }

  /** Tear everything down (tests, hot reload). */
  dispose(): void {
    this.detachUnlockListeners();
    this.musicDirector?.dispose();
    this.ambience?.dispose();
    this.voices.clear();
    for (const node of [this.master, this.music, this.sfx, this.ambienceBus]) node?.disconnect();
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
    this.kit = null;
    this.master = null;
    this.music = null;
    this.sfx = null;
    this.ambienceBus = null;
    this.musicDirector = null;
    this.ambience = null;
  }
}

export const audio = new AudioManager();

// Bus wiring: other modules emit events instead of importing audio directly.
appEvents.on('settings:changed', ({ settings }) => audio.setVolumes(settings.volumes));
appEvents.on('audio:intensity', ({ intensity }) => audio.setIntensity(intensity));
appEvents.on('map:changed', ({ mapId }) => audio.setMapAmbience(mapId));
