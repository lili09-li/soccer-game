// All sound is synthesised in the browser with WebAudio — no audio files, no network.
// The context is built lazily on the first user gesture, so the page stays silent
// until someone actually plays. A looped noise buffer through a bandpass filter is
// the crowd; short oscillator blips are the whistle, the kicks and the goal cheer.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let crowdGain = null;

  // Build the context and the crowd bed once, the first time sound is needed.
  // If the browser refuses audio, ctx stays null and every call below is a no-op.
  const build = () => {
    if (ctx !== null) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0;
      crowdGain.connect(ctx.destination);
      const seconds = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, seconds, seconds);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
      const loop = ctx.createBufferSource();
      loop.buffer = buffer;
      loop.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      band.Q.value = 0.6;
      loop.connect(band);
      band.connect(crowdGain);
      loop.start();
    } catch {
      ctx = null;
    }
    return ctx;
  };

  // One short tone: an oscillator that fades out. `delay` staggers notes in a chord.
  const blip = (freq, len, kind, vol, delay = 0) => {
    if (muted || build() === null) return;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + len);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + len + 0.05);
  };

  const sound = {
    unlock() {
      build();
      if (ctx !== null && ctx.state === 'suspended') ctx.resume();
    },
    toggleMute() {
      muted = !muted;
      if (crowdGain !== null) crowdGain.gain.value = 0;
      return muted;
    },
    isMuted() {
      return muted;
    },
    kick(power) {
      blip(140 + power * 60, 0.09, 'sine', 0.35);
      blip(70, 0.12, 'triangle', 0.25);
    },
    whistle(long) {
      blip(2350, long ? 0.7 : 0.22, 'square', 0.08);
      blip(2450, long ? 0.7 : 0.22, 'square', 0.05, 0.02);
      if (long) blip(2350, 0.5, 'square', 0.08, 0.8);
    },
    cheer() {
      if (muted || build() === null) return;
      const now = ctx.currentTime;
      crowdGain.gain.cancelScheduledValues(now);
      crowdGain.gain.setValueAtTime(0.22, now);
      crowdGain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
      blip(523, 0.3, 'triangle', 0.12);
      blip(659, 0.3, 'triangle', 0.12, 0.08);
      blip(784, 0.5, 'triangle', 0.14, 0.16);
    },
    crowdBed(level) {
      if (build() === null || muted) return;
      crowdGain.gain.setTargetAtTime(level, ctx.currentTime, 0.4);
    },
  };
  return sound;
}
