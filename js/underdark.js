"use strict";
// Генератор підмороку: печери, зали й тунелі всередині області генерації (kind:'region').
// Правила взято з класичних мап підземного світу (Underdark у Forgotten Realms, Darklands у Pathfinder):
// — мережа — це вузли (печери, зали) і звивисті тунелі між ними; кістяк — мінімальне остівне дерево,
//   поверх нього трохи петель (кілька шляхів між районами) і тупики, що нікуди не ведуть;
// — що глибше, то печери більші й рідші, тунелі ширші й довші, петель і тупиків менше (величезні «склепіння»);
// — у середніх і глибоких шарах — підземні озера («Темне озеро») і грибні ліси в печерах;
// — входи й виходи (штампи в області, а також штампи з інших шарів із «Виходом на» цей шар) завжди
//   входять у мережу: біля кожного — невелика печера, з'єднана з рештою.
// Результат — звичайні фігури суші (на шарі підземелля суша = прохідні печери), озера й ліси «Гриби»,
// позначені gen: 'r:<id>:under'. Сусідні фігури суші рендер зливає в одну без шва, тож дірок не треба.

const UD_PRESETS = {
  upper:  {name: 'Верхній підморок (Upperdark)',  udSpacing: 190, udSize: .7,  udTunnel: 20, udWind: .95, udLoops: .35, udDead: 1.4, udChambers: .5,  udVault: 0,   udLakes: .1,  udFungus: .12},
  middle: {name: 'Середній підморок (Middledark)', udSpacing: 280, udSize: 1.1, udTunnel: 26, udWind: .7,  udLoops: .25, udDead: .7,  udChambers: .35, udVault: .15, udLakes: .35, udFungus: .45},
  deep:   {name: 'Глибинний підморок (Lowerdark)', udSpacing: 430, udSize: 1.5, udTunnel: 38, udWind: .45, udLoops: .12, udDead: .35, udChambers: .2,  udVault: .45, udLakes: .5,  udFungus: .2},
};
const UD_KEYS = ['udSpacing', 'udSize', 'udTunnel', 'udWind', 'udLoops', 'udDead', 'udChambers', 'udVault', 'udLakes', 'udFungus'];
function udEnsure(rs){ if (!UD_PRESETS[rs.udPreset] && rs.udPreset !== 'custom') rs.udPreset = (data.layer | 0) <= -3 ? 'deep' : (data.layer | 0) === -2 ? 'middle' : 'upper';
  const p = UD_PRESETS[rs.udPreset] || UD_PRESETS.upper; for (const k of UD_KEYS) if (rs[k] == null) rs[k] = p[k]; }
function udApplyPreset(rs, key){ const p = UD_PRESETS[key]; if (!p) return; rs.udPreset = key; for (const k of UD_KEYS) rs[k] = p[k]; }

// входи й виходи всередині області: штампи цього шару і штампи інших шарів, що ведуть сюди
function udEntrances(rs){ return (data.stamps || []).concat(exitStamps()).filter(st => st.type !== 'compass' && inside(rs, st.x, st.y)); }

// неправильна пляма-печера
function udBlob(R, x, y, r, n, aspect, rot){ const pts = [], ph = R() * 100; n = n || 16; aspect = aspect || 1; const c = Math.cos(rot || 0), s = Math.sin(rot || 0);
  for (let i = 0; i < n; i++){ const a = i / n * Math.PI * 2; const rr = r * (.68 + .55 * fbm(Math.cos(a) * 1.6 + ph, Math.sin(a) * 1.6, 9)); const ux = Math.cos(a) * rr * aspect, uy = Math.sin(a) * rr / aspect;
    pts.push([Math.round((x + ux * c - uy * s) * 10) / 10, Math.round((y + ux * s + uy * c) * 10) / 10]); } return pts; }

