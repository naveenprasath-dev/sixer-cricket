// Match engine: rules, ball physics, fielding and computer players. No drawing, no sound.
// World units are metres. Striker's stumps are at z=0, bowler's at z=20.12.
// +x is the off side for a right-handed batter. All batters are right-handed.
(() => {
const G = 9.81, PITCH = 20.12, BALL_R = 0.036, CENTRE_Z = 10, BOUNDARY = 65, HIT_Z = 1, RUN_TIME = 2.35, RUNUP = 1.7, RELEASE_Z = 18.6;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const gauss = (s = 1) => s * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const pick = a => a[Math.floor(Math.random() * a.length)];

// How forgiving the timing is, how slowly the ball arrives, and how good the computer is.
const LEVELS = [
  { name: 'Easy', window: .17, pace: .56, aiErr: .60, aiBowl: .42, marker: true },
  { name: 'Medium', window: .13, pace: .66, aiErr: .47, aiBowl: .30, marker: true },
  { name: 'Hard', window: .10, pace: .78, aiErr: .35, aiBowl: .17, marker: false },
];
const FIELDS = [
  { name: 'Balanced', pos: [['third man', 28, -36], ['point', 27, 3], ['cover', 24, 20], ['mid off', 9, 37], ['mid on', -9, 37], ['midwicket', -26, 20], ['square leg', -27, -1], ['fine leg', -26, -36], ['deep midwicket', -46, 40]] },
  { name: 'Attacking', pos: [['first slip', 1.9, -9.6], ['second slip', 3.5, -9.2], ['gully', 9, -7], ['point', 25, 3], ['cover', 23, 19], ['mid off', 8, 34], ['mid on', -8, 34], ['midwicket', -24, 18], ['fine leg', -26, -36]] },
  { name: 'Defensive', pos: [['third man', 28, -36], ['deep point', 57, 4], ['sweeper cover', 46, 44], ['long off', 18, 67], ['long on', -18, 67], ['deep midwicket', -47, 43], ['deep square leg', -57, 3], ['fine leg', -26, -36], ['cover', 23, 19]] },
];
const BALLS = {
  fast: [{ name: 'Straight', speed: 1, swing: 0, turn: 0 }, { name: 'Inswinger', speed: .97, swing: -.55, turn: -.5 }, { name: 'Outswinger', speed: .97, swing: .55, turn: .5 }, { name: 'Slower ball', speed: .76, swing: 0, turn: 0 }],
  spin: [{ name: 'Arm ball', speed: 1.02, swing: 0, turn: 0 }, { name: 'Off break', speed: .96, swing: .15, turn: -2.1 }, { name: 'Leg break', speed: .94, swing: -.15, turn: 2.1 }, { name: 'Quicker one', speed: 1.22, swing: 0, turn: -.4 }],
};
// Direction of each aimed stroke, in degrees from straight, + towards off.
const AIMS = { '0,0': 6, '0,1': 0, '1,1': 42, '1,0': 85, '1,-1': 140, '-1,1': -42, '-1,0': -85, '-1,-1': -138, '0,-1': -168 };
const strokeName = (az, loft) => { const a = Math.abs(az), off = az > 0;
  return (loft ? 'lofted ' : '') + (a < 22 ? 'straight drive' : a < 65 ? (off ? 'cover drive' : 'on drive') : a < 112 ? (off ? 'square cut' : 'pull shot') : a < 155 ? (off ? 'late cut' : 'leg glance') : 'scoop'); };

// How well a stroke direction suits where the ball is. 1 is ideal, 0 is hopeless.
function suitability(az, x, len) {
  const a = Math.abs(az), side = Math.sign(az);
  const line = a < 22 ? 1 - Math.abs(x - .12) * 1.1 : side > 0 ? clamp(.45 + x * 1.7, 0, 1) : clamp(1 - x * 1.3, 0, 1);
  const want = a < 22 ? 3.2 : a < 65 ? 3.8 : a < 112 ? 9 : 6.5;
  return clamp(line * .6 + clamp(1.15 - Math.abs(len - want) / 8, 0, 1) * .4, 0, 1);
}

// Ball in the air from the bowler's hand. Closed form, so any moment can be asked for.
class Delivery {
  constructor(o) {
    Object.assign(this, o); // kmh, px, pz, swing, turn, spin, type, rx, noBall
    this.v = this.kmh / 3.6; this.ry = 2.15;
    this.t1 = (RELEASE_Z - this.pz) / this.v;
    this.vy0 = (BALL_R - this.ry + .5 * G * this.t1 ** 2) / this.t1;
    this.vz2 = this.v * (this.spin ? .84 : .87);
    this.vy2 = (this.spin ? .52 : .54) * (G * this.t1 - this.vy0);
    this.vx2 = ((this.px - this.rx + this.swing) / this.t1) * .8 + this.turn;
  }
  at(t) {
    if (t <= this.t1) { const u = t / this.t1;
      return { x: lerp(this.rx, this.px, u) - this.swing * u * (1 - u), y: this.ry + this.vy0 * t - .5 * G * t * t, z: RELEASE_Z - this.v * t }; }
    const s = t - this.t1; let y = BALL_R + this.vy2 * s - .5 * G * s * s;
    return { x: this.px + this.vx2 * s, y: Math.max(BALL_R, y), z: this.pz - this.vz2 * s };
  }
  timeAt(z) { return z > this.pz ? (RELEASE_Z - z) / this.v : this.t1 + (this.pz - z) / this.vz2; }
}

// Flight after the bat: drag, bounces, rolling. Returns 60 positions a second.
function flight(p, v) {
  const path = [], dt = 1 / 60; let { x, y, z } = p, { x: vx, y: vy, z: vz } = v, bounced = -1, rolling = false, rope = -1;
  for (let i = 0; i < 900; i++) {
    path.push({ x, y, z });
    if (rope < 0 && Math.hypot(x, z - CENTRE_Z) > BOUNDARY) rope = i;
    const sp = Math.hypot(vx, vy, vz), k = .0052 * sp * dt;
    vx -= vx * k; vy -= vy * k; vz -= vz * k;
    if (rolling) { const h = Math.hypot(vx, vz), n = Math.max(0, h - 2.7 * dt) / (h || 1); vx *= n; vz *= n; }
    else { vy -= G * dt; y += vy * dt;
      if (y <= BALL_R) { y = BALL_R; if (bounced < 0) bounced = i + 1; vy = -vy * .46; vx *= .93; vz *= .93; if (vy < .7) { vy = 0; rolling = true; } } }
    x += vx * dt; z += vz * dt;
  }
  return { path, bounced: bounced < 0 ? 899 : bounced, rope };
}

const newInnings = (bat, bowl) => ({ bat, bowl, runs: 0, wkts: 0, balls: 0, extras: 0, order: Array.from({ length: 11 }, () => ({ r: 0, b: 0, f: 0, s: 0, out: '' })), bowling: Array.from({ length: 11 }, () => ({ b: 0, r: 0, w: 0 })), striker: 0, non: 1, next: 2, bowler: 6, lastBowler: -1, overLog: [], worm: [0], part: { r: 0, b: 0 } });

class Match {
  // user: 0 if the player controls teams[0], -1 for computer against computer.
  constructor(o) {
    Object.assign(this, { teams: o.teams, overs: o.overs, level: LEVELS[o.level], user: o.user ?? 0, autoRun: o.autoRun ?? true, superOver: !!o.superOver });
    this.maxWkts = this.superOver ? 2 : 10; this.events = []; this.innings = []; this.field = 0; this.time = 0;
    this.begin(o.batFirst ?? 0);
  }
  get inn() { return this.innings[this.innings.length - 1]; }
  get target() { return this.innings.length > 1 ? this.innings[0].runs + 1 : 0; }
  get userBats() { return this.inn.bat === this.user; }
  get userBowls() { return this.inn.bowl === this.user; }
  get isSpin() { return this.inn.bowler >= 9; }
  get types() { return BALLS[this.isSpin ? 'spin' : 'fast']; }
  name(team, i) { return TEAM_LIST[this.teams[team]].players[i]; }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  begin(bat) {
    this.innings.push(newInnings(bat, 1 - bat)); this.freeHit = false; this.aim = { x: .15, z: 5.5, type: 0 };
    this.chooseBowler(this.autoBowler()); this.setField(0); this.toReady();
  }
  quota() { return Math.max(1, Math.ceil(this.overs / 5)); }
  canBowl(i) { const n = this.inn, left = k => n.bowling[k].b < this.quota() * 6, ok = k => k !== n.lastBowler && left(k);
    return i >= 6 && (ok(i) || (![6, 7, 8, 9, 10].some(ok) && left(i))); }
  autoBowler() { const c = [6, 7, 8, 9, 10].filter(i => this.canBowl(i)), done = Math.floor(this.inn.balls / 6);
    if (done === 0) return c.includes(6) ? 6 : c[0];
    return c.sort((a, b) => this.inn.bowling[a].b - this.inn.bowling[b].b || rnd(-1, 1))[0]; }
  chooseBowler(i) { this.inn.bowler = i; this.aim.type = 0; }
  setField(i) {
    this.field = i;
    this.fielders = FIELDS[i].pos.map(([name, x, z], k) => ({ name, hx: x, hz: z, who: [0, 1, 2, 3, 4, 6, 7, 8, 9, 10].filter(p => p !== this.inn.bowler)[k] }));
    this.fielders.push({ name: 'wicketkeeper', keeper: true, hx: .25, hz: this.isSpin ? -1.9 : -10, who: 5 }, { name: 'bowler', bowler: true, hx: .7, hz: 16.5, who: this.inn.bowler });
    for (const f of this.fielders) { f.x = f.hx; f.z = f.hz; f.face = Math.atan2(-f.x, -f.z); f.act = 'ready'; f.moving = 0; }
  }
  toReady() {
    this.phase = 'ready'; this.t = 0; this.ball = null; this.shot = null; this.del = null; this.play = null; this.press = null; this.timing = null; this.result = null; this.stumpsHit = -1; this.runState = { n: 0, p: 0, active: false, queue: 0 };
    if (!this.userBowls) { this.aiPlanBall(); if (Math.random() < .25 || this.inn.balls % 6 === 0) this.aiField(); }
    this.setField(this.field);
  }
  aiField() { const n = this.inn, left = this.overs * 6 - n.balls; this.field = left < 12 ? 2 : n.wkts > 6 || n.balls < 6 ? 1 : pick([0, 0, 2, 1]); }
  aiPlanBall() {
    const e = this.level.aiBowl, r = Math.random(), spin = this.isSpin;
    const z = spin ? pick([3.8, 4.6, 5.2]) : r < .2 ? 2 : r < .75 ? 6 : r < .9 ? 4 : 9.6;
    this.plan = { x: clamp(pick([.05, .15, .25, .35]) + gauss(e * .45), -.75, 1.25), z: clamp(z + gauss(e * 2.4), 1.3, 11), type: Math.floor(rnd(0, 4)), acc: Math.abs(gauss(e * .4)), noBall: Math.random() < .012 };
  }
  // ---- player input ----
  start() { if (this.phase === 'ready' && this.userBowls) this.runUp(); }
  runUp() { this.phase = 'runup'; this.t = 0; this.press = null; this.emit('runup'); }
  get meter() { return this.t / RUNUP; }
  bowlPress() { if (this.phase === 'runup' && this.userBowls && this.press === null && this.meter > .3) { this.press = this.meter; this.emit('click'); } }
  swing(kind, ax, ay) {
    if (this.phase !== 'flight' || this.shot) return;
    const lead = .13, ideal = this.del.timeAt(HIT_Z) / this.level.pace - lead;
    this.shot = { kind, az: AIMS[`${ax},${ay}`], aimed: !!(ax || ay), at: this.t, err: this.t - ideal };
    this.emit('swing');
  }
  callRun() { const r = this.runState; if (this.phase !== 'play' || this.play.over || !this.userBats) return; if (!r.active) { r.active = true; this.emit('call'); } else r.queue = Math.min(1, r.queue + 1); }
  // ---- delivery ----
  release() {
    let x, z, type, acc, noBall;
    if (this.userBowls) { const m = this.press; ({ x, z, type } = this.aim); noBall = m !== null && m > 1; acc = m === null ? .75 : noBall ? .3 : clamp((Math.abs(m - .92) - .035) * 2.2, 0, 1); }
    else ({ x, z, type, acc, noBall } = this.plan);
    const b = this.types[type], base = this.isSpin ? rnd(80, 90) : rnd(130, 146);
    this.del = new Delivery({ kmh: base * b.speed * (1 - .1 * acc), px: x + gauss(.03 + acc * .4), pz: clamp(z + gauss(.15 + acc * 2.6), .9, 12), swing: b.swing * (1 - acc * .5), turn: b.turn * rnd(.75, 1.1) * (1 - acc * .5), spin: this.isSpin, type: b.name, rx: .42, noBall, acc });
    this.phase = 'flight'; this.t = 0; this.emit('release', { spin: this.isSpin });
    if (noBall) this.emit('noball');
    if (!this.userBats) this.aiBat();
  }
  aiBat() {
    const n = this.inn, d = this.del, x = d.at(d.timeAt(HIT_Z)).x, left = this.overs * 6 - n.balls, wl = this.maxWkts - n.wkts;
    this.aiSwing = null;
    if (x > .92 || x < -.6) return;
    const rr = this.target ? (this.target - n.runs) / left * 6 : 7 + 5 / this.overs + (left < 18 ? 2 : 0);
    const want = clamp((rr - 5) / 14 + (wl - 6) * .03, .02, .7), good = clamp(1 - Math.abs(d.pz - 5.2) / 4, 0, 1);
    const azs = Object.keys(AIMS).filter(k => k !== '0,0' && k !== '0,-1').map(k => [k, suitability(AIMS[k], x, d.pz) + rnd(0, .28)]).sort((a, b) => b[1] - a[1]);
    let kind = Math.random() < want * (1.15 - good * .6) ? 'loft' : Math.random() < good * .35 * (1 - want) ? 'defend' : 'ground';
    const skill = n.striker < 5 ? 1 : n.striker === 5 ? 1.1 : 1.45, move = Math.min(1, Math.abs(d.turn) / 2.2 + Math.abs(d.swing));
    const spread = this.level.aiErr * skill * (.8 + move * .35 + (d.pz < 2.4 ? .35 : 0) + good * .2 - d.acc * .5 + (this.lastKind !== d.type ? .08 : 0));
    this.lastKind = d.type;
    const [ax, ay] = azs[0][0].split(',').map(Number);
    this.aiSwing = { kind, ax, ay, at: d.timeAt(HIT_Z) / this.level.pace - .13 + clamp(gauss(spread), -1.3, 1) * this.level.window };
  }
  // The moment the ball reaches the bat.
  contact() {
    const d = this.del, tc = d.timeAt(HIT_Z), b = d.at(tc), s = this.shot, n = this.inn; this.contacted = true;
    if (!s) return;
    const tail = this.userBats && n.striker > 5 ? .88 : 1, W = this.level.window * tail * (s.kind === 'defend' ? 1.45 : 1);
    const e = s.err / W, a = Math.abs(e);
    this.timing = { e, label: a > 1 ? (e < 0 ? 'Too early' : 'Too late') : a < .27 ? 'Perfect!' : a < .55 ? (e < 0 ? 'Good, a bit early' : 'Good, a bit late') : e < 0 ? 'Early' : 'Late' };
    if (a > 1 || b.x > 1.15 || b.x < -.85 || b.y > 2.1) { this.emit('miss'); return; }
    const tq = a < .27 ? 1 : 1 - (a - .27) / .73;
    let az = s.aimed ? s.az : b.x > .3 ? 42 : b.x < -.05 ? -42 : s.az;
    const suit = suitability(az, b.x, d.pz), q = tq * (.52 + .48 * suit);
    let speed, elev, how;
    if (s.kind === 'defend') { if (tq < .12) { how = 'edge'; az = 165; speed = rnd(14, 20); elev = rnd(5, 18); } else { how = 'block'; az = az * .4 + gauss(12); speed = rnd(3, 7); elev = -12; } }
    else if (tq < .24) {
      if (e > 0 || Math.random() < .3) { how = 'edge'; az = rnd(150, 186); speed = rnd(16, 25); elev = rnd(-4, 24); }
      else { how = 'mishit'; az += gauss(30); speed = rnd(11, 19); elev = rnd(25, 65); }
    } else {
      how = q > .8 ? 'middle' : q > .5 ? 'hit' : 'weak';
      az += e * (az > 0 ? 24 : 28) + gauss(3 + (1 - q) * 7);
      if (s.kind === 'loft') { speed = 15.5 + 16.5 * q + gauss(1.5); elev = 33 + (1 - q) * rnd(-6, 24); }
      else { speed = 10 + 24 * q + gauss(1.5); elev = -5 + Math.max(0, gauss((1 - q) * 13)); }
      if (Math.abs(az) > 120 && s.kind !== 'loft') speed *= .85;
    }
    const A = az * Math.PI / 180, E = elev * Math.PI / 180;
    this.hit = { how, az, speed, elev, q, stroke: how === 'edge' ? 'edge' : s.kind === 'defend' ? 'defensive push' : strokeName(az, s.kind === 'loft') };
    n.order[n.striker].b++; this.faced = true;
    this.emit('bat', { how, power: speed / 36 });
    this.startPlay({ x: b.x, y: Math.max(.12, b.y), z: HIT_Z }, { x: Math.sin(A) * Math.cos(E) * speed, y: Math.sin(E) * speed, z: Math.cos(A) * Math.cos(E) * speed });
  }
  startPlay(p, v, skip) {
    const f = flight(p, v); this.phase = 'play';
    const old = this.play; this.play = { ...f, t: 0, held: null, throwing: null, over: false, dropped: old?.dropped };
    this.chase(skip); const c = this.play.chaser, rs = this.runState;
    if (!this.userBats || this.autoRun) {
      let plan = 0;
      if (this.play.rope >= 0 && (!c || c.i > this.play.rope)) plan = 1;
      else if (!c.air) { const at = this.play.path[c.i], T = c.i / 60 + .42 + Math.min(Math.hypot(at.x, at.z), Math.hypot(at.x, at.z - PITCH)) / 27;
        plan = clamp(Math.floor((T - (this.userBats ? .3 : .26 + gauss(.19))) / RUN_TIME + (rs.active ? rs.p : 0)), 0, 3); }
      if (plan > 0) { rs.active = true; rs.queue = plan - 1; } else rs.queue = 0;
    }
  }
  // Works out who gets to the ball first, and when.
  chase(skip) {
    const pl = this.play, best = []; const last = pl.rope >= 0 ? pl.rope : 899;
    for (const f of this.fielders) {
      const react = f === skip ? 1.1 : f.keeper || /slip|gully/.test(f.name) ? .16 : .28, sp = 6.7;
      for (let i = 6; i <= last; i++) { const b = pl.path[i], t = i / 60;
        if (b.y > (i < pl.bounced ? 2.5 : 1.9)) continue;
        const need = react + Math.max(0, Math.hypot(b.x - f.x, b.z - f.z) - .9) / sp;
        if (need <= t) { best.push({ f, i, slack: t - need, air: i < pl.bounced }); break; } }
      // A fielder who is just late still runs towards the ball.
    }
    best.sort((a, b) => a.i - b.i); pl.chaser = best[0] || null;
    const end = pl.path[Math.min(last, 240)];
    pl.backup = pl.chaser ? null : [...this.fielders].sort((a, b) => Math.hypot(a.x - end.x, a.z - end.z) - Math.hypot(b.x - end.x, b.z - end.z))[0];
  }
  fielderCatch(c) { const hard = c.i < 40 ? .72 : 1, p = clamp(.62 + c.slack * .7, .5, .97) * hard; return Math.random() < p; }
  update(dt) {
    this.time += dt; this.t += dt; const n = this.inn;
    if (this.phase === 'ready' && !this.userBowls && this.t > 1.3) this.runUp();
    else if (this.phase === 'runup' && this.t >= RUNUP * 1.08) { this.contacted = false; this.faced = false; this.hit = null; this.release(); }
    else if (this.phase === 'flight') {
      const a = this.aiSwing; if (!this.userBats && a && !this.shot && this.t >= a.at) this.swing(a.kind, a.ax, a.ay);
      const d = this.del, t = this.t * this.level.pace; this.ball = d.at(t);
      if (!this.bounceDone && t >= d.t1) { this.bounceDone = true; this.emit('bounce'); }
      if (!this.contacted && t >= d.timeAt(HIT_Z)) this.contact();
      if (this.phase === 'flight' && this.contacted && this.ball.z <= 0 && this.stumpsHit < 0 && !this.passed) this.pass();
      if (this.phase === 'flight' && this.passed && this.ball.z <= this.fielders[9].hz + .4) { this.emit('gloves'); this.finish(this.passed); }
    } else if (this.phase === 'play') this.updatePlay(dt);
    else if (this.phase === 'dead') { this.moveRunners(dt); if (this.t > (this.result.big ? 2.7 : 1.5)) this.nextBall(); }
    this.moveFielders(dt);
    if (this.phase !== 'flight') { this.bounceDone = false; this.passed = null; }
  }
  pass() { // Ball has beaten or been left by the batter.
    const b = this.ball, d = this.del, safe = this.freeHit || d.noBall;
    const hits = Math.abs(b.x) < .15 && b.y < .74, wide = b.x > .95 || b.x < -.62 || b.y > 2.15;
    if (hits) {
      const at = d.at(d.timeAt(.9)), pads = at.x < .06 && d.px > -.13 && at.y < .62;
      if (!pads || safe) { this.stumpsHit = 0; this.emit('stumps'); return this.finish(safe ? { text: 'Bowled, but not out!' } : { wicket: 'bowled' }); }
      this.emit('pad'); this.emit('appeal'); return this.finish({ wicket: 'lbw' });
    }
    this.passed = wide && !d.noBall ? { wide: true } : { text: this.shot ? 'Beaten!' : 'Left alone' };
  }
  updatePlay(dt) {
    const pl = this.play; pl.t += dt; const i = Math.floor(pl.t * 60);
    this.moveRunners(dt);
    if (!pl.held && !pl.throwing) {
      this.ball = pl.path[Math.min(i, 899)];
      if (i >= pl.bounced && !pl.landed) { pl.landed = true; if (this.hit.elev > 10) this.emit('thud'); }
      const c = pl.chaser;
      if (c && i >= c.i && (pl.rope < 0 || c.i < pl.rope)) {
        if (c.air) {
          if (this.fielderCatch(c)) { c.f.act = 'catch'; pl.held = c.f; this.emit('catch'); return this.finish(this.freeHit || this.del.noBall ? { text: 'Caught, but not out!' } : { wicket: 'caught', by: c.f }); }
          this.emit('drop'); pl.dropped = true; const b = this.ball, A = rnd(0, 6.28);
          return this.startPlay({ ...b, y: Math.max(.1, b.y) }, { x: Math.sin(A) * 3, y: 1, z: Math.cos(A) * 3 }, c.f);
        }
        pl.held = c.f; pl.heldAt = pl.t; c.f.act = 'pickup'; this.emit('field'); return;
      }
      if (pl.rope >= 0 && i >= pl.rope) return this.finish({ boundary: pl.rope <= pl.bounced ? 6 : 4 });
      if (!c && i > 880) return this.finish({});
      return;
    }
    const r = this.runState;
    if (pl.held && !pl.throwing) {
      this.ball = { x: pl.held.x, y: 1, z: pl.held.z };
      const near = Math.hypot(pl.held.x, pl.held.z) < Math.hypot(pl.held.x, pl.held.z - PITCH) ? 0 : 1;
      if (!r.active && !(this.userBats && !this.autoRun) && pl.t - pl.heldAt > .3) return this.finish({});
      if (pl.t - pl.heldAt > .42) { const T = Math.max(.12, Math.hypot(pl.held.x, pl.held.z - near * PITCH) / 27); pl.throwing = { from: { ...this.ball, y: 1.7 }, end: near, t: 0, T }; pl.held.act = 'throw'; this.emit('throw'); }
      return;
    }
    const w = pl.throwing; w.t += dt; const u = Math.min(1, w.t / w.T);
    this.ball = { x: lerp(w.from.x, 0, u), y: lerp(w.from.y, .8, u) + G * .5 * w.T * w.T * u * (1 - u), z: lerp(w.from.z, w.end * PITCH, u) };
    if (u >= 1) {
      if (r.active && r.p < .96) { this.stumpsHit = w.end; this.emit('stumps'); return this.finish({ wicket: 'run out', end: w.end, by: pl.held }); }
      this.emit('gloves'); this.finish({ late: r.active });
    }
  }
  moveRunners(dt) { const r = this.runState; if (!r.active) return; r.p += dt / RUN_TIME;
    if (r.p >= 1) { r.n++; if (r.queue > 0 && this.phase === 'play') { r.queue--; r.p -= 1; } else { r.active = false; r.p = 0; } } }
  // Runner positions as distance along the pitch: striker first, then partner.
  runners() { const r = this.runState, k = (r.n + r.p) % 2, u = k > 1 ? 2 - k : k; return [lerp(1, 19.1, u), lerp(19.1, 1, u)]; }
  moveFielders(dt) {
    const pl = this.phase === 'play' ? this.play : null, b = this.ball;
    this.fielders.forEach(f => {
      let tx = f.x, tz = f.z, sp = 6.7;
      if (pl && !pl.held && !pl.throwing) {
        const c = pl.chaser, i = pl.t * 60;
        if (c && c.f === f) { const p = pl.path[c.i], left = Math.max(dt, c.i / 60 - pl.t), dist = Math.hypot(p.x - f.x, p.z - f.z); if (pl.t > .16) { tx = p.x; tz = p.z; sp = Math.max(dist / left, 1); } }
        else if (pl.backup === f && pl.t > .28) { const p = pl.path[Math.min(pl.rope >= 0 ? pl.rope : 899, 899)]; tx = p.x * .97; tz = p.z * .97; }
        else if (f.keeper) { tx = .1; tz = -.7; sp = 5; } else if (f.bowler && pl.t > .3) { tx = .3; tz = PITCH + .8; sp = 4; }
      }
      const d = Math.hypot(tx - f.x, tz - f.z), step = Math.min(d, sp * dt); f.moving = d > .05 ? sp : 0;
      if (d > .05) { f.x += (tx - f.x) / d * step; f.z += (tz - f.z) / d * step; f.face = Math.atan2(tx - f.x, tz - f.z); f.run = (f.run || 0) + step; }
      else if (b) f.face = Math.atan2(b.x - f.x, b.z - f.z);
    });
  }
  // ---- scoring ----
  finish(o) {
    const n = this.inn, d = this.del, r = this.runState, bat = n.order[n.striker], bw = n.bowling[n.bowler], sName = this.name(n.bat, n.striker), nb = d.noBall, legal = !nb && !o.wide;
    const faced = [n.striker, n.non]; let runs = 0, extra = nb ? 1 : 0, text = o.text || '', sub = '', big = false, sym;
    if (o.late && r.active) { r.n++; r.p = 0; r.active = false; }
    if (this.phase === 'play' && !o.boundary && o.wicket !== 'caught') runs = r.n;
    const swap = o.boundary || o.wicket === 'caught' ? 0 : r.n % 2;
    if (o.boundary) { runs = o.boundary; big = true; text = runs === 6 ? 'SIX!' : 'FOUR!'; bat[runs === 6 ? 's' : 'f']++; sub = `${sName}, ${this.hit.stroke}`; this.emit(runs === 6 ? 'six' : 'four', { user: this.userBats }); }
    if (o.wide) { extra = 1; text = 'Wide'; this.emit('wide'); }
    if (this.del && legal && !this.faced) bat.b++;
    bat.r += runs; n.runs += runs + extra; n.extras += extra; bw.r += runs + extra; n.part.r += runs + extra;
    if (legal) { n.balls++; bw.b++; n.part.b++; }
    sym = o.wide ? 'Wd' : nb ? (runs ? runs + 'nb' : 'Nb') : runs ? String(runs) : '•';
    if (!text && this.phase === 'play') text = runs ? `${runs} run${runs > 1 ? 's' : ''}` : this.play.dropped ? 'Dropped!' : 'No run';
    if (o.wicket) {
      big = true; sym = 'W'; let who = n.striker; const bName = this.name(n.bowl, n.bowler), fName = o.by && this.name(n.bowl, o.by.who);
      if (o.wicket === 'run out') { const strikerHeadsTo = r.n % 2 ? 0 : 1; if (strikerHeadsTo !== o.end) who = n.non; }
      else bw.w++;
      const how = { bowled: `b ${bName}`, lbw: `lbw b ${bName}`, caught: o.by?.bowler ? `c & b ${bName}` : `c ${fName} b ${bName}`, 'run out': `run out (${fName})` }[o.wicket];
      n.order[who].out = how; n.wkts++; n.part = { r: 0, b: 0 };
      text = 'OUT!'; const w = n.order[who]; sub = `${this.name(n.bat, who)} ${how}  ${w.r} (${w.b})`; if (o.by && !o.by.bowler && o.wicket === 'caught') sub += `, at ${o.by.name}`;
      this.emit('wicket', { user: this.userBats, how: o.wicket });
      if (n.wkts < this.maxWkts) { const fresh = n.next++;
        if (o.wicket === 'run out') { const other = who === n.striker ? n.non : n.striker; if (o.end === 0) { n.striker = fresh; n.non = other; } else { n.striker = other; n.non = fresh; } }
        else n.striker = fresh; }
    } else if (swap) [n.striker, n.non] = [n.non, n.striker];
    if (!o.wicket && bat.r >= 50 && bat.r - runs < 50) { this.emit('milestone'); sub = `Fifty for ${sName}!`; big = true; }
    if (!o.wicket && bat.r >= 100 && bat.r - runs < 100) { this.emit('milestone'); sub = `Hundred for ${sName}!`; big = true; }
    if (nb) sub = 'No ball. ' + sub;
    n.overLog.push(sym); this.freeHit = nb || (this.freeHit && !legal); if (nb) sub += ' Free hit next';
    this.result = { text, sub, big, sym, runs, wicket: o.wicket, pair: faced }; this.phase = 'dead'; this.t = 0;
    this.legalEnd = legal && n.balls % 6 === 0;
    if (runs && !o.boundary) this.emit('runs', { runs });
  }
  nextBall() {
    const n = this.inn, done = n.balls >= this.overs * 6 || n.wkts >= this.maxWkts || (this.target && n.runs >= this.target);
    if (this.legalEnd || done) n.worm.push(n.runs);
    if (done) { if (this.innings.length === 1) { this.phase = 'innings'; this.emit('innings'); } else this.end(); return; }
    if (this.legalEnd) {
      [n.striker, n.non] = [n.non, n.striker]; this.lastOver = n.overLog; n.overLog = []; n.lastBowler = n.bowler; this.legalEnd = false;
      this.chooseBowler(this.autoBowler()); this.phase = 'over'; this.t = 0; this.emit('over'); return;
    }
    this.toReady();
  }
  proceed() { if (this.phase === 'over') this.toReady(); else if (this.phase === 'innings') this.begin(1 - this.inn.bat); }
  end() {
    const [a, b] = this.innings; this.phase = 'result';
    if (b.runs >= this.target) { const w = this.maxWkts - b.wkts; this.winner = b.bat; this.margin = `by ${w} wicket${w > 1 ? 's' : ''}`; }
    else if (b.runs === a.runs) { this.winner = -1; this.margin = ''; }
    else { const r = a.runs - b.runs; this.winner = a.bat; this.margin = `by ${r} run${r > 1 ? 's' : ''}`; }
    let best = null; this.innings.forEach(n => n.order.forEach((o, i) => { const w = this.innings.find(m => m.bowl === n.bat).bowling[i], pts = o.r + o.f + o.s * 2 + w.w * 22 - w.r * .3 + (n.bat === this.winner ? 12 : 0); if (!best || pts > best.pts) best = { pts, team: n.bat, i, o, w }; }));
    this.star = best; this.emit('result', { won: this.winner === this.user, tie: this.winner < 0 });
  }
}
const TEAM_LIST = typeof TEAMS !== 'undefined' ? TEAMS : require('./teams.js');
const Sim = { Match, Delivery, flight, suitability, LEVELS, FIELDS, BALLS, PITCH, BOUNDARY, CENTRE_Z, HIT_Z, RUNUP, AIMS };
if (typeof module !== 'undefined') module.exports = Sim; else window.Sim = Sim;
})();
