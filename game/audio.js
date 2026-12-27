// Every sound is synthesised here when the game starts: no samples, no downloads.
// The crowd is built from dozens of separate sung voices, rendered once and then reused.
const Sound = (() => {
  let ac, comp, master, dry, echo, music, buf = {}, bed, clap, bedGain, clapGain, ready = false, musicTimer, step = 0, mood = 0, moodUntil = 0;
  const opts = { sound: true, music: true, voice: true };
  const R = (a, b) => a + Math.random() * (b - a);

  // One person making a vowel: a buzzing source through two mouth resonances.
  function voice(c, out, t, len, f0, f1, vowel, vol) {
    const o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + len);
    const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = R(4, 7); vg.gain.value = f0 * .025; vib.connect(vg).connect(o.frequency); vib.start(t); vib.stop(t + len);
    for (const [freq, q, lvl] of vowel) { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.frequency.value = freq * R(.9, 1.12); b.Q.value = q; bg.gain.value = lvl; o.connect(b).connect(bg).connect(g); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.12, len * .3)); g.gain.setValueAtTime(vol, t + len * .55); g.gain.linearRampToValueAtTime(0, t + len);
    p.pan.value = R(-.9, .9); g.connect(p).connect(out); o.start(t); o.stop(t + len);
  }
  const AH = [[760, 6, 1], [1250, 8, .6], [2700, 9, .2]], OH = [[470, 7, 1], [850, 8, .5], [2500, 10, .08]], EE = [[340, 7, .8], [2200, 9, .6]], VOWELS = [AH, OH, EE];
  function noise(c, len, shape = () => 1) { const b = c.createBuffer(2, len * c.sampleRate, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * shape(i / c.sampleRate); } return b; }
  function airy(c, out, len, vol, env) { // Breath and distance: soft filtered noise under the voices.
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise(c, len); f.type = 'bandpass'; f.frequency.value = 950; f.Q.value = .55; env(g.gain, vol); s.connect(f).connect(g).connect(out); s.start();
  }
  async function render(len, fill) { const c = new OfflineAudioContext(2, len * 44100, 44100); fill(c, c.destination); const b = await c.startRendering();
    let peak = 0; for (let ch = 0; ch < 2; ch++) for (const v of b.getChannelData(ch)) peak = Math.max(peak, Math.abs(v)); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] *= .9 / peak; } return b; }
  function loopable(b, fade = 1) { // Cross-fades the tail into the head so the loop has no seam.
    const n = Math.floor(fade * b.sampleRate), L = b.length - n, o = new AudioBuffer({ length: L, numberOfChannels: 2, sampleRate: b.sampleRate });
    for (let ch = 0; ch < 2; ch++) { const s = b.getChannelData(ch), d = o.getChannelData(ch); d.set(s.subarray(0, L)); for (let i = 0; i < n; i++) { const u = i / n; d[i] = s[i] * Math.sqrt(u) + s[L + i] * Math.sqrt(1 - u); } } return o; }
  const flat = (g, v) => { g.value = v; };
  async function build() {
    const jobs = {
      murmur: render(9, (c, o) => { airy(c, o, 9, .16, flat); for (let i = 0; i < 190; i++) { const f = R(95, 260); voice(c, o, R(0, 8.4), R(.25, .6), f, f * R(.85, 1.15), VOWELS[i % 3], R(.02, .07)); } }).then(b => loopable(b)),
      cheer: render(5, (c, o) => { airy(c, o, 5, .5, (g, v) => { g.setValueAtTime(0, 0); g.linearRampToValueAtTime(v, .35); g.setValueAtTime(v, 1.6); g.exponentialRampToValueAtTime(.001, 5); });
        for (let i = 0; i < 130; i++) { const t = Math.pow(Math.random(), 1.7) * 3, f = R(170, 520); voice(c, o, t, R(.7, 1.9), f, f * R(.8, 1.3), i % 4 ? AH : EE, R(.03, .11) * (1 - t / 4.5)); }
        for (let i = 0; i < 7; i++) { const w = c.createOscillator(), g = c.createGain(), t = R(.3, 3); w.frequency.setValueAtTime(R(1700, 2100), t); w.frequency.linearRampToValueAtTime(R(2500, 3100), t + .22); w.frequency.linearRampToValueAtTime(1900, t + .45); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.035, t + .05); g.gain.linearRampToValueAtTime(0, t + .45); w.connect(g).connect(o); w.start(t); w.stop(t + .5); } }),
      groan: render(2.6, (c, o) => { airy(c, o, 2.6, .12, (g, v) => { g.setValueAtTime(v, 0); g.linearRampToValueAtTime(0, 2.4); }); for (let i = 0; i < 80; i++) { const f = R(130, 300); voice(c, o, R(0, .3), R(.9, 1.9), f * 1.12, f * .72, OH, R(.04, .1)); } }),
      gasp: render(1.4, (c, o) => { for (let i = 0; i < 60; i++) { const f = R(160, 380); voice(c, o, R(0, .14), R(.4, .9), f, f * R(1.1, 1.3), OH, R(.04, .1)); } airy(c, o, 1.4, .1, (g, v) => { g.setValueAtTime(v, 0); g.linearRampToValueAtTime(0, 1.2); }); }),
      appeal: render(1.3, (c, o) => { for (let i = 0; i < 9; i++) { const f = R(190, 330), t = R(0, .07); voice(c, o, t, .3, f, f * 1.15, AH, .12); voice(c, o, t + .28, R(.55, .8), f * 1.35, f * 1.5, AH, .16); } }),
      clap: render(5, (c, o) => { const n = noise(c, .05, t => Math.exp(-t * 130)); for (let i = 0; i < 420; i++) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = n; f.type = 'bandpass'; f.frequency.value = R(850, 2300); f.Q.value = 1.6; g.gain.value = R(.05, .3); p.pan.value = R(-.95, .95); s.connect(f).connect(g).connect(p).connect(o); s.start(R(0, 4.9)); } }).then(b => loopable(b, .5)),
    };
    for (const k in jobs) buf[k] = await jobs[k];
  }
  async function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.release.value = .2; master = ac.createGain(); master.gain.value = .85; master.connect(comp).connect(ac.destination);
    dry = ac.createGain(); dry.connect(master); music = ac.createGain(); music.gain.value = .5; music.connect(master);
    const verb = ac.createConvolver(), vg = ac.createGain(); verb.buffer = noise(ac, 2.2, t => (t < .03 ? 0 : Math.exp(-(t - .03) * 3.4))); vg.gain.value = .22; echo = ac.createGain(); echo.connect(verb).connect(vg).connect(master); echo.connect(dry);
    apply(); await build();
    const loop = b => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(dry); s.start(); return g; };
    bedGain = loop(buf.murmur); clapGain = loop(buf.clap); ready = true;
  }
  function apply() { if (!ac) return; dry.gain.value = opts.sound ? 1 : 0; echo.gain.value = opts.sound ? 1 : 0; music.gain.value = opts.music ? .5 : 0; if (!opts.voice || !opts.sound) hush(); }
  // ---- building blocks for short sounds ----
  function ring(freq, vol, decay, when = 0, out = echo, type = 'sine', drop = 1) { const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); if (drop !== 1) o.frequency.exponentialRampToValueAtTime(freq * drop, t + decay); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .0015); g.gain.exponentialRampToValueAtTime(.0001, t + decay); o.connect(g).connect(out); o.start(t); o.stop(t + decay + .02); }
  function hiss(freq, q, vol, len, when = 0, out = echo, to = freq, attack = .001, type = 'bandpass') { const t = ac.currentTime + when, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss.b ||= noise(ac, 1); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .4); s.stop(t + len + .02); }
  function sample(name, vol, rate = 1, when = 0) { if (!ready) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[name]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(dry); s.start(ac.currentTime + when); }
  function crack(power, how) { // Willow on leather: a sharp click, then short woody resonances.
    const p = .28 + power * .55, edge = how === 'edge', k = R(.96, 1.05);
    hiss(edge ? 4200 : 2900, .8, (edge ? .45 : .9) * p, .018);
    if (edge) { ring(1900 * k, .22, .035); ring(3100 * k, .1, .02); return; }
    const sweet = how === 'middle' ? 1 : .6;
    ring(410 * k, .65 * p * sweet, .085, 0, echo, 'sine', .8); ring(905 * k, .5 * p, .055); ring(1640 * k, .3 * p, .035); ring(2750 * k, .16 * p, .02); ring(135, .5 * p * sweet, .07, 0, echo, 'sine', .6);
  }
  const drum = (hi, vol, when) => hi ? (ring(330, .28 * vol, .09, when, music, 'triangle', .8), hiss(1900, 1.2, .2 * vol, .05, when, music)) : (ring(92, .8 * vol, .2, when, music, 'sine', .55), hiss(300, 1, .15 * vol, .04, when, music));
  function dhol(bars = 1, vol = .8) { const beat = .155; for (let b = 0; b < bars; b++) 'L.HHL.H.L.HHL.HH'.split('').forEach((c, i) => { if (c !== '.') drum(c === 'H', vol * (i % 4 ? .8 : 1), (b * 16 + i) * beat); }); }
  function horns(notes, vol = .1) { let t = 0; for (const [n, len] of notes) { if (n) for (const det of [-5, 0, 6]) { const s = ac.currentTime + t, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 220 * 2 ** (n / 12); o.detune.value = det; f.type = 'lowpass'; f.frequency.setValueAtTime(500, s); f.frequency.linearRampToValueAtTime(2300, s + .05); f.frequency.linearRampToValueAtTime(1100, s + len); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .025); g.gain.setValueAtTime(vol * .8, s + len * .7); g.gain.linearRampToValueAtTime(0, s + len); o.connect(f).connect(g).connect(music); o.start(s); o.stop(s + len + .02); } t += len; } }
  // ---- menu tune: original, played live by a tiny sequencer ----
  const TUNE = [3, 0, 7, 0, 10, 0, 7, 5, 3, 0, 5, 7, 5, 0, 0, 0, 3, 0, 7, 0, 12, 0, 10, 7, 5, 3, 5, 0, 3, 0, 0, 0], BASS = [3, 3, -2, -2, 1, 1, -2, -2];
  function menuMusic(on) { clearInterval(musicTimer); musicTimer = null; if (!on || !ac) return; step = 0; let next = ac.currentTime + .08;
    musicTimer = setInterval(() => { while (next < ac.currentTime + .25) { const w = next - ac.currentTime, i = step++ % 32; if (opts.music) { const n = TUNE[i]; if (n) { const f = 440 * 2 ** (n / 12); ring(f, .13, .38, w, music, 'triangle'); ring(f * 2, .05, .2, w, music); }
      if (i % 4 === 0) ring(110 * 2 ** (BASS[i >> 2] / 12), .3, .34, w, music, 'triangle'); const c = 'L.HHL.H.'[i % 8]; if (step > 32 && c !== '.') drum(c === 'H', .38, w); } next += .165; } }, 60); }
  // ---- commentary, using the Mac's own offline voices ----
  // In the app the native window speaks; in a plain browser the browser does.
  let said = {}, talker; const native = window.webkit?.messageHandlers?.speak;
  const hush = () => native ? native.postMessage({ stop: true }) : window.speechSynthesis?.cancel();
  function say(lines, urgent) { if (!opts.voice || !opts.sound) return; const key = lines[0], i = said[key] = ((said[key] ?? Math.floor(Math.random() * lines.length)) + 1) % lines.length;
    if (native) return native.postMessage({ text: lines[i], urgent: !!urgent }); if (!window.speechSynthesis) return; if (speechSynthesis.speaking) { if (!urgent) return; speechSynthesis.cancel(); }
    if (!talker) { const v = speechSynthesis.getVoices().filter(v => v.localService && /^en/.test(v.lang)); talker = ['Rishi', 'Daniel', 'Karen', 'Samantha'].map(n => v.find(x => x.name.startsWith(n))).find(Boolean) || v[0]; }
    const u = new SpeechSynthesisUtterance(lines[i]); if (talker) u.voice = talker; u.rate = urgent ? 1.12 : 1.02; u.pitch = urgent ? 1.12 : 1; u.volume = .95; speechSynthesis.speak(u); }
  const excite = (level, secs) => { mood = Math.max(mood, level); moodUntil = ac.currentTime + secs; };
  function play(e, info = {}) {
    if (!ac || !opts.sound && !opts.music) return; const home = e.user !== false;
    switch (e.type) {
      case 'click': ring(1250, .12, .04, 0, dry); break;
      case 'move': ring(620, .07, .05, 0, dry, 'triangle'); break;
      case 'runup': for (let i = 0; i < 9; i++) hiss(260, 1, .1 + i * .02, .06, .1 + i * .185); excite(.45, 2); break;
      case 'release': hiss(900, 1.2, .12, .16, 0, echo, 2200, .05); break;
      case 'bounce': ring(150, .4, .06, 0, echo, 'sine', .55); hiss(700, .8, .2, .03); break;
      case 'swing': hiss(500, 1.5, .2, .2, .03, echo, 1700, .09); break;
      case 'bat': crack(e.power, e.how); if (e.power > .75 && e.how === 'middle') { sample('gasp', .4, 1, .15); excite(.8, 2); } break;
      case 'miss': if (Math.random() < .5) sample('gasp', .3); break;
      case 'gloves': hiss(620, 1, .5, .045); ring(180, .3, .05); break;
      case 'field': hiss(480, 1, .25, .05); break;
      case 'thud': ring(95, .3, .09, 0, echo, 'sine', .6); hiss(350, .8, .12, .05); break;
      case 'throw': hiss(700, 1.5, .1, .2, 0, echo, 1500, .06); break;
      case 'pad': ring(120, .6, .09, 0, echo, 'sine', .6); hiss(420, .8, .4, .05); break;
      case 'stumps': hiss(2400, .7, .7, .03); [0, .035, .08, .15, .24].forEach((t, i) => { ring(R(620, 780), .42 / (1 + i * .5), .09, t); ring(R(1350, 1750), .25 / (1 + i * .5), .06, t); }); break;
      case 'appeal': sample('appeal', .9, 1, .05); break;
      case 'drop': sample('groan', .7); say(['Dropped! That could be costly.', 'Oh, he has put it down!', 'It bursts through the hands!'], true); break;
      case 'call': say(['Yes!', 'Run!', 'Come on, one there!']); break;
      case 'noball': ring(880, .1, .3, 0, dry, 'square'); say(['No ball! Free hit coming up.']); break;
      case 'wide': say(['Wide ball.', 'Too wide, and the umpire signals.']); break;
      case 'runs': sample('gasp', .16); excite(.35, 1.5); clapGain && excite(.4, 1.6); break;
      case 'four': sample('cheer', home ? .75 : .32, 1.04); excite(1, 3); if (home) dhol(1, .8); say(['Four! Races away to the rope.', 'That is four! Beautifully placed.', 'Cracking shot, four runs!', 'No need to run for those. Four!', 'Finds the gap, and it is four!'], true); break;
      case 'six': sample('cheer', home ? 1 : .4, .97); if (home) { sample('cheer', .6, 1.12, .5); dhol(2, 1); horns([[3, .16], [7, .16], [10, .16], [15, .5]]); } excite(1, 5); say(['Six! That is enormous!', 'Up, up, and all the way! Six!', 'Into the crowd! What a strike!', 'That is out of here! Maximum!', 'Six runs! He has absolutely smashed it!'], true); break;
      case 'catch': hiss(520, 1, .5, .05); break;
      case 'wicket': sample(home ? 'groan' : 'cheer', home ? .9 : 1); if (!home) { sample('cheer', .5, 1.1, .4); dhol(1, 1); } excite(home ? .2 : 1, 4);
        say({ bowled: ['Bowled him! Knocked the stumps over!', 'Timber! Clean bowled!', 'Through the gate, and he is bowled!'], lbw: ['Given! L B W!', 'Up goes the finger! That was plumb in front.'], caught: ['In the air, and taken! He is out!', 'Caught! A big wicket.', 'Safe hands, and he has to go.'], 'run out': ['Run out! Short of his ground!', 'Direct hit, and he is gone! Run out!'] }[e.how], true); break;
      case 'milestone': sample('cheer', .9, 1, .4); horns([[3, .2], [3, .1], [7, .2], [10, .2], [12, .2], [15, .6]]); break;
      case 'over': if (info.line) say([info.line]); break;
      case 'innings': sample('cheer', .5); if (info.line) say([info.line], true); break;
      case 'result': if (e.won) { sample('cheer', 1); sample('cheer', .8, 1.1, 1.4); dhol(4, 1); horns([[3, .22], [7, .22], [10, .22], [15, .44], [12, .22], [15, .22], [19, .8]]); excite(1, 9); } else sample(e.tie ? 'gasp' : 'groan', .8); if (info.line) say([info.line], true); break;
      case 'toss': [0, .09, .2, .36].forEach((t, i) => ring(2400 + i * 180, .16, .5, t)); break;
    }
  }
  // Called every frame. tension is 0..1: how close the match is.
  function tick(inMatch, tension) { if (!ready) return; const t = ac.currentTime; if (t > moodUntil) mood = Math.max(0, mood - .012);
    bedGain.gain.setTargetAtTime(inMatch ? .24 + tension * .14 + mood * .24 : .06, t, .35); clapGain.gain.setTargetAtTime(inMatch ? Math.max(0, mood - .3) * .45 : 0, t, .3); }
  return { init, play, tick, menuMusic, opts, apply, build, buf, hush, tap: () => { const a = ac.createAnalyser(); a.fftSize = 4096; comp.connect(a); return a; }, get mood() { return mood; }, get ready() { return ready; } };
})();
