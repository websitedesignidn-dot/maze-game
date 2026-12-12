// Tiny WebAudio chimes, synthesised in code (no audio files). The context is created lazily on
// the first sound after a user gesture and every call is guarded, so the game is silent-safe in
// screenshot mode, in browsers without WebAudio, and when muted with M.

export function createSound() {
  let ctx = null;
  let muted = false;

  function tone(freq, seconds, type = 'sine', gain = 0.08, delay = 0) {
    if (muted) return;
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      amp.gain.setValueAtTime(gain, start);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      osc.connect(amp).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + seconds);
    } catch {
      // No audio available: the game simply stays quiet.
    }
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    play(event) {
      if (event === 'coin') tone(1180, 0.12, 'sine', 0.06);
      else if (event === 'key') {
        tone(784, 0.16, 'triangle', 0.09);
        tone(1175, 0.24, 'triangle', 0.09, 0.1);
      } else if (event === 'locked') tone(196, 0.2, 'square', 0.04);
      else if (event === 'level') {
        tone(659, 0.16, 'triangle', 0.09);
        tone(880, 0.16, 'triangle', 0.09, 0.12);
        tone(1319, 0.3, 'triangle', 0.09, 0.24);
      } else if (event === 'won') {
        tone(784, 0.2, 'triangle', 0.1);
        tone(988, 0.2, 'triangle', 0.1, 0.16);
        tone(1175, 0.2, 'triangle', 0.1, 0.32);
        tone(1568, 0.45, 'triangle', 0.1, 0.48);
      } else if (event === 'lost') tone(147, 0.7, 'sawtooth', 0.05);
    },
  };
}