// звивистий тунель між двома точками → полігон змінної ширини
function udTunnel(R, a, b, W, wind, chambers){
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, tx = dx / L, ty = dy / L, nx = -ty, ny = tx;
  const n = Math.max(4, Math.round(L / 18)), ph = R() * 1000, bow = (R() - .5) * 2 * wind * L * .22;
  const mid = []; for (let i = 0; i <= n; i++){ const t = i / n, env = Math.sin(Math.PI * t);
    const off = env * (bow + (fbm(t * L / 140 + ph, ph * .3, 5) - .5) * 2 * wind * Math.min(L * .3, 160) + (fbm(t * L / 45 + ph, 7.7, 6) - .5) * wind * 26);
    mid.push([a[0] + dx * t + nx * off, a[1] + dy * t + ny * off]); }
  const bulges = []; for (let k = 0; k < Math.round(L / 260 * chambers * 2); k++) if (R() < .6) bulges.push([.2 + R() * .6, 1.6 + R() * 1.4]);
  const left = [], right = [];
  for (let i = 0; i <= n; i++){ const p = mid[i], q = mid[Math.min(n, i + 1)], o = mid[Math.max(0, i - 1)]; const ex = q[0] - o[0], ey = q[1] - o[1], el = Math.hypot(ex, ey) || 1;
    const t = i / n; let w = W * (.65 + .7 * fbm(t * L / 70 + ph, 3.3, 4)); for (const [bt, bm] of bulges){ const d = Math.abs(t - bt) * L; if (d < W * 2.2) w *= 1 + (bm - 1) * (1 - d / (W * 2.2)); }
    left.push([p[0] - ey / el * w / 2, p[1] + ex / el * w / 2]); right.push([p[0] + ey / el * w / 2, p[1] - ex / el * w / 2]); }
  return left.concat(right.reverse()).map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
}
const udCross = (p1, p2, p3, p4) => { const d = (a, b, c) => (c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0]);
  const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4); return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0)); };

