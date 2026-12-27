// Screens, controls, cameras and scoreboard. The rules live in sim.js.
const Game = (() => {
  const cv = document.getElementById('c'), g = cv.getContext('2d'), cam = Art.cam, { lerp, clamp, smooth } = Art, VH = 720;
  let VW = 1280, mode = 'title', m = null, sel = 0, clock = 0, hot = [], trail = [], confetti = [], cam0 = null, toss = null, prev = 'title', side = null, stumpT = 0, shake = 0, freshBalls = 0;
  const keys = {}, defaults = { team: 0, opp: 1, overs: 1, level: 0, auto: true, sky: 2, sound: true, music: true, voice: true, cup: null, rec: { played: 0, won: 0, best: 0, bestBy: '', total: 0, sixes: 0, cups: 0 } };
  let save = structuredClone(defaults); try { const s = JSON.parse(localStorage.getItem('sixer')); if (s) save = { ...save, ...s, rec: { ...defaults.rec, ...s.rec } }; } catch {}
  const store = () => { try { localStorage.setItem('sixer', JSON.stringify(save)); } catch {} };
  const OVERS = [2, 5, 10, 20], SKY = ['day', 'dusk', 'night'], ROUNDS = ['Quarter-final', 'Semi-final', 'Final'], AIM_NAMES = { '0,0': 'Natural', '0,1': 'Straight', '1,1': 'Cover', '1,0': 'Cut', '1,-1': 'Late cut', '-1,1': 'On drive', '-1,0': 'Pull', '-1,-1': 'Glance', '0,-1': 'Scoop' };
  const C = { ink: '#f5f3ea', dim: '#aab4d0', gold: '#ffc93c', panel: 'rgba(10,18,46,.88)', line: 'rgba(255,255,255,.14)', green: '#4cd07d', red: '#ff5d52' };
  const syncOpts = () => { Object.assign(Sound.opts, { sound: save.sound, music: save.music, voice: save.voice }); Sound.apply(); }; syncOpts();

  // ---- flow ----
  const go = to => { mode = to; sel = 0; Sound.menuMusic(['title', 'help', 'toss'].includes(to)); };
  function openToss(cup) { const c = save.cup, a = cup ? c.team : save.team, b = cup ? c.opps[c.round] : save.opp;
    toss = { teams: [a, b], overs: cup ? c.overs : OVERS[save.overs], level: cup ? clamp(c.level + (c.round === 2 ? 1 : 0), 0, 2) : save.level, cup, won: Math.random() < .5, aiBats: Math.random() < .5, t: 0 }; go('toss'); Sound.play({ type: 'toss' }); }
  function startCup() { if (!save.cup) { const opps = TEAMS.map((_, i) => i).filter(i => i !== save.team).sort(() => Math.random() - .5).slice(0, 3); save.cup = { team: save.team, opps, round: 0, overs: OVERS[save.overs], level: save.level }; store(); } openToss(true); }
  function startMatch(batFirst) { m = new Sim.Match({ teams: toss.teams, overs: toss.overs, level: toss.level, user: 0, batFirst, autoRun: save.auto, superOver: toss.superOver }); trail = []; side = null; confetti = []; freshBalls = 0; cam0 = null; go('match'); }
  function afterResult() {
    if (m.winner < 0) { toss = { ...toss, overs: 1, superOver: true }; const chase = m.inn.bat; return startMatch(chase); }
    if (toss.cup && save.cup) { if (m.winner === 0) { if (++save.cup.round > 2) { save.cup = null; save.rec.cups++; store(); return go('champion'); } } else save.cup = null; store(); }
    go('title');
  }
  function record() { const r = save.rec, n = m.innings.find(i => i.bat === 0); if (!n) return; r.played++; if (m.winner === 0) r.won++; r.total = Math.max(r.total, n.runs); n.order.forEach((o, i) => { r.sixes += o.s; if (o.r > r.best) { r.best = o.r; r.bestBy = m.name(0, i); } }); store(); }

  // ---- input ----
  const cycle = (k, n, d) => { save[k] = (save[k] + d + n) % n; if (k === 'team' && save.team === save.opp) save.opp = (save.opp + 1) % n; if (k === 'opp' && save.team === save.opp) save.opp = (save.opp + d + n) % n; store(); };
  const flip = k => { save[k] = !save[k]; store(); syncOpts(); if (m && k === 'auto') m.autoRun = save.auto; };
  const onOff = v => v ? 'On' : 'Off';
  function menu() {
    if (mode === 'title') return [
      { t: 'Your team', v: TEAMS[save.team].name, f: d => cycle('team', 8, d) }, { t: 'Opponent', v: TEAMS[save.opp].name, f: d => cycle('opp', 8, d) }, { t: 'Overs', v: OVERS[save.overs], f: d => cycle('overs', 4, d) },
      { t: 'Difficulty', v: Sim.LEVELS[save.level].name, f: d => cycle('level', 3, d) }, { t: 'Time of day', v: ['Day', 'Sunset', 'Night'][save.sky], f: d => cycle('sky', 3, d) }, { t: 'Running', v: save.auto ? 'Automatic' : 'I call the runs', f: () => flip('auto') },
      { t: 'Play match', go: () => openToss(false) }, { t: save.cup ? `World Cup: ${ROUNDS[save.cup.round]}` : 'World Cup', go: startCup }, { t: 'How to play', go: () => { prev = 'title'; go('help'); } }];
    if (mode === 'toss') return toss.won ? [{ t: 'Bat first', go: () => startMatch(0) }, { t: 'Bowl first', go: () => startMatch(1) }] : [{ t: 'Continue', go: () => startMatch(toss.aiBats ? 1 : 0) }];
    if (mode === 'paused') return [{ t: 'Resume', go: () => { mode = 'match'; } }, { t: 'Running', v: save.auto ? 'Automatic' : 'I call the runs', f: () => flip('auto') }, { t: 'Sound', v: onOff(save.sound), f: () => flip('sound') }, { t: 'Music', v: onOff(save.music), f: () => flip('music') }, { t: 'Commentary', v: onOff(save.voice), f: () => flip('voice') }, { t: 'How to play', go: () => { prev = 'paused'; mode = 'help'; } }, { t: 'Quit to menu', go: () => { Sound.hush(); m = null; go('title'); } }];
    if (mode === 'help') return [{ t: 'Back', go: () => { prev === 'paused' ? (mode = 'paused', sel = 0) : go('title'); } }];
    if (mode === 'champion') return [{ t: 'Back to menu', go: () => go('title') }];
    if (mode === 'match' && m.phase === 'over') { const list = m.userBowls ? [6, 7, 8, 9, 10].filter(i => m.canBowl(i)).map(i => ({ bowler: i, go: () => { m.chooseBowler(i); m.proceed(); sel = 0; } })) : []; return list.length ? list : [{ t: 'Next over', go: () => m.proceed() }]; }
    if (mode === 'match' && m.phase === 'innings') return [{ t: 'Start the chase', go: () => { m.proceed(); freshBalls = 0; cam0 = null; } }];
    if (mode === 'match' && m.phase === 'result') return [{ t: m.winner < 0 ? 'Play the super over' : 'Continue', go: afterResult }];
    return null;
  }
  const activate = (it, d = 1) => { Sound.play({ type: 'click' }); it.go ? it.go() : it.f(d); };
  function key(e) {
    if (e.metaKey || e.ctrlKey) return; const k = e.code; if (/^(Arrow|Space|Tab)/.test(k)) e.preventDefault(); if (e.repeat) return; keys[k] = true;
    const first = !Sound.ready; Sound.init().then(() => { if (first && ['title', 'help', 'toss'].includes(mode)) Sound.menuMusic(true); });
    if (k === 'KeyM') return flip('sound'); if (k === 'KeyN') return flip('music'); if (k === 'KeyV') return flip('voice');
    const items = menu();
    if (k === 'Escape' || k === 'KeyP') { if (mode === 'match' && m.phase !== 'result') { mode = 'paused'; sel = 0; Sound.hush(); } else if (mode === 'paused') mode = 'match'; else if (mode === 'help') items[0].go(); else if (mode === 'toss') go('title'); return; }
    if (items) { const n = items.length; sel = Math.min(sel, n - 1);
      if (k === 'ArrowDown' || k === 'ArrowUp') { sel = (sel + (k === 'ArrowDown' ? 1 : n - 1)) % n; Sound.play({ type: 'move' }); }
      else if ((k === 'ArrowLeft' || k === 'ArrowRight') && items[sel].f) activate(items[sel], k === 'ArrowLeft' ? -1 : 1);
      else if ((k === 'Enter' || k === 'Space') && !(mode === 'match' && m.t < .5 && m.phase === 'over')) activate(items[sel]); return; }
    if (mode !== 'match') return;
    if (m.userBats) { const kind = { Space: 'ground', KeyS: 'ground', KeyD: 'loft', KeyA: 'defend' }[k];
      if (m.phase === 'play' && (k === 'Space' || k === 'KeyR')) m.callRun(); else if (kind) m.swing(kind, (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0)); }
    else { if (k === 'Space') m.phase === 'ready' ? m.start() : m.bowlPress(); if (m.phase === 'ready') { if (/^Digit[1-4]$/.test(k)) { m.aim.type = +k[5] - 1; Sound.play({ type: 'click' }); } if (k === 'KeyF') { m.setField((m.field + 1) % 3); Sound.play({ type: 'click' }); } } }
  }
  addEventListener('keydown', key); addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (mode === 'match' && m.phase !== 'result') { mode = 'paused'; sel = 0; } });
  const at = e => { const s = VH / innerHeight; return [e.clientX * s, e.clientY * s]; };
  addEventListener('mousemove', e => { const [x, y] = at(e); const h = hot.find(h => x > h.x && x < h.x + h.w && y > h.y && y < h.y + h.h); cv.style.cursor = h ? 'pointer' : 'default'; if (h && h.i !== undefined) sel = h.i; });
  addEventListener('click', e => { const [x, y] = at(e), h = hot.find(h => x > h.x && x < h.x + h.w && y > h.y && y < h.y + h.h); Sound.init().then(() => { if (['title', 'help', 'toss'].includes(mode)) Sound.menuMusic(true); }); if (h) h.fn(x < h.x + h.w / 2 ? -1 : 1); });

  // ---- per-frame ----
  function update(dt) {
    clock += dt; if (toss) toss.t += dt; shake = Math.max(0, shake - dt * 3); let tension = 0;
    if (mode === 'match') {
      if (m.phase === 'ready' && m.userBowls) { const a = m.aim, v = dt * 1.5; a.x = clamp(a.x + ((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * v, -.9, 1.2); a.z = clamp(a.z + ((keys.ArrowUp ? -1 : 0) + (keys.ArrowDown ? 1 : 0)) * v * 3.4, 1.3, 11); }
      const was = m.phase; m.update(dt); if (was !== m.phase && m.phase === 'ready') { trail = []; freshBalls++; } if (m.stumpsHit < 0) stumpT = 0; else stumpT += dt;
      if (m.ball && ['flight', 'play'].includes(m.phase)) { trail.push({ ...m.ball }); if (trail.length > 16) trail.shift(); }
      const n = m.inn; tension = m.target ? clamp(1.1 - Math.abs((m.target - n.runs) - (m.overs * 6 - n.balls) * 1.4) / 30, 0, 1) * n.balls / (m.overs * 6) : .2;
      for (const e of m.events.splice(0)) { if (e.type === 'six' || (e.type === 'result' && e.won)) burst(e.type === 'six' ? 90 : 260); if (e.type === 'stumps') shake = .7; if (e.type === 'result') record(); Sound.play(e, { line: line(e.type) }); }
      moveCam(dt);
    } else if (!['paused'].includes(mode) && !(mode === 'help' && m)) { const a = clock * .07; Object.assign(cam, { x: Math.sin(a) * 34, z: 10 + Math.cos(a) * 34, y: 9, yaw: a + Math.PI - .38, pitch: .1, f: 640 }); }
    Sound.tick(mode === 'match', tension);
    confetti = confetti.filter(c => { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 260 * dt; c.vx *= .99; c.a += c.s * dt; return c.y < VH + 20; });
  }
  const line = type => { const n = m.inn; if (type === 'over') return `End of the over. ${TEAMS[m.teams[n.bat]].name} are ${n.runs} for ${n.wkts}.`; if (type === 'innings') return `${TEAMS[m.teams[n.bat]].name} finish on ${n.runs}. The target is ${n.runs + 1}.`; if (type === 'result') return m.winner < 0 ? 'Unbelievable! The scores are level! We go to a super over!' : `${TEAMS[m.teams[m.winner]].name} win ${m.margin}!`; };
  const burst = n => { for (let i = 0; i < n; i++) confetti.push({ x: Math.random() * VW, y: -Math.random() * 260, vx: (Math.random() - .5) * 160, vy: 40 + Math.random() * 160, a: Math.random() * 6, s: (Math.random() - .5) * 12, c: ['#ffc93c', '#ff5d52', '#4cd07d', '#5aa9ff', '#fff'][i % 5] }); };
  function moveCam(dt) {
    let w; const b = m.ball, live = m.phase === 'play' || (m.phase === 'dead' && m.play);
    if (live && b) {
      const far = Math.hypot(b.x, b.z); if (side === null) side = m.hit.az * Math.PI / 180;
      const back = clamp(9 + far * .16, 9, 20), cx = b.x * .72 - Math.sin(side) * back, cz = b.z * .72 - Math.cos(side) * back; const R = Math.hypot(cx, cz - 10), k = R > 58 ? 58 / R : 1, x = cx * k, z = 10 + (cz - 10) * k;
      const y = 5 + Math.min(9, far * .13), d = Math.hypot(b.x - x, b.z - z); w = { x, y, z, yaw: Math.atan2(b.x - x, b.z - z), pitch: Math.atan2(y - b.y * .85 - .8, d), f: 700 };
    } else { side = null; w = m.userBowls ? { x: -.25, y: 5.4, z: 36.5, yaw: Math.PI, pitch: .135, f: 1750 } : { x: .1, y: 2.75, z: -6.3, yaw: 0, pitch: .135, f: 760 }; }
    if (!cam0) { cam0 = true; Object.assign(cam, w); return; }
    const k = 1 - Math.exp(-dt * (live ? 3.6 : 7)); let da = (w.yaw - cam.yaw) % (Math.PI * 2); if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
    if (!live && m.phase === 'ready' && m.t < .1) { Object.assign(cam, w); return; }
    cam.yaw += da * k; for (const q of ['x', 'y', 'z', 'pitch', 'f']) cam[q] = lerp(cam[q], w[q], k);
  }

  // ---- drawing ----
  const font = (s, w = 600) => { g.font = `${w} ${s}px "Avenir Next", -apple-system, sans-serif`; };
  const text = (t, x, y, s, col = C.ink, al = 'left', w = 600) => { font(s, w); g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillStyle = col; g.fillText(t, x, y); };
  const box = (x, y, w, h, r = 10, fill = C.panel, stroke) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = 2; g.stroke(); } };
  const kit = (t, who, extra) => ({ kit: TEAMS[t].kit, trim: TEAMS[t].trim, team: t, who, num: [7, 18, 45, 10, 63, 1, 93, 33, 8, 99, 23][who], ...extra });
  function world() {
    const kits = m ? m.teams.map(t => TEAMS[t].kit) : [TEAMS[save.team].kit, TEAMS[save.opp].kit]; Art.ground({ sky: SKY[save.sky], time: clock, mood: Sound.ready ? Sound.mood : m?.result?.runs >= 4 ? 1 : 0, kits });
    const items = [], put = (x, z, f) => { const p = Art.project(x, .5, z); if (p) items.push({ d: p[3], f }); }, P = Art.P;
    if (!m) { TEAMS.forEach((t, i) => { const a = i / 8 * 6.283, x = Math.sin(a) * 9, z = 10 + Math.cos(a) * 9; put(x, z, () => Art.person(x, z, a, i % 2 ? Art.batPose(null, 0, clock + i, .3 + .3 * Math.sin(clock + i)) : P.ready(clock + i), kit(i, i))); }); }
    else {
      const n = m.inn, bt = m.teams[n.bat], ft = m.teams[n.bowl], ru = m.phase === 'runup' ? m.t / (Sim.RUNUP * 1.08) : null, inAir = m.phase === 'flight';
      m.fielders.forEach(f => {
        let { x, z, face } = f, pose; const act = f.act;
        if (f.bowler && ['ready', 'runup', 'flight'].includes(m.phase)) { face = Math.PI; const spin = m.isSpin, start = spin ? 24.5 : 31, stride = spin ? .7 : .8;
          if (m.phase === 'ready') { x = .75; z = start; pose = P.stand(); } else if (ru !== null) { x = .75; z = lerp(start, 19.1, ru); pose = ru < stride ? P.run((start - z) * (spin ? 1.4 : 1), .12) : P.bowl((ru - stride) / (1 - stride) * .72); if (ru >= stride) f.run = 0; }
          else { const u = m.t / .7; z = lerp(19.1, f.hz, smooth(u)); x = lerp(.75, f.hx, smooth(u)); pose = u < .45 ? P.bowl(.72 + u * .62) : P.ready(clock); } }
        else if (act === 'catch') pose = P.catch(); else if (act === 'pickup' && m.play?.held === f) pose = P.pickup(); else if (act === 'throw' && m.phase === 'play') pose = P.throw();
        else if (f.moving) pose = P.run(f.run); else pose = f.keeper ? P.keeper() : P.ready(clock + x);
        if (f.keeper && pose) pose = { ...pose, gloves: true };
        put(x, z, () => Art.person(x, z, face, pose, kit(ft, f.who, { alpha: f.keeper && m.isSpin && m.userBats && m.phase !== 'play' ? .45 : 1 })));
      });
      const [ps, pn] = m.result?.pair || [n.striker, n.non], [rs, rn] = m.runners(), run = m.runState.active || m.runState.n > 0, shotT = m.shot ? (m.phase === 'flight' ? m.t - m.shot.at : m.shot.done = (m.shot.done ?? .13) + .016 * (mode === 'match' ? 1 : 0)) : null;
      const lift = ru !== null ? smooth(ru * 2 - 1) : inAir ? 1 : 0, runDir = (m.runState.n + (m.runState.active ? 0 : 1)) % 2;
      const out = m.phase === 'dead' && m.result.wicket, bx = m.del && (inAir || m.phase === 'dead') && m.shot ? clamp(m.del.at(m.del.timeAt(1)).x - .1, -.35, .5) * smooth(shotT / .13) : m.batX || 0; m.batX = m.phase === 'ready' ? 0 : bx;
      const runPose = d => ({ ...P.run(d), pads: true }), kb = who => kit(bt, who);
      if (run) { put(1.45, rs, () => Art.person(1.45, rs, runDir ? Math.PI : 0, m.runState.active ? runPose(rs) : { ...P.stand(), pads: true }, kb(ps))); }
      else put(-.62 + bx, .95, () => Art.person(-.62 + bx, .95, Math.PI / 2, Art.batPose(m.shot, shotT, clock, lift), kb(ps)));
      put(-1.35, rn, () => Art.person(-1.35, rn, m.runState.active ? (runDir ? 0 : Math.PI) : Math.PI, m.runState.active ? runPose(rn) : { ...P.stand(), pads: true }, kb(pn)));
      const res = m.phase === 'dead' && m.result, sig = !res || m.t < .3 ? P.stand() : out ? P.out() : res.text === 'SIX!' ? P.six() : res.text === 'FOUR!' ? P.four(clock) : res.text === 'Wide' ? P.wide() : P.stand();
      const ump = { kit: '#e9edf2', trim: '#24304f', who: 1, team: 1, hat: '#fff' }; if (!m.userBowls || m.play) put(0, 23, () => Art.person(0, 23, Math.PI, sig, ump)); put(-21, .5, () => Art.person(-21, .5, Math.PI / 2, P.stand(), ump));
      if (m.phase === 'ready' && m.userBowls) Art.marker(m.aim.x, m.aim.z, .26, 'rgba(255,201,60,A)'); else if (m.phase === 'flight' && !m.contacted && m.userBats && m.level.marker && m.t * m.level.pace < m.del.t1) Art.marker(m.del.px, m.del.pz, .2, 'rgba(255,93,82,A)');
      if (m.ball && !(m.phase === 'dead' && m.play?.held && m.result.wicket !== 'run out')) put(m.ball.x, m.ball.z, () => Art.ball(m.ball, m.phase === 'dead' ? [] : trail, '#fdfdf8'));
    }
    for (const [z, e] of [[0, 0], [20.12, 1]]) put(0, z, () => Art.stumps(z, m && m.stumpsHit === e ? stumpT : -1));
    items.sort((a, b) => b.d - a.d).forEach(i => i.f());
  }
  const overs = b => `${Math.floor(b / 6)}.${b % 6}`, flag = (t, x, y, w = 44, h = 26) => { box(x, y, w, h, 5, TEAMS[t].kit); g.fillStyle = TEAMS[t].trim; g.fillRect(x, y + h - 5, w, 3); text(TEAMS[t].code, x + w / 2, y + h * .62, h * .5, '#fff', 'center', 800); };
  function hud() {
    const n = m.inn, bt = m.teams[n.bat], y = VH - 74, bw = n.bowling[n.bowler]; const [s, p] = m.result?.pair || [n.striker, n.non];
    box(24, y, VW - 48, 56, 12); flag(bt, 38, y + 13, 56, 30); text(`${n.runs}/${n.wkts}`, 108, y + 38, 31, C.ink, 'left', 800); font(31, 800); const sw = g.measureText(`${n.runs}/${n.wkts}`).width; text(`${overs(n.balls)} of ${m.overs} ov`, 122 + sw, y + 37, 16, C.dim);
    const x = 330; [[s, true], [p, false]].forEach(([i, on], k) => { const o = n.order[i]; if (!o) return; text((on ? '▸ ' : '   ') + m.name(n.bat, i), x, y + 23 + k * 22, 16, on ? C.gold : C.ink); text(`${o.r} (${o.b})`, x + 215, y + 23 + k * 22, 16, C.ink, 'right', 700); });
    text(m.name(n.bowl, n.bowler), x + 262, y + 23, 16); text(`${bw.w}-${bw.r}  (${overs(bw.b)})`, x + 262, y + 45, 16, C.dim, 'left', 700);
    let ox = x + 420; for (const q of n.overLog.slice(-9)) { const col = q === 'W' ? C.red : q === '6' ? '#8b5cf6' : q === '4' ? '#2f9e5f' : 'rgba(255,255,255,.14)'; g.fillStyle = col; g.beginPath(); g.arc(ox, y + 28, 14, 0, 7); g.fill(); text(q, ox, y + 33, q.length > 1 ? 11 : 14, '#fff', 'center', 800); ox += 32; }
    if (m.target) { const need = Math.max(0, m.target - n.runs), left = m.overs * 6 - n.balls; text(`Need ${need} from ${left}`, VW - 42, y + 25, 18, C.gold, 'right', 800); text(left ? `Rate needed ${(need / left * 6).toFixed(1)}` : '', VW - 42, y + 45, 14, C.dim, 'right'); } else { text(`Rate ${(n.balls ? n.runs / n.balls * 6 : 0).toFixed(1)}`, VW - 42, y + 25, 18, C.ink, 'right', 800); text(m.superOver ? 'Super over' : toss?.cup && save.cup ? ROUNDS[save.cup.round] : '1st innings', VW - 42, y + 45, 14, C.dim, 'right'); }
    if (m.freeHit && m.phase !== 'dead') { box(VW / 2 - 70, 24, 140, 36, 18, C.red); text('FREE HIT', VW / 2, 49, 19, '#fff', 'center', 800); }
    radar(); if (m.del && m.phase !== 'ready') { box(24, 24, 176, 58, 10); text(`${Math.round(m.del.kmh)} km/h`, 40, 50, 22, C.ink, 'left', 800); text(m.phase === 'flight' && m.userBats && !m.contacted ? '' : m.del.type, 40, 71, 14, C.dim); }
    if (m.userBats) batHud(); else bowlHud(); if (m.phase === 'dead') banner();
  }
  function radar() { const R = 74, x = VW - R - 26, y = R + 26, flipS = m.userBowls ? -1 : 1, q = (wx, wz) => [x + wx / 65 * R * flipS, y - (wz - 10) / 65 * R * flipS]; g.globalAlpha = .92; g.fillStyle = '#23602f'; g.beginPath(); g.arc(x, y, R + 3, 0, 7); g.fill(); g.strokeStyle = '#f6f3e4'; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1; const [px, py] = q(0, 10); g.fillStyle = '#dcc48c'; g.fillRect(px - 2.5, py - 12, 5, 24);
    for (const f of m.fielders) { const [a, b] = q(f.x, f.z); g.fillStyle = f === m.play?.chaser?.f ? C.gold : '#fff'; g.beginPath(); g.arc(a, b, 3.6, 0, 7); g.fill(); } if (m.ball) { const [a, b] = q(m.ball.x, m.ball.z); g.fillStyle = C.red; g.beginPath(); g.arc(clamp(a, x - R, x + R), clamp(b, y - R, y + R), 4.2, 0, 7); g.fill(); } }
  const hint = t => { font(16); const w = g.measureText(t).width + 36; box(VW / 2 - w / 2, VH - 122, w, 34, 17); text(t, VW / 2, VH - 99, 16, C.ink, 'center'); };
  function batHud() {
    const ax = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), ay = (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0), x = VW - 100, y = 268;
    if (['ready', 'runup', 'flight'].includes(m.phase)) { box(x - 74, y - 62, 148, 142, 12); g.strokeStyle = C.line; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 42, 0, 7); g.stroke(); for (const k in Sim.AIMS) { if (k === '0,0') continue; const [a, b] = k.split(',').map(Number), l = Math.hypot(a, b), on = a === ax && b === ay; g.fillStyle = on ? C.gold : C.dim; g.beginPath(); g.arc(x + a / l * 42, y - b / l * 42, on ? 8 : 4, 0, 7); g.fill(); } text(AIM_NAMES[`${ax},${ay}`], x, y + 68, 16, C.gold, 'center', 700); }
    if (m.timing && ['flight', 'play', 'dead'].includes(m.phase)) { const w = 240, bx = VW / 2 - w / 2, by = 92; box(bx - 14, by - 32, w + 28, 58, 10); const gr = g.createLinearGradient(bx, 0, bx + w, 0); gr.addColorStop(0, C.red); gr.addColorStop(.3, C.gold); gr.addColorStop(.42, C.green); gr.addColorStop(.58, C.green); gr.addColorStop(.7, C.gold); gr.addColorStop(1, C.red); g.fillStyle = gr; g.fillRect(bx, by + 6, w, 9); g.fillStyle = '#fff'; g.fillRect(bx + w / 2 + clamp(m.timing.e, -1, 1) * w / 2 - 2, by + 1, 4, 19); text(m.timing.label, VW / 2, by - 8, 18, C.ink, 'center', 700); }
    if (m.phase === 'play' && !m.autoRun) hint(m.runState.active ? 'Running. Space again for one more' : 'Space to run'); else if (freshBalls < 8 && ['ready', 'runup', 'flight'].includes(m.phase)) hint('Arrows aim    Space hit along the ground    D hit in the air    A defend');
  }
  function bowlHud() {
    if (m.phase === 'ready' || m.phase === 'runup') { const y = 98; m.types.forEach((b, i) => { const on = m.aim.type === i, by = y + i * 40; box(24, by, 176, 34, 8, on ? C.gold : C.panel); text(`${i + 1}  ${b.name}`, 38, by + 23, 16, on ? '#141c3a' : C.ink, 'left', 700); if (m.phase === 'ready') hot.push({ x: 24, y: by, w: 176, h: 34, fn: () => { m.aim.type = i; } }); });
      box(24, y + 168, 176, 34, 8); text(`F  ${Sim.FIELDS[m.field].name} field`, 38, y + 191, 15, C.ink, 'left', 700); if (m.phase === 'ready') hot.push({ x: 24, y: y + 168, w: 176, h: 34, fn: () => m.setField((m.field + 1) % 3) }); }
    if (m.phase === 'runup' || (m.phase === 'flight' && m.t < .8)) { const w = 420, x = VW / 2 - w / 2, y = 46, M = 1.08, at = v => x + v / M * w; box(x - 14, y - 12, w + 28, 90, 10); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x, y, w, 24); g.fillStyle = C.gold; g.fillRect(at(.8), y, at(1) - at(.8), 24); g.fillStyle = C.green; g.fillRect(at(.885), y, at(.955) - at(.885), 24); g.fillStyle = C.red; g.fillRect(at(1), y, at(M) - at(1), 24); const v = m.press ?? (m.phase === 'runup' ? m.meter : M); g.fillStyle = '#fff'; g.fillRect(at(Math.min(v, M)) - 3, y - 6, 6, 36);
      const msg = m.press === null ? (m.phase === 'flight' ? 'No release: loose ball' : 'Space in the green') : m.press > 1 ? 'Overstepped!' : Math.abs(m.press - .92) < .036 ? 'Perfect release!' : m.press < .92 ? 'Released early' : 'Released late'; text(msg, VW / 2, y + 58, 22, C.ink, 'center', 800); }
    else if (m.phase === 'ready') hint('Arrows move the target    1-4 choose the ball    Space to run in');
  }
  function banner() { const r = m.result, k = smooth(m.t * 5); if (r.big) { const col = r.wicket ? C.red : r.runs === 6 ? '#8b5cf6' : r.runs === 4 ? '#2f9e5f' : C.gold; g.globalAlpha = k; g.fillStyle = 'rgba(8,14,38,.84)'; g.fillRect(0, 190, VW, 128); g.fillStyle = col; g.fillRect(0, 190, VW * k, 6); g.fillRect(VW * (1 - k), 312, VW * k, 6); text(r.text, VW / 2, 262, 66 * (1.5 - .5 * k), C.ink, 'center', 900); text(r.sub, VW / 2, 298, 21, C.ink, 'center'); g.globalAlpha = 1; } else { font(26, 800); const w = Math.max(150, g.measureText(r.text).width + 50); box(VW / 2 - w / 2, 160, w, 44, 22); text(r.text, VW / 2, 191, 26, C.ink, 'center', 800); if (r.sub.trim()) text(r.sub, VW / 2, 228, 17, C.gold, 'center', 700); } }

  function list(items, x, y, w, h = 42, gap = 6) { items.forEach((it, i) => { const on = i === Math.min(sel, items.length - 1), by = y + i * (h + gap); box(x, by, w, h, 9, on ? C.gold : it.go ? 'rgba(255,255,255,.13)' : 'rgba(255,255,255,.06)'); const ink = on ? '#141c3a' : C.ink, ty = by + h / 2 + 6; if (it.v !== undefined) { text(it.t, x + 18, ty, 17, on ? ink : C.dim); text(`‹  ${it.v}  ›`, x + w - 18, ty, 18, ink, 'right', 700); } else text(it.t, x + w / 2, ty, 19, ink, 'center', 800); hot.push({ x, y: by, w, h, i, fn: d => activate(it, d) }); }); }
  const veil = a => { g.fillStyle = `rgba(7,12,34,${a})`; g.fillRect(0, 0, VW, VH); };
  function title() {
    const gr = g.createLinearGradient(0, 0, VW, 0); gr.addColorStop(0, 'rgba(7,12,34,.93)'); gr.addColorStop(.5, 'rgba(7,12,34,.75)'); gr.addColorStop(1, 'rgba(7,12,34,.1)'); g.fillStyle = gr; g.fillRect(0, 0, VW, VH); text('SIXER', 70, 128, 92, C.gold, 'left', 900); font(92, 900); const w = g.measureText('SIXER ').width; text('CRICKET', 70 + w, 128, 92, C.ink, 'left', 900);
    list(menu(), 72, 172, 470); const r = save.rec, x = VW - 330; box(x, 420, 262, 190, 14); text('Your record', x + 22, 454, 20, C.gold, 'left', 800); [['Played', r.played], ['Won', r.won], ['World Cups', r.cups], ['Top score', r.best ? `${r.best} ${r.bestBy}` : '-'], ['Sixes hit', r.sixes]].forEach(([a, b], i) => { text(a, x + 22, 484 + i * 25, 16, C.dim); text(b, x + 240, 484 + i * 25, 16, C.ink, 'right', 700); });
    text('Up/Down choose    Left/Right change    Enter select    M sound    N music    V commentary', 72, 690, 14, C.dim);
  }
  function card(n, x, y, w) { const t = m.teams[n.bat], o = m.teams[n.bowl]; box(x, y, w, 420, 12); flag(t, x + 18, y + 16); text(TEAMS[t].name, x + 74, y + 37, 20, C.ink, 'left', 800); text(`${n.runs}/${n.wkts}  (${overs(n.balls)})`, x + w - 18, y + 37, 20, C.gold, 'right', 800);
    n.order.forEach((q, i) => { const ty = y + 66 + i * 21, seen = q.out || q.b || i === n.striker || i === n.non; text(m.name(n.bat, i), x + 18, ty, 14.5, seen ? C.ink : '#66708f'); if (seen) { font(13); text(q.out || 'not out', x + 150, ty, 13, q.out ? C.dim : C.green); text(`${q.r}`, x + w - 66, ty, 14.5, C.ink, 'right', 800); text(`(${q.b})`, x + w - 18, ty, 13, C.dim, 'right'); } });
    g.fillStyle = C.line; g.fillRect(x + 18, y + 294, w - 36, 1); [6, 7, 8, 9, 10].forEach((i, k) => { const b = n.bowling[i]; text(m.name(n.bowl, i), x + 18, y + 318 + k * 20, 14.5, b.b ? C.ink : '#66708f'); if (b.b) text(`${b.w}-${b.r}  (${overs(b.b)})`, x + w - 18, y + 318 + k * 20, 14.5, C.ink, 'right', 700); }); }
  function screens() {
    const mid = VW / 2;
    if (mode === 'title') title();
    else if (mode === 'help') { veil(.86); text('How to play', mid, 82, 42, C.gold, 'center', 900); const cols = [['Batting', ['Hold an arrow key to aim the shot.', 'Up is straight, Right is the off side,', 'Left is the leg side, Down is behind.', '', 'Space   hit along the ground', 'D   hit in the air', 'A   defend', '', 'Press just before the ball arrives.', 'Short balls suit the cut and pull;', 'full balls suit drives. Find the gaps', 'on the field map, top right.', '', 'If you call the runs: Space to run.']], ['Bowling', ['Arrows move the target on the pitch.', '1 to 4 choose the ball.', 'F changes the field.', '', 'Space   start the run-up', 'Space again   release in the green', '', 'Release in the red and it is a no ball:', 'an extra run and a free hit.', '', 'Mix your deliveries. The computer reads', 'a bowler who repeats the same ball.']]]; cols.forEach(([h, ls], c) => { const x = mid - 500 + c * 510; box(x, 118, 490, 468, 14); text(h, x + 28, 162, 26, C.ink, 'left', 800); ls.forEach((l, i) => text(l, x + 28, 200 + i * 27, 18, /   /.test(l) ? C.gold : C.ink)); }); text('P or Esc pauses. M, N and V switch sound, music and commentary.', mid, 618, 16, C.dim, 'center'); list(menu(), mid - 120, 636, 240); }
    else if (mode === 'toss') { veil(.72); text(toss.cup ? `World Cup ${ROUNDS[save.cup.round]}` : 'The toss', mid, 150, 40, C.gold, 'center', 900); toss.teams.forEach((t, i) => { const x = mid + (i ? 60 : -260); flag(t, x, 190, 200, 104); text(TEAMS[t].name, x + 100, 326, 22, C.ink, 'center', 700); }); text('v', mid, 252, 30, C.dim, 'center', 700); const s = Math.abs(Math.cos(Math.max(0, 1 - toss.t) * 22)); g.fillStyle = C.gold; g.beginPath(); g.ellipse(mid, 385, 26, Math.max(3, 26 * s), 0, 0, 7); g.fill(); text(toss.won ? 'You won the toss. What will you do?' : `${TEAMS[toss.teams[1]].name} won the toss and will ${toss.aiBats ? 'bat' : 'bowl'} first.`, mid, 452, 22, C.ink, 'center'); text(`${toss.overs} overs, ${Sim.LEVELS[toss.level].name}`, mid, 482, 16, C.dim, 'center'); list(menu(), mid - 150, 510, 300); }
    else if (mode === 'champion') { veil(.7); if (confetti.length < 120) burst(8); const x = mid, y = 210; g.fillStyle = C.gold; g.beginPath(); g.moveTo(x - 70, y - 70); g.lineTo(x + 70, y - 70); g.quadraticCurveTo(x + 62, y + 50, x + 12, y + 62); g.lineTo(x + 12, y + 100); g.lineTo(x + 46, y + 120); g.lineTo(x - 46, y + 120); g.lineTo(x - 12, y + 100); g.lineTo(x - 12, y + 62); g.quadraticCurveTo(x - 62, y + 50, x - 70, y - 70); g.fill(); g.strokeStyle = C.gold; g.lineWidth = 11; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * 74, y - 22, 28, 0, 7); g.stroke(); } text('World Champions!', mid, 420, 62, C.ink, 'center', 900); text(`${TEAMS[toss.teams[0]].name} lift the cup`, mid, 462, 24, C.gold, 'center'); list(menu(), mid - 130, 520, 260); }
    else if (mode === 'paused') { veil(.7); text('Paused', mid, 140, 46, C.gold, 'center', 900); list(menu(), mid - 210, 180, 420); }
    else if (m?.phase === 'over') { veil(.45); const n = m.inn, items = menu(), pickB = items[0].bowler !== undefined, h = pickB ? 210 + items.length * 48 : 260, y = 90; box(mid - 280, y, 560, h, 16); text(`End of over ${n.balls / 6}`, mid, y + 44, 30, C.gold, 'center', 900); text(`${TEAMS[m.teams[n.bat]].name} ${n.runs}/${n.wkts}`, mid, y + 80, 24, C.ink, 'center', 800); text(`This over:  ${m.lastOver.join('   ')}`, mid, y + 112, 17, C.dim, 'center'); text(m.target ? `${m.target - n.runs} needed from ${m.overs * 6 - n.balls} balls` : `Partnership ${n.part.r} from ${n.part.b}`, mid, y + 140, 17, C.ink, 'center');
      if (pickB) { text('Choose your bowler', mid, y + 176, 17, C.gold, 'center', 700); list(items.map(i => { const b = n.bowling[i.bowler]; return { t: `${m.name(n.bowl, i.bowler)}  ${i.bowler < 9 ? 'fast' : 'spin'}  ${b.w}-${b.r} (${overs(b.b)})`, go: i.go }; }), mid - 220, y + 190, 440); } else list(items, mid - 130, y + 186, 260); }
    else if (m?.phase === 'innings') { veil(.72); const n = m.inn; text(`${TEAMS[m.teams[n.bowl]].name} need ${n.runs + 1} to win`, mid, 92, 40, C.gold, 'center', 900); card(n, mid - 240, 124, 480); list(menu(), mid - 150, 566, 300); }
    else if (m?.phase === 'result') { veil(.74); text(m.winner < 0 ? 'Scores level! Super over!' : `${TEAMS[m.teams[m.winner]].name} won ${m.margin}`, mid, 82, 42, m.winner === 0 ? C.gold : C.ink, 'center', 900); m.innings.forEach((n, i) => card(n, mid - 500 + i * 510, 112, 490)); const s = m.star, bits = [s.o.b && `${s.o.r} (${s.o.b})`, s.w.b && `${s.w.w}-${s.w.r}`].filter(Boolean).join(' and '); text(`Player of the match: ${m.name(s.team, s.i)}, ${bits}`, mid, 566, 20, C.ink, 'center', 700); list(menu(), mid - 150, 588, 300); }
  }
  function draw() {
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } VW = VH * w / h; hot = [];
    g.setTransform(h / VH, 0, 0, h / VH, shake * Math.sin(clock * 70) * 7, 0); Art.begin(g, VW, VH); world(); g.setTransform(h / VH, 0, 0, h / VH, 0, 0);
    if (m && mode === 'match' && !['over', 'innings', 'result'].includes(m.phase)) hud(); for (const c of confetti) { g.save(); g.translate(c.x, c.y); g.rotate(c.a); g.fillStyle = c.c; g.fillRect(-5, -3, 10, 6); g.restore(); } screens();
  }
  let last = 0; function frame(t) { const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; let left = dt; while (left > 0) { const s = Math.min(left, 1 / 60); update(s); left -= s; } draw(); requestAnimationFrame(frame); } requestAnimationFrame(frame);
  return { save, update, draw, keys, openToss, startMatch, startCup, go, get m() { return m; }, get mode() { return mode; }, get toss() { return toss; }, set toss(v) { toss = v; } };
})();
