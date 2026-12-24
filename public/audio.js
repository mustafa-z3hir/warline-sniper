// Zero-dependency procedural Web Audio military SFX engine

window.WarAudio = (() => {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function noiseBurst(duration, filterFreq, gainVal, type = 'lowpass') {
    const c = ensure();
    if (!c) return;
    const len = Math.floor(c.sampleRate * duration);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
    const src = c.createBufferSource();
    src.buffer = buf;

    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, c.currentTime);

    const g = c.createGain();
    g.gain.setValueAtTime(gainVal, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);

    src.connect(filter).connect(g).connect(c.destination);
    src.start();
  }

  function tone(freq, endFreq, duration, gainVal, oscType = 'sine') {
    const c = ensure();
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = oscType;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, c.currentTime + duration);
    g.gain.setValueAtTime(gainVal, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + duration);
  }

  return {
    setEnabled(v) { enabled = v; },
    isEnabled() { return enabled; },
    shoot(heavy = false) {
      noiseBurst(heavy ? 0.34 : 0.22, heavy ? 900 : 1600, heavy ? 0.45 : 0.32);
      tone(heavy ? 120 : 180, 38, heavy ? 0.25 : 0.16, 0.35, 'sawtooth');
    },
    headshot() {
      tone(880, 1320, 0.12, 0.2, 'triangle');
      setTimeout(() => tone(1320, 1760, 0.18, 0.18, 'sine'), 65);
    },
    hit() {
      tone(320, 140, 0.08, 0.16, 'square');
    },
    explosion() {
      noiseBurst(0.65, 380, 0.55);
      tone(95, 24, 0.55, 0.4, 'sawtooth');
    },
    reload() {
      tone(420, 280, 0.07, 0.12, 'square');
      setTimeout(() => tone(520, 680, 0.08, 0.12, 'square'), 220);
    },
    drone() {
      tone(540, 1080, 0.28, 0.14, 'sine');
      setTimeout(() => tone(780, 1240, 0.22, 0.12, 'sine'), 160);
    },
    airstrike() {
      tone(900, 180, 0.6, 0.16, 'sawtooth');
      setTimeout(() => {
        noiseBurst(0.7, 420, 0.55);
        tone(85, 22, 0.6, 0.4, 'sawtooth');
      }, 420);
    },
    playerHit() {
      tone(150, 60, 0.18, 0.28, 'sawtooth');
    },
    click() {
      tone(640, 480, 0.04, 0.08, 'triangle');
    },
  };
})();