function genUnderdark(rs, seed){
  udEnsure(rs); const R = rng(seed); const tag = genTag(rs, 'under'); clearGen(rs, 'under');
  const pts = shapePts(rs), bb = bbox(pts), M = 40;
  const ok = (x, y) => x > M && y > M && x < W - M && y < H - M && inside(rs, x, y);
  const sp = Math.max(80, rs.udSpacing), size = rs.udSize, TW = Math.max(14, rs.udTunnel);
  // вузли: спершу входи, потім печери «киданням дротиків» з відстанню ~sp
  const nodes = []; for (const st of udEntrances(rs)) nodes.push({x: st.x, y: st.y, r: Math.max(20, Math.min(46, st.size * .55)), gate: true});
  const area = polyArea(pts), want = Math.max(2, Math.round(area / (sp * sp) * 1.15));
  for (let t = 0; t < want * 60 && nodes.length < want + 400; t++){ const x = bb[0] + R() * (bb[2] - bb[0]), y = bb[1] + R() * (bb[3] - bb[1]); if (!ok(x, y)) continue;
    const md = sp * (.75 + R() * .5); if (nodes.some(n => Math.hypot(n.x - x, n.y - y) < (n.gate ? md * .6 : md))) continue;
    const vault = R() < rs.udVault; const r = (28 + R() * 55) * size * (vault ? 2.3 : 1);
    nodes.push({x, y, r: Math.min(r, sp * (vault ? .58 : .42)), vault}); if (nodes.filter(n => !n.gate).length >= want) break; }
  if (nodes.length < 2) return 0;
  // кістяк: мінімальне остівне дерево (Прім) на повному графі
  const N = nodes.length, inT = new Uint8Array(N), best = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1); best[0] = 0; const edges = [];
  for (let k = 0; k < N; k++){ let u = -1; for (let i = 0; i < N; i++) if (!inT[i] && (u < 0 || best[i] < best[u])) u = i; inT[u] = 1; if (from[u] >= 0) edges.push([from[u], u]);
    for (let v = 0; v < N; v++) if (!inT[v]){ const d = Math.hypot(nodes[u].x - nodes[v].x, nodes[u].y - nodes[v].y); if (d < best[v]){ best[v] = d; from[v] = u; } } }
  // петлі: короткі ребра між сусідами, що не перетинають уже наявні
  const seg = e => [[nodes[e[0]].x, nodes[e[0]].y], [nodes[e[1]].x, nodes[e[1]].y]]; const has = new Set(edges.map(e => Math.min(...e) + ',' + Math.max(...e)));
  const cand = []; for (let i = 0; i < N; i++){ const near = []; for (let j = 0; j < N; j++) if (j !== i) near.push([Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y), j]); near.sort((a, b) => a[0] - b[0]);
    for (const [d, j] of near.slice(0, 4)) if (d < sp * 2.3) cand.push([d, i, j]); }
  cand.sort((a, b) => a[0] - b[0]); let extra = Math.round(N * rs.udLoops);
  for (const [, i, j] of cand){ if (extra <= 0) break; const k = Math.min(i, j) + ',' + Math.max(i, j); if (has.has(k) || R() > .7) continue; const s1 = seg([i, j]);
    if (edges.some(e => e[0] !== i && e[1] !== i && e[0] !== j && e[1] !== j && udCross(s1[0], s1[1], ...seg(e)))) continue; edges.push([i, j]); has.add(k); extra--; }
  const out = [], land = p => out.push({kind: 'land', shape: 'poly', pts: p, gen: tag});
  // печери
  for (const n of nodes){ land(udBlob(R, n.x, n.y, n.r, n.vault ? 26 : 16, n.gate ? 1 : 1 + R() * .5, R() * Math.PI));
    if (!n.gate && n.r > 35 && R() < rs.udChambers * .6){ const a = R() * Math.PI * 2; land(udBlob(R, n.x + Math.cos(a) * n.r * .8, n.y + Math.sin(a) * n.r * .8, n.r * (.35 + R() * .25), 12)); } }
  // тунелі
  for (const [i, j] of edges){ const a = nodes[i], b = nodes[j]; const w = TW * (a.vault || b.vault ? 1.25 : 1) * (.8 + R() * .4); land(udTunnel(R, [a.x, a.y], [b.x, b.y], Math.min(w, Math.min(a.r, b.r) * 1.6 + 6), rs.udWind, rs.udChambers)); }
  // тупики
  const nd = Math.round(N * rs.udDead * .5);
  for (let k = 0; k < nd; k++){ const n = nodes[(R() * N) | 0]; if (n.gate) continue; for (let t = 0; t < 8; t++){ const a = R() * Math.PI * 2, L = sp * (.45 + R() * .6), x = n.x + Math.cos(a) * L, y = n.y + Math.sin(a) * L; if (!ok(x, y)) continue;
      if (nodes.some(m => m !== n && Math.hypot(m.x - x, m.y - y) < m.r + TW * 1.5)) continue; land(udTunnel(R, [n.x, n.y], [x, y], TW * (.6 + R() * .3), rs.udWind * 1.2, rs.udChambers * .5)); land(udBlob(R, x, y, TW * (.7 + R() * .6), 10)); break; } }
  // озера й грибні ліси в більших печерах
  for (const n of nodes){ if (n.gate || n.r < 34) continue;
    if (R() < rs.udLakes){ const a = R() * Math.PI * 2, d = n.r * .25 * R(); out.push({kind: 'lake', shape: 'poly', pts: udBlob(R, n.x + Math.cos(a) * d, n.y + Math.sin(a) * d, n.r * (n.vault ? .5 : .38), 14, 1 + R() * .4, R() * 3), gen: tag}); }
    else if (R() < rs.udFungus) out.push({kind: 'forest', shape: 'poly', pts: udBlob(R, n.x, n.y, n.r * .72, 14), trees: 'mushroom', tree: Math.round(9 + size * 3), density: .9, gen: tag}); }
  // суша — разом із рештою суші на початку списку, озера й ліси — за нею
  for (const o of out) o.id = 's' + (uid++);
  const firstNonLand = data.shapes.findIndex(x => x.kind !== 'land' && x.kind !== 'lake'); const at = firstNonLand < 0 ? data.shapes.length : firstNonLand;
  data.shapes.splice(at, 0, ...out.filter(o => o.kind === 'land'), ...out.filter(o => o.kind === 'lake')); data.shapes.push(...out.filter(o => o.kind === 'forest'));
  return nodes.filter(n => !n.gate).length;
}
