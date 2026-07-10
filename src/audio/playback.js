import { dbToGain } from '../utils/audio.js';

let audioContext = null;
const bufferCache = new Map();

export function getAudioContext() {
  if (!audioContext) {
    audioContext = new AudioContext();
  }
  return audioContext;
}

export async function resumeContext() {
  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }
  return ctx;
}

export async function loadAudioBuffer(url) {
  if (bufferCache.has(url)) {
    return bufferCache.get(url);
  }
  const ctx = getAudioContext();
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load audio: ${url}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
  bufferCache.set(url, audioBuffer);
  return audioBuffer;
}

export function createPlaybackSession(buffer) {
  const ctx = getAudioContext();
  const dryGain = ctx.createGain();
  const wetGain = ctx.createGain();
  const outputGain = ctx.createGain();

  dryGain.connect(outputGain);
  wetGain.connect(outputGain);
  outputGain.connect(ctx.destination);

  let source = null;
  let effectTail = null;
  let startedAt = 0;
  let offset = 0;
  let playing = false;

  function wireSource() {
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(dryGain);
    if (effectTail) {
      dryGain.disconnect();
      dryGain.connect(effectTail);
    }
  }

  return {
    ctx,
    get source() {
      return source;
    },
    dryGain,
    wetGain,
    outputGain,
    get playing() {
      return playing;
    },
    get currentTime() {
      if (!playing) return offset;
      return (ctx.currentTime - startedAt + offset) % buffer.duration;
    },
    play() {
      if (playing) return;
      wireSource();
      source.start(0, offset % buffer.duration);
      startedAt = ctx.currentTime;
      playing = true;
    },
    pause() {
      if (!playing) return;
      offset = this.currentTime;
      source.stop();
      source.disconnect();
      playing = false;
    },
    stop() {
      if (playing) {
        source.stop();
        source.disconnect();
      }
      offset = 0;
      playing = false;
    },
    setDryWet(dry, wet) {
      dryGain.gain.setValueAtTime(dry, ctx.currentTime);
      wetGain.gain.setValueAtTime(wet, ctx.currentTime);
    },
    setOutputGainDb(db) {
      outputGain.gain.setValueAtTime(dbToGain(db), ctx.currentTime);
    },
    connectEffect(inputNode) {
      effectTail = inputNode;
      dryGain.disconnect();
      dryGain.connect(inputNode);
      inputNode.connect(wetGain);
    },
    bypassEffect() {
      dryGain.disconnect();
      dryGain.connect(outputGain);
      wetGain.gain.setValueAtTime(0, ctx.currentTime);
      dryGain.gain.setValueAtTime(1, ctx.currentTime);
    },
    useEffect() {
      if (effectTail) {
        dryGain.disconnect();
        dryGain.connect(effectTail);
      }
      dryGain.gain.setValueAtTime(0, ctx.currentTime);
      wetGain.gain.setValueAtTime(1, ctx.currentTime);
    },
    dispose() {
      try {
        source?.stop();
      } catch {
        // already stopped
      }
      source?.disconnect();
      dryGain.disconnect();
      wetGain.disconnect();
      outputGain.disconnect();
    },
  };
}

export class PlaybackController {
  constructor() {
    this.session = null;
    this.buffer = null;
    this.listeners = new Set();
    this.showingModified = false;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    for (const fn of this.listeners) fn(this.getState());
  }

  getState() {
    return {
      playing: this.session?.playing ?? false,
      showingModified: this.showingModified,
      loaded: Boolean(this.buffer),
    };
  }

  async load(url) {
    this.dispose();
    this.buffer = await loadAudioBuffer(url);
    this.session = createPlaybackSession(this.buffer);
    this.showingModified = false;
    this.notify();
    return this.buffer;
  }

  play() {
    this.session?.play();
    this.notify();
  }

  pause() {
    this.session?.pause();
    this.notify();
  }

  togglePlay() {
    if (this.session?.playing) this.pause();
    else this.play();
  }

  toggleAB() {
    if (!this.session) return;
    this.showingModified = !this.showingModified;
    if (this.showingModified) {
      this.session.useEffect();
    } else {
      this.session.bypassEffect();
    }
    this.notify();
  }

  setModified(show) {
    if (!this.session) return;
    this.showingModified = show;
    if (show) this.session.useEffect();
    else this.session.bypassEffect();
    this.notify();
  }

  connectEffect(inputNode) {
    this.session?.connectEffect(inputNode);
  }

  dispose() {
    this.session?.dispose();
    this.session = null;
    this.buffer = null;
    this.showingModified = false;
    this.notify();
  }
}

export const playback = new PlaybackController();
