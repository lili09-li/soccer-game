// Synthesised crowd and whistle sounds: no audio files, no network, just WebAudio.
// Everything here is created lazily on the first user gesture, so the page stays silent
// until the player actually plays.
export function createAudio() {
  let context = null;
  let muted = false;
  let cheerGain = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
      cheerGain = context.createGain();
      cheerGain.gain.value = 0;
      cheerGain.connect(context.destination);
      const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      noise.connect(filter);
      filter.connect(cheerGain);
      noise.start();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(frequency, duration, type, volume, when = 0) {
    if (muted || !ensure()) return;
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  return {
    unlock() {
      ensure();
      if (context && context.state === 'suspended') context.resume();
    },
    toggleMute() {
      muted = !muted;
      if (cheerGain) cheerGain.gain.value = 0;
      return muted;
    },
    isMuted() {
      return muted;
    },
    kick(power) {
      tone(140 + power * 60, 0.09, 'sine', 0.35);
      tone(70, 0.12, 'triangle', 0.25);
    },
    whistle(long) {
      tone(2350, long ? 0.7 : 0.22, 'square', 0.08);
      tone(2450, long ? 0.7 : 0.22, 'square', 0.05, 0.02);
      if (long) tone(2350, 0.5, 'square', 0.08, 0.8);
    },
    cheer() {
      if (muted || !ensure()) return;
      const now = context.currentTime;
      cheerGain.gain.cancelScheduledValues(now);
      cheerGain.gain.setValueAtTime(0.22, now);
      cheerGain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
      tone(523, 0.3, 'triangle', 0.12);
      tone(659, 0.3, 'triangle', 0.12, 0.08);
      tone(784, 0.5, 'triangle', 0.14, 0.16);
    },
    crowdBed(level) {
      if (!ensure() || muted) return;
      cheerGain.gain.setTargetAtTime(level, context.currentTime, 0.4);
    },
  };
}
