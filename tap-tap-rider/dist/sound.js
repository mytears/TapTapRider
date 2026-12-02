(() => {
  "use strict";
  let ctx, master, beat = 0, timer, settings;
  let rainNode = null, rainGain = null;
  let dynamicState = { rain: false, outside: true, tier: 0, rush: false };
  const notes = [0, 7, 12, 7, 4, 7, 12, 7, 0, 7, 11, 7, 3, 7, 10, 7];
  const roots = [48, 45, 41, 43];
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const patterns = {
    tap: 8, turbo: 12, fever: 16,
    pickup: [12, 28, 16], complete: [16, 36, 24],
    achievement: [18, 36, 18, 36, 28], phone: [32, 48, 32],
    coin: [10, 22, 10], event: [14, 24, 18], confetti: [20, 32, 20, 32, 40]
  };

  function tone(freq, len, type, vol, at = 0, end = freq) {
    if (!ctx || ctx.state !== "running") return;
    const now = ctx.currentTime + at, osc = ctx.createOscillator(), amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), now + len);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(vol, now + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + len);
    osc.connect(amp); amp.connect(master);
    osc.start(now); osc.stop(now + len + 0.015);
    osc.onended = () => { osc.disconnect(); amp.disconnect(); };
  }

  function ensureRainNode() {
    if (!ctx || rainNode) return;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.06 * white) / 1.06;
      data[i] = last * 2.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1350;
    filter.Q.value = 0.7;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0.0001;
    src.connect(filter);
    filter.connect(rainGain);
    rainGain.connect(master);
    src.start();
    rainNode = src;
  }

  function syncAmbience() {
    if (!ctx || ctx.state !== "running" || !rainGain) return;
    const active = !!(settings?.music && !settings.muted && !document.hidden && dynamicState.rain && dynamicState.outside);
    const target = active ? 0.065 : 0.0001;
    try {
      rainGain.gain.setTargetAtTime(target, ctx.currentTime, 0.25);
    } catch {}
  }

  function scheduleMusic() {
    clearTimeout(timer);
    const interval = dynamicState.rush ? 162 : dynamicState.tier >= 3 ? 172 : dynamicState.tier === 2 ? 190 : 210;
    timer = setTimeout(() => {
      musicTick();
      scheduleMusic();
    }, interval);
  }

  function musicTick() {
    syncAmbience();
    if (!settings?.music || settings.muted || document.hidden || ctx?.state !== "running") return;
    const step = beat % 16, root = roots[Math.floor(beat / 16) % roots.length];
    const lift = dynamicState.rush ? 2 : dynamicState.tier >= 3 ? 2 : 0;
    tone(hz(root + 12 + lift + notes[step]), 0.23, "triangle", 0.055);
    if (step % 4 === 0) tone(hz(root - 12 + lift + (step === 12 ? 7 : 0)), 0.46, "sine", 0.11);
    if (step % 8 === 4) tone(178, 0.07, "triangle", 0.045, 0, 60);
    // Sparkling upper harmony shimmer during Turbo/Fever or Rush Hour!
    if ((dynamicState.tier >= 2 || dynamicState.rush) && step % 2 === 1) {
      tone(hz(root + 24 + lift + notes[step]), 0.11, "sine", 0.022);
    }
    beat++;
  }

  function setAmbience(next) {
    if (next) Object.assign(dynamicState, next);
    syncAmbience();
  }

  function unlock(s) {
    settings = s;
    try {
      if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        ctx = new C();
        master = ctx.createGain();
        master.gain.value = 0.60;
        master.connect(ctx.destination);
        ensureRainNode();
        scheduleMusic();
      }
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      syncAmbience();
    } catch {}
  }

  function haptic(kind) {
    if (settings?.haptics === false || document.hidden) return;
    const pattern = patterns[kind];
    if (!pattern) return;
    try { if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(pattern); } catch {}
  }

  function effect(name, tier = 0, vehicle = "") {
    if (!settings?.sfx || settings.muted || document.hidden) return;
    if (name === "boost") {
      // Vehicle-distinct tactile boost cues!
      if (vehicle === "rocket") {
        tone(220 + tier * 60, 0.18, "sawtooth", 0.028, 0, 640 + tier * 110);
        tone(hz(tier >= 3 ? 81 : 74), 0.09, "triangle", 0.042, 0.03);
        return;
      }
      if (vehicle === "moto" || vehicle === "sport") {
        tone(125 + tier * 24, 0.12, "sawtooth", 0.03, 0, 210 + tier * 35);
      } else if (vehicle === "car") {
        tone(440, 0.05, "triangle", 0.03, 0, 520);
      } else if ((vehicle === "bike" || vehicle === "ebike") && tier >= 2) {
        tone(1320, 0.14, "sine", 0.032, 0.01);
      }
      const seq = tier >= 3 ? [69, 76, 81] : tier === 2 ? [64, 76] : [60, 71];
      seq.forEach((n, i) => tone(hz(n), 0.065, "square", tier >= 3 ? 0.04 : 0.034, i * 0.05));
      return;
    }
    if (name === "coin") {
      tone(hz(83), 0.08, "sine", 0.05, 0);
      tone(hz(88), 0.18, "sine", 0.055, 0.06);
      return;
    }
    if (name === "event") {
      [72, 76, 79, 84, 88].forEach((n, i) => tone(hz(n), 0.1, "triangle", 0.05, i * 0.045));
      return;
    }
    if (name === "confetti") {
      [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(hz(n), 0.18, "triangle", 0.055, i * 0.055));
      return;
    }
    if (name === "tick") {
      tone(880, 0.05, "triangle", 0.045, 0, 740);
      return;
    }
    if (name === "review") {
      [74, 79, 83].forEach((n, i) => tone(hz(n), 0.11, "sine", 0.04, i * 0.05));
      return;
    }
    const seq = {
      click: [72], lock: [55, 45, 38], accept: [67, 71, 74], arrive: [72, 76],
      pickup: [72, 76, 79], complete: [67, 71, 74, 79, 83],
      combo: [72, 76, 79, 84], achievement: [69, 73, 76, 81], phone: [84, 79, 84, 79]
    }[name] || [71];
    seq.forEach((n, i) => tone(hz(n), 0.13, "square", 0.037, i * 0.077));
  }

  window.RiderSound = { unlock, effect, haptic, setAmbience };
})();
