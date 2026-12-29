import { SfxTrigger } from "@kawsar/shared";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Plays built-in synthesized TV broadcast stings (zero external audio files required)
 * or uploaded MP3/WAV/OGG clips directly inside OBS Browser Source (`reroute_audio: true`).
 */
export function playBroadcastSfx(sfx: SfxTrigger): void {
  const vol = Math.max(0, Math.min(1, sfx.volume));

  if (sfx.kind === "upload" && sfx.url) {
    try {
      const audio = new Audio(sfx.url);
      audio.volume = vol;
      void audio.play().catch(() => {});
    } catch {
      // Ignore autoplay blocks in muted previews
    }
    return;
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(vol * 0.35, now);
  master.connect(ctx.destination);

  const playTone = (
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = "triangle",
    endFreq?: number
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + startOffset + duration);
    }
    gain.gain.setValueAtTime(0.001, now + startOffset);
    gain.gain.linearRampToValueAtTime(1, now + startOffset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  switch (sfx.builtinPreset) {
    case "breaking_sting":
      // Classic urgent 3-note TV breaking news sting
      playTone(523.25, 0.0, 0.14, "sawtooth");
      playTone(659.25, 0.13, 0.14, "sawtooth");
      playTone(783.99, 0.26, 0.42, "sawtooth");
      playTone(130.81, 0.26, 0.45, "triangle");
      break;
    case "intro_whoosh":
      playTone(180, 0.0, 0.45, "sine", 720);
      playTone(360, 0.12, 0.38, "triangle", 110);
      break;
    case "news_chime":
      playTone(659.25, 0.0, 0.35, "sine");
      playTone(880.0, 0.16, 0.45, "sine");
      playTone(1318.5, 0.32, 0.55, "sine");
      break;
    case "applause_soft": {
      // Filtered soft pink-like noise bursts simulating brief studio applause
      const bufferSize = Math.floor(ctx.sampleRate * 0.9);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1400;
      noise.connect(filter);
      filter.connect(master);
      noise.start(now);
      break;
    }
  }
}
