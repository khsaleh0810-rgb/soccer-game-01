// Synthesised sound: every effect is built from oscillators and filtered noise in the
// WebAudio API, so the game ships no audio files at all. The context is created on the first
// user gesture (browsers block audio before one) and stays muted until then.

export function createSound() {
  let context = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return context;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
      const length = Math.floor(context.sampleRate * 1.2);
      noiseBuffer = context.createBuffer(1, length, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    } catch {
      context = null;
    }
    return context;
  }

  function noise(when, duration, filterFreq, gainValue, type) {
    if (!context || !noiseBuffer) return;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = type || 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(gainValue, when + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    source.start(when);
    source.stop(when + duration + 0.05);
  }

  function tone(when, duration, freqStart, freqEnd, gainValue, type) {
    if (!context) return;
    const oscillator = context.createOscillator();
    oscillator.type = type || 'sine';
    oscillator.frequency.setValueAtTime(freqStart, when);
    if (freqEnd !== freqStart) oscillator.frequency.exponentialRampToValueAtTime(freqEnd, when + duration);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(gainValue, when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(when);
    oscillator.stop(when + duration + 0.05);
  }

  return {
    /** Call from any user gesture so later sounds are allowed to play. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** The thump of a boot on the ball. Harder kicks thump lower and louder. */
    kick(power) {
      if (muted || !ensure()) return;
      const now = context.currentTime;
      tone(now, 0.12, 150 + 60 * (1 - power), 55, 0.25 + 0.3 * power);
      noise(now, 0.07, 900, 0.12 + 0.1 * power, 'lowpass');
    },
    /** A short referee blast: one peep, or two for full time. */
    whistle(blasts) {
      if (muted || !ensure()) return;
      const now = context.currentTime;
      for (let index = 0; index < blasts; index += 1) {
        const start = now + index * 0.32;
        tone(start, 0.26, 2350, 2250, 0.14, 'square');
        tone(start, 0.26, 2480, 2380, 0.07, 'square');
      }
    },
    /** The crowd rising as the ball crosses the line. */
    cheer() {
      if (muted || !ensure()) return;
      const now = context.currentTime;
      noise(now, 1.6, 1100, 0.22, 'bandpass');
      noise(now + 0.05, 1.2, 2400, 0.08, 'highpass');
    },
    /** A soft click for menus and the tackle. */
    click() {
      if (muted || !ensure()) return;
      tone(context.currentTime, 0.06, 660, 520, 0.1, 'triangle');
    },
  };
}
