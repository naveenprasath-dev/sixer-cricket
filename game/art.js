// Draws the ground, the crowd and the players. Everything is projected from 3D points by one camera;
// players are small skeletons, so they look right from any angle.
const Art = (() => {
  const cam = { x: 0, y: 3, z: -6, yaw: 0, pitch: .1, f: 700 }; let g, W, H, cy, sy, cp, sp;
  const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), c = s => clamp(Math.round(((n >> s) & 255) * k), 0, 255); return `rgb(${c(16)},${c(8)},${c(0)})`; };
  function begin(ctx, w, h) { g = ctx; W = w; H = h; cy = Math.cos(cam.yaw); sy = Math.sin(cam.yaw); cp = Math.cos(cam.pitch); sp = Math.sin(cam.pitch); }
  const toCam = (x, y, z) => { const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, f = dx * sy + dz * cy; return [dx * cy - dz * sy, dy * cp + f * sp, f * cp - dy * sp]; };
  const toScreen = c => { const s = cam.f * H / 720 / c[2]; return [W / 2 + c[0] * s, H / 2 - c[1] * s, s, c[2]]; };
  const project = (x, y, z) => { const c = toCam(x, y, z); return c[2] < .25 ? null : toScreen(c); };
  // Fills a polygon given in world points, cut at the near plane.
  function poly(pts, fill, stroke, width) {
    const c = pts.map(p => toCam(...p)), out = [], N = .25;
    for (let i = 0; i < c.length; i++) { const a = c[i], b = c[(i + 1) % c.length]; if (a[2] >= N) out.push(a); if ((a[2] >= N) !== (b[2] >= N) && !(stroke && i === c.length - 1)) { const t = (N - a[2]) / (b[2] - a[2]); out.push(mix(a, b, t)); } }
    if (out.length < 2) return; g.beginPath(); out.forEach((p, i) => { const s = toScreen(p); i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]); });
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); } else { g.closePath(); g.fillStyle = fill; g.fill(); }
  }
  const CZ = 10, ring = (r, a) => [Math.sin(a) * r, CZ + Math.cos(a) * r];
  const SKIES = { day: ['#3f8fd8', '#bfe3f5', 1], dusk: ['#3a3f7d', '#f0a070', .86], night: ['#060a1c', '#1d2b52', .92] };
  const CROWD = (() => { let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, cols = ['#f4f4f0', '#e8574b', '#f2c230', '#3d7fd6', '#38a86b', '#f08a3c', '#c9a0dc', '#2c3350', '#d9b38c']; const a = cols.map(c => ({ c, pts: [] }));
    for (let i = 0; i < 5200; i++) { const up = r() < .5, t = r(), ang = r() * TAU, rad = up ? 87 + t * 11 : 70 + t * 13, p = ring(rad, ang); a[i % cols.length].pts.push([p[0], (up ? 13.4 + t * 10.5 : 2 + t * 8), p[1], r() * TAU]); } return a; })();
  const stars = Array.from({ length: 90 }, () => [Math.random() * TAU, .1 + Math.random() * .9, Math.random()]);
  function ground(o) {
    const [top, low, light] = SKIES[o.sky], hz = H / 2 - Math.tan(cam.pitch) * cam.f * H / 720; let s = g.createLinearGradient(0, hz - H * .9, 0, hz); s.addColorStop(0, top); s.addColorStop(1, low); g.fillStyle = s; g.fillRect(0, 0, W, H);
    if (o.sky === 'night') { g.fillStyle = '#fff'; for (const [a, e, b] of stars) { const p = project(cam.x + Math.sin(a) * 400, cam.y + e * 250, cam.z + Math.cos(a) * 400); if (p) { g.globalAlpha = .3 + b * .6; g.fillRect(p[0], p[1], 1.6, 1.6); } } g.globalAlpha = 1; }
    else for (let i = 0; i < 9; i++) { const a = i * .7 + 1, p = project(cam.x + Math.sin(a) * 500, 130 + (i * 37 % 60), cam.z + Math.cos(a) * 500); if (p) { g.fillStyle = o.sky === 'day' ? 'rgba(255,255,255,.5)' : 'rgba(255,205,190,.28)'; g.beginPath(); for (const [x, y, r] of [[-40, 0, 20], [-14, 9, 28], [16, 5, 24], [42, -1, 17]]) g.ellipse(p[0] + x * p[2], p[1] - y * p[2], r * p[2] * 1.5, r * p[2] * .75, 0, 0, TAU); g.fill(); } }
    const N = 40, segs = []; for (let i = 0; i < N; i++) { const a = (i + .5) / N * TAU, p = ring(80, a), c = toCam(p[0], 0, p[1]); segs.push({ i, d: c[2] }); } segs.sort((a, b) => b.d - a.d);
    const quad = (i, r1, y1, r2, y2, col) => { const a = i / N * TAU, b = (i + 1) / N * TAU, p = ring(r1, a), q = ring(r1, b), u = ring(r2, b), v = ring(r2, a); poly([[p[0], y1, p[1]], [q[0], y1, q[1]], [u[0], y2, u[1]], [v[0], y2, v[1]]], col); };
    const st = o.sky === 'night' ? '#39415f' : '#59627f';
    for (const { i, d } of segs) { if (d < -30) continue; const k = (i % 2 ? .92 : 1) * light; quad(i, 100, 24, 100, 31, shade('#2a3150', k)); quad(i, 86, 13, 100, 25, shade(st, k)); quad(i, 85.8, 10.5, 85.8, 13, shade(i % 4 < 2 ? o.kits[0] : o.kits[1], .85 * light)); quad(i, 69, 1.4, 85.8, 10.5, shade(st, k * 1.08)); quad(i, 84, 30, 101, 31.5, shade('#d8dde8', light * .9)); }
    g.globalAlpha = light; const hop = o.mood;
    for (const { c, pts } of CROWD) { g.fillStyle = c; for (const [x, y, z, ph] of pts) { const p = project(x, y + hop * .55 * Math.max(0, Math.sin(o.time * 9 + ph)), z); if (!p || p[0] < -5 || p[0] > W + 5) continue; const s = Math.max(1.3, p[2] * .46); g.fillRect(p[0] - s / 2, p[1] - s, s, s * 1.5); } } g.globalAlpha = 1;
    if (hop > .5) { g.fillStyle = '#fff'; for (let i = 0; i < 10; i++) { const a = CROWD[i % 9].pts[Math.floor(Math.random() * 560)], p = project(a[0], a[1], a[2]); if (p) { g.globalAlpha = .8; g.beginPath(); g.arc(p[0], p[1], 2 + Math.random() * 3, 0, TAU); g.fill(); } } g.globalAlpha = 1; }
    for (const a of [.6, 2.5, 3.8, 5.7]) { const [x, z] = ring(104, a), b = project(x, 25, z), t = project(x, 50, z); if (!b || !t) continue; g.strokeStyle = '#7a839c'; g.lineWidth = Math.max(1.5, .9 * t[2]); g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(t[0], t[1]); g.stroke(); const w = 9 * t[2], h = 5 * t[2]; if (o.sky !== 'day') { const r = g.createRadialGradient(t[0], t[1], 0, t[0], t[1], w * 3.6); r.addColorStop(0, 'rgba(255,255,235,.75)'); r.addColorStop(.25, 'rgba(230,240,255,.2)'); r.addColorStop(1, 'rgba(230,240,255,0)'); g.fillStyle = r; g.fillRect(t[0] - w * 4, t[1] - w * 4, w * 8, w * 8); } g.fillStyle = o.sky === 'day' ? '#c4ccda' : '#fffbe6'; g.fillRect(t[0] - w / 2, t[1] - h / 2, w, h); }
    const circle = (r, n = 72) => Array.from({ length: n }, (_, i) => { const p = ring(r, i / n * TAU); return [p[0], 0, p[1]]; });
    poly(circle(69.2), shade('#3f8a3a', light * .9));
    for (let i = 0; i < 12; i++) { const a = -66 + i * 11, b = a + 11, w = x => Math.sqrt(Math.max(0, 66 * 66 - x * x)), pts = []; for (let k = 0; k <= 4; k++) { const x = lerp(a, b, k / 4); pts.push([x, 0, CZ + w(x)]); } for (let k = 4; k >= 0; k--) { const x = lerp(a, b, k / 4); pts.push([x, 0, CZ - w(x)]); } poly(pts, shade(i % 2 ? '#4fa446' : '#469a40', light)); }
    for (const { i, d } of segs) if (d > -30) { quad(i, 68.6, 0, 68.6, 1.4, shade(['#f4f4f0', '#1d3a78', '#f2c230', '#b52a3a', '#0f7a55'][(i >> 1) % 5], light)); }
    const rope = circle(65); poly([...rope, rope[0]], null, '#f6f3e4', 3.2);
    for (let i = 0; i < 40; i++) { const p = ring(27.4, i / 40 * TAU), s = project(p[0], .02, p[1]); if (s) { g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(s[0], s[1], Math.max(1, .2 * s[2]), Math.max(.6, .07 * s[2]), 0, 0, TAU); g.fill(); } }
    const flat = (x1, z1, x2, z2, c) => poly([[x1, 0, z1], [x2, 0, z1], [x2, 0, z2], [x1, 0, z2]], c);
    flat(-1.9, -2.4, 1.9, 22.6, shade('#b9a866', light)); flat(-1.53, -1.6, 1.53, 21.8, shade('#dcc48c', light)); flat(-.5, 3, .5, 17, shade('#d3b97e', light)); flat(-.7, .6, .7, 2, shade('#c9ad72', light)); flat(-.7, 18.2, .7, 19.6, shade('#c9ad72', light));
    for (const [z, d] of [[0, 1], [20.12, -1]]) { flat(-1.32, z - .025, 1.32, z + .025, '#fff'); flat(-1.83, z + d * 1.2, 1.83, z + d * 1.25, '#fff'); for (const x of [-1.32, 1.32]) flat(x - .025, z - d * 1.2, x + .025, z + d * 1.2, '#fff'); }
  }
  // ---- skeleton ----
  function bend(a, b, l1, l2, hint) { const d = b.map((v, i) => v - a[i]), L = Math.hypot(...d) || .001, D = Math.min(L, l1 + l2 - .001), m = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - m * m)), u = d.map(v => v / L); let dot = hint.reduce((s, v, i) => s + v * u[i], 0); const p = hint.map((v, i) => v - u[i] * dot), pl = Math.hypot(...p) || 1; return a.map((v, i) => v + u[i] * m + p[i] / pl * h); }
  const SKIN = ['#8d5a3b', '#c68a63', '#6b4430', '#e0ac85', '#a5704b'];
  // Pose points are [right, up, forward] in the player's own frame.
  const stand = { pel: [0, .95, 0], ch: [0, 1.42, .02], hd: [0, 1.68, .05], hl: [-.3, .85, .1], hr: [.3, .85, .1], fl: [-.14, .05, 0], fr: [.14, .05, 0] };
  const P = {
    stand: () => stand,
    ready: t => { const b = Math.sin(t * 2.4) * .015; return { pel: [0, .8 + b, -.12], ch: [0, 1.2 + b, .14], hd: [0, 1.44 + b, .26], hl: [-.2, .72 + b, .38], hr: [.2, .72 + b, .38], fl: [-.27, .05, 0], fr: [.27, .05, 0] }; },
    keeper: () => ({ pel: [0, .5, -.12], ch: [0, .88, .1], hd: [0, 1.13, .2], hl: [-.09, .42, .46], hr: [.09, .42, .46], fl: [-.22, .05, 0], fr: [.22, .05, 0], gloves: true }),
    run: (d, lean = .16) => { const a = d * 1.75, s = Math.sin(a), c = Math.cos(a), up = k => .05 + Math.max(0, k) * .42; return { pel: [0, .93 + Math.abs(c) * .05, 0], ch: [0, 1.4 + Math.abs(c) * .05, lean], hd: [0, 1.66 + Math.abs(c) * .05, lean + .08], hl: [-.24, 1.05 + s * .14, .1 + s * .34], hr: [.24, 1.05 - s * .14, .1 - s * .34], fl: [-.1, up(c), -s * .52], fr: [.1, up(-c), s * .52] }; },
    bowl: u => { const a = lerp(-2.6, 3.5, u), st = smooth(u * 1.6); return { pel: [0, .93, 0], ch: [-.06, 1.42, lerp(-.06, .2, u)], hd: [-.1, 1.68, lerp(0, .28, u)], hr: [.2 - Math.cos(a - .55) * .08, 1.5 + Math.cos(a - .55) * .66, .1 + Math.sin(a - .55) * .6], hl: [-.25, lerp(1.95, .95, smooth(u * 1.5)), lerp(.35, -.2, u)], fl: [-.1, .05 + .4 * Math.max(0, .35 - u), lerp(.2, .62, st)], fr: [.12, .05 + .25 * smooth((u - .55) * 2), lerp(.1, -.5, st)] }; },
    pickup: () => ({ pel: [0, .55, -.1], ch: [0, .78, .3], hd: [0, .92, .5], hl: [-.08, .12, .5], hr: [.1, .12, .5], fl: [-.2, .05, .3], fr: [.2, .05, -.3] }),
    throw: () => ({ pel: [0, .93, 0], ch: [0, 1.4, .1], hd: [0, 1.66, .12], hl: [-.45, 1.25, .35], hr: [.3, 1.85, .42], fl: [-.15, .05, .45], fr: [.15, .05, -.35] }),
    catch: () => ({ pel: [0, .93, 0], ch: [0, 1.42, 0], hd: [0, 1.7, .02], hl: [-.2, 2.12, .12], hr: [.2, 2.12, .12], fl: [-.18, .05, 0], fr: [.18, .05, 0] }),
    six: () => ({ ...stand, hl: [-.28, 2.12, .02], hr: [.28, 2.12, .02] }), four: t => ({ ...stand, hr: [.25 + Math.sin(t * 9) * .4, 1.2, .5] }), out: () => ({ ...stand, hr: [.22, 2.1, .12] }), wide: () => ({ ...stand, hl: [-.88, 1.4, .02], hr: [.88, 1.4, .02] }),
  };
  // Bat keyframes: hands, then where the bat points.
  const STANCE = [[.12, .88, .34], [.1, -.95, .15]], LIFT = [[.42, 1.12, .22], [.55, .8, -.12]];
  const swings = { straight: [[[-.12, .82, .55], [.12, -.98, .1]], [[-.3, 1.55, .35], [-.35, .75, -.35]]], cut: [[[.05, 1.08, .5], [.0, -.12, 1]], [[-.15, 1.3, .4], [-.9, .4, .3]]], pull: [[[.02, 1.12, .48], [.1, -.06, 1]], [[-.32, 1.38, .1], [-.75, .3, -.6]]], late: [[[.18, .98, .48], [.45, -.5, .75]], [[.35, .85, .5], [.9, -.2, .5]]], scoop: [[[-.05, .75, .5], [-.4, -.35, .85]], [[.0, 1.35, .4], [.4, .85, .3]]], defend: [[[-.14, .92, .5], [.1, -.98, -.08]], [[-.14, .92, .5], [.1, -.98, -.08]]] };
  // t: seconds since the swing began (contact at .13), or null when waiting.
  function batPose(shot, t, clock, lift) {
    let hands, dir, step = 0;
    if (!shot) { const tap = Math.max(0, Math.sin(clock * 5)) * .03 * (1 - lift); hands = mix(STANCE[0], LIFT[0], lift); hands[1] += tap; dir = mix(STANCE[1], LIFT[1], lift); }
    else { const a = Math.abs(shot.az), k = swings[shot.kind === 'defend' ? 'defend' : a < 65 ? 'straight' : a < 112 ? (shot.az > 0 ? 'cut' : 'pull') : a < 155 ? 'late' : 'scoop']; const u = t / .13; if (u < 1) { const q = u * u; hands = mix(LIFT[0], k[0][0], q); dir = mix(LIFT[1], k[0][1], q); } else { const q = smooth((u - 1) / 1.9); hands = mix(k[0][0], k[1][0], q); dir = mix(k[0][1], k[1][1], q); } step = smooth(t / .13); }
    const L = Math.hypot(...dir), n = dir.map(v => v / L), crouch = shot && Math.abs(shot.az) > 155 ? .3 : 0;
    return { pel: [-.02 - step * .1, .9 - step * .06 - crouch, -.02], ch: [-.05 - step * .12, 1.34 - step * .05 - crouch, .12], hd: [-.1 - step * .16, 1.58 - step * .05 - crouch, .22], hl: hands.map((v, i) => v - n[i] * .02), hr: hands.map((v, i) => v + n[i] * .1), fl: [-.2 - step * .34, .05, .04 + step * .1], fr: [.22, .05, 0], bat: [hands.map((v, i) => v - n[i] * .06), hands.map((v, i) => v + n[i] * .84)], pads: true, look: [-.09, 0, .02] };
  }
  function person(x, z, face, pose, o) {
    const s = project(x, 1, z); if (!s || s[3] < 1.2 || s[0] < -200 || s[0] > W + 200) return;
    const c = Math.cos(face), n = Math.sin(face), w = p => [x + p[0] * c + p[2] * n, p[1], z - p[0] * n + p[2] * c], limbs = [], alpha = o.alpha ?? 1;
    const sh = project(x, 0, z); g.fillStyle = `rgba(10,30,10,${.32 * alpha})`; g.beginPath(); g.ellipse(sh[0], sh[1], .42 * sh[2], Math.max(1, .42 * sh[2] * Math.max(.1, Math.sin(cam.pitch + .06))), 0, 0, TAU); g.fill();
    const line = (a, b, width, col, cap = 'round') => { const p = project(...w(a)), q = project(...w(b)); if (p && q) limbs.push({ d: (p[3] + q[3]) / 2, f: () => { g.strokeStyle = col; g.lineCap = cap; g.lineWidth = Math.max(1, width * p[2]); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); } }); };
    const { pel, ch, hd, hl, hr, fl, fr } = pose, k = o.kit, dark = shade(k, .78), skin = SKIN[(o.who * 3 + (o.team || 0) * 2) % 5];
    const shl = [ch[0] - .2, ch[1] + .02, ch[2]], shr = [ch[0] + .2, ch[1] + .02, ch[2]], hpl = [pel[0] - .11, pel[1], pel[2]], hpr = [pel[0] + .11, pel[1], pel[2]];
    for (const [hip, foot] of [[hpl, fl], [hpr, fr]]) { const knee = bend(hip, foot, .47, .46, [hip[0] < pel[0] ? -.25 : .25, 0, 1]); line(hip, knee, .17, dark); line(knee, foot, pose.pads ? .19 : .13, pose.pads ? '#f1efe6' : dark); if (pose.pads) line([knee[0], knee[1] + .1, knee[2] + .02], [knee[0], knee[1] - .04, knee[2] + .02], .2, '#fbfaf5'); line(foot, [foot[0], foot[1], foot[2] + .14], .09, '#f4f4f4'); }
    for (const [so, hand, side] of [[shl, hl, -1], [shr, hr, 1]]) { const el = bend(so, hand, .3, .29, [side * .8, -.7, -.3]); line(so, el, .125, k); line(el, hand, .085, skin); line(hand, hand, pose.pads || pose.gloves ? .16 : .1, pose.pads || pose.gloves ? (pose.gloves ? '#e8a23a' : '#f4f4f0') : skin); }
    const tor = [shl, shr, hpr, hpl].map(p => project(...w(p))); if (tor.every(Boolean)) { const d = (tor[0][3] + tor[2][3]) / 2, r = tor[0][2]; limbs.push({ d, f: () => { g.lineJoin = 'round'; g.lineWidth = .15 * r; g.strokeStyle = g.fillStyle = k; g.beginPath(); tor.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = o.trim; g.lineWidth = .06 * r; g.beginPath(); g.moveTo((tor[0][0] * 3 + tor[3][0]) / 4, (tor[0][1] * 3 + tor[3][1]) / 4); g.lineTo((tor[1][0] * 3 + tor[2][0]) / 4, (tor[1][1] * 3 + tor[2][1]) / 4); g.stroke(); if (r > 60 && o.num) { const back = Math.cos(face - cam.yaw) > .25; if (back) { g.fillStyle = '#fff'; g.font = `800 ${.24 * r}px -apple-system,sans-serif`; g.textAlign = 'center'; g.fillText(o.num, (tor[0][0] + tor[2][0]) / 2, (tor[0][1] + tor[2][1]) / 2 + .13 * r); } } } }); }
    line([ch[0], ch[1] + .05, ch[2]], hd, .11, skin); const h = project(...w(hd)), look = pose.look || [0, 0, .09], v = project(...w([hd[0] + look[0], hd[1] + .02, hd[2] + look[2]]));
    if (h && v) limbs.push({ d: h[3] - .05, f: () => { const r = .125 * h[2]; g.fillStyle = skin; g.beginPath(); g.arc(h[0], h[1], r, 0, TAU); g.fill(); g.fillStyle = o.hat || (pose.pads ? shade(k, .7) : k); g.beginPath(); g.arc(h[0], h[1] - r * .12, r * 1.12, Math.PI * 1.03, -.03 * Math.PI); g.closePath(); g.fill(); g.lineWidth = r * .34; g.strokeStyle = g.fillStyle; g.beginPath(); g.moveTo(h[0], h[1] - r * .18); g.lineTo(v[0] + (v[0] - h[0]) * .9, h[1] - r * .12); g.stroke(); if (pose.pads && v[3] < h[3] + .05) { g.strokeStyle = 'rgba(30,30,40,.75)'; g.lineWidth = r * .1; for (const e of [.2, .5, .8]) { g.beginPath(); g.moveTo(v[0] - r * .7, h[1] + r * e); g.lineTo(v[0] + r * .7, h[1] + r * e); g.stroke(); } } } });
    if (pose.bat) { const [a, b] = pose.bat, m = mix(a, b, .33); line(a, m, .045, '#33363f'); line(m, b, .115, '#d9b273', 'butt'); line(mix(m, b, .1), mix(m, b, .45), .07, o.trim, 'butt'); }
    limbs.sort((a, b) => b.d - a.d); g.globalAlpha = alpha; limbs.forEach(l => l.f()); g.globalAlpha = 1;
  }
  function stumps(z, broken) { // broken: seconds since the ball hit, or -1
    const p = project(0, 0, z); if (!p) return; const u = broken >= 0 ? Math.min(1, broken * 2.2) : 0; g.lineCap = 'round';
    [-.1, 0, .1].forEach((x, i) => { const lean = u * [.5, .16, -.4][i], a = project(x, 0, z), b = project(x + lean * .6, .71 * Math.cos(lean), z - u * .35 * (i === 1 ? 1 : .5)); if (a && b) { g.strokeStyle = broken >= 0 && broken < .5 ? '#ff6a4d' : '#f0c26b'; g.lineWidth = Math.max(1.4, .045 * a[2]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } });
    for (const s of [-1, 1]) { const y = broken >= 0 ? Math.max(.03, .73 + 2.6 * broken - 4.9 * broken ** 2) : .73, a = project(s * .05 + s * u * .6 - .05, y, z - u), b = project(s * .05 + s * u * .6 + .05, y + Math.sin(u * 5) * .05, z - u); if (a && b) { g.strokeStyle = broken >= 0 ? '#ffd2c4' : '#fff1c9'; g.lineWidth = Math.max(1.2, .035 * a[2]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
  }
  function ball(b, trail, col) {
    trail.forEach((q, i) => { const p = project(q.x, q.y, q.z); if (p) { g.globalAlpha = i / trail.length * .35; g.fillStyle = '#fff'; g.beginPath(); g.arc(p[0], p[1], Math.max(1.2, .045 * p[2]) * (i / trail.length), 0, TAU); g.fill(); } }); g.globalAlpha = 1;
    const s = project(b.x, 0, b.z), p = project(b.x, b.y, b.z); if (!p || !s) return; g.fillStyle = 'rgba(0,20,0,.38)'; g.beginPath(); g.ellipse(s[0], s[1], Math.max(2, .06 * s[2]), Math.max(1, .025 * s[2]), 0, 0, TAU); g.fill();
    const r = Math.max(3, .055 * p[2]); g.fillStyle = col; g.beginPath(); g.arc(p[0], p[1], r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(60,40,30,.55)'; g.lineWidth = r * .18; g.stroke();
  }
  function marker(x, z, r, col, spin) { const pts = Array.from({ length: 28 }, (_, i) => [x + Math.cos(i / 28 * TAU) * r, .02, z + Math.sin(i / 28 * TAU) * r * 1.6]); poly(pts, col.replace('A', '.28')); poly([...pts, pts[0]], null, col.replace('A', '.95'), 2.5); poly([[x - r * .35, .02, z], [x + r * .35, .02, z]], null, '#fff', 2); poly([[x, .02, z - r * .5], [x, .02, z + r * .5]], null, '#fff', 2); }
  return { cam, begin, project, ground, person, stumps, ball, marker, P, batPose, shade, lerp, clamp, smooth, SKIES };
})();
