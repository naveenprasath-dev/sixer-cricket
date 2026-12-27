// Plays many full matches with no screen and checks the scorebook always adds up.
// Run: node test/test.js
const assert = require('assert'), S = require('../game/sim.js');
function play(o, drive) {
  const m = new S.Match({ teams: [0, 1], overs: 5, level: 1, user: -1, ...o }); let steps = 0;
  while (m.phase !== 'result') {
    assert(++steps < 4e6, 'match never ended, phase ' + m.phase);
    if (m.phase === 'over' || m.phase === 'innings') m.proceed();
    drive?.(m); m.update(1 / 60);
    if (m.ball) assert(Number.isFinite(m.ball.x + m.ball.y + m.ball.z), 'bad ball position');
    m.events.length = 0;
  }
  m.innings.forEach((n, i) => {
    const sum = (a, k) => a.reduce((t, x) => t + x[k], 0);
    assert.equal(sum(n.order, 'r') + n.extras, n.runs, 'batters + extras = total');
    assert.equal(sum(n.bowling, 'r'), n.runs, 'bowlers conceded = total');
    assert.equal(sum(n.bowling, 'b'), n.balls, 'balls bowled');
    assert.equal(n.order.filter(x => x.out).length, n.wkts, 'dismissals = wickets');
    assert(n.balls <= m.overs * 6 && n.wkts <= m.maxWkts);
    n.bowling.forEach(b => assert(b.b <= m.quota() * 6, 'bowler over quota'));
    if (i === 0) assert(n.balls === m.overs * 6 || n.wkts === m.maxWkts, 'first innings complete');
  });
  return m;
}
const stats = (label, ms, sel) => { const inn = ms.flatMap(sel), T = f => inn.reduce((t, n) => t + f(n), 0), b = T(n => n.balls), hows = {};
  inn.forEach(n => n.order.forEach(o => { if (o.out) { const k = /^run/.test(o.out) ? 'run out' : /^lbw/.test(o.out) ? 'lbw' : /^c/.test(o.out) ? 'caught' : 'bowled'; hows[k] = (hows[k] || 0) + 1; } }));
  console.log(label.padEnd(26), 'runs/over', (T(n => n.runs) / b * 6).toFixed(1), ' wkts/inns', (T(n => n.wkts) / inn.length).toFixed(1), ' 4s', (T(n => n.order.reduce((t, o) => t + o.f, 0)) / inn.length).toFixed(1), ' 6s', (T(n => n.order.reduce((t, o) => t + o.s, 0)) / inn.length).toFixed(1), JSON.stringify(hows)); };
const many = (n, f) => Array.from({ length: n }, f);
for (const level of [0, 1, 2]) stats('computer ' + S.LEVELS[level].name, many(60, () => play({ level })), m => m.innings);
stats('computer 20 overs', many(15, () => play({ overs: 20 })), m => m.innings);
// A stand-in for a person: decent aim, human timing error of about 45 ms.
const human = (ms, loft) => m => {
  if (m.userBats && m.phase === 'flight' && !m.shot) {
    if (m.planned !== m.del) { m.planned = m.del; m.pressAt = m.del.timeAt(S.HIT_Z) / m.level.pace - .13 + (Math.random() + Math.random() - 1) * ms * 2.4 / 1000; }
    const x = m.del.at(m.del.timeAt(S.HIT_Z)).x;
    if (m.t >= m.pressAt && x < .95 && x > -.62) m.swing(Math.random() < loft ? 'loft' : 'ground', x > .2 ? 1 : -1, m.del.pz > 7 ? 0 : 1);
  }
  if (m.userBowls) { if (m.phase === 'ready' && m.t > .1) { m.aim = { x: .15, z: 5.5, type: Math.floor(Math.random() * 4) }; m.start(); } if (m.phase === 'runup' && m.meter > .88 + Math.random() * .1) m.bowlPress(); }
};
for (const level of [0, 1, 2]) { const ms = many(60, () => play({ level, user: 0, batFirst: level % 2 }, human(45, .35)));
  stats('person bats ' + S.LEVELS[level].name, ms, m => m.innings.filter(n => n.bat === 0)); stats('person bowls ' + S.LEVELS[level].name, ms, m => m.innings.filter(n => n.bat === 1));
  console.log('   person wins', Math.round(ms.filter(m => m.winner === 0).length / 60 * 100) + '%'); }
many(30, () => play({ overs: 1, superOver: true }));
many(10, () => play({ user: 0, autoRun: false }, m => { human(45, .3)(m); if (m.phase === 'play' && Math.random() < .02) m.callRun(); }));
console.log('all scorebooks add up');
