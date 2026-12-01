// Builds the Chapter 4 figures as SVG: the onion model and the use case diagrams.
// Run from the repo root: node report/figures/build-figures.js
// Edit the data below, run again, then re-export the PNGs with headless Chrome (command in report/tezera-srs-chapter-4.md, 'About this file').
const fs = require('fs');
const path = require('path');
const OUT = __dirname;

const FONT = "font-family='Segoe UI, Helvetica, Arial, sans-serif'";
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function text(x, y, lines, opts = {}) {
  const size = opts.size || 14, lh = opts.lh || size * 1.25, anchor = opts.anchor || 'middle';
  const weight = opts.weight || 400, fill = opts.fill || '#1d1b16', style = opts.italic ? " font-style='italic'" : '';
  const arr = Array.isArray(lines) ? lines : [lines];
  const y0 = y - ((arr.length - 1) * lh) / 2;
  return arr.map((l, i) => `<text x='${x}' y='${(y0 + i * lh).toFixed(1)}' ${FONT} font-size='${size}' font-weight='${weight}' fill='${fill}' text-anchor='${anchor}' dominant-baseline='middle'${style}>${esc(l)}</text>`).join('\n');
}

// ---------- Onion model ----------
// Stakeholders are chips coloured by their role in Table 15. Arrows show the main interactions.
// An arrow that ends on the 'Our system' line acts on tezera as a whole.
// Angles are degrees clockwise from the top. Keep the top (0°) clear of arrows: the ring titles sit there.
const ROLES = {
  functional: { name: 'Functional beneficiary', stroke: '#2b6a8a', fill: '#e4eff5' },
  operational: { name: 'Operational beneficiary', stroke: '#2f6b40', fill: '#e2f0e5' },
  financial: { name: 'Financial beneficiary', stroke: '#8a5a0c', fill: '#fbefd9' },
  social: { name: 'Social beneficiary', stroke: '#6a4b98', fill: '#efe8f7' },
  regulatory: { name: 'Regulatory', stroke: '#7d4426', fill: '#f6e9e1' },
  experts: { name: 'Experts', stroke: '#1f6f6c', fill: '#dff1f0' },
  neighbour: { name: 'Neighbouring system', stroke: '#45525f', fill: '#eef1f4' },
  negative: { name: 'Negative stakeholder', stroke: '#a3322a', fill: '#fbe8e6' },
};
function onion() {
  const W = 1640, cx = 820, cy = 820, H = 1830;
  const R = { core: 150, our: 370, con: 610, wide: 800 };
  const NAME = 23, SUB = 16, LAB = 17.5;
  const rad = (a) => a * Math.PI / 180;
  const at = (r, a) => [cx + r * Math.sin(rad(a)), cy - r * Math.cos(rad(a))];

  // chips: [id, ring radius, angle, role, name lines, sub line]
  const chipSpec = [
    // Our system: people who use or run the product
    ['dev', 262, 315, 'operational', ['Development', 'team'], '5 students'],
    ['adm', 262, 45, 'operational', ['Admins'], 'platform staff'],
    ['ven', 268, 100, 'functional', ['Vendors'], ''],
    ['org', 262, 160, 'functional', ['Organisers'], ''],
    ['fre', 268, 220, 'functional', ['Freelancers'], ''],
    ['con', 288, 270, 'functional', ['Consumers'], 'attendees'],
    // Containing system: services and groups Tezera works with
    ['alr', 500, 18, 'neighbour', ['Alerts'], 'Dialog e-SMS, FCM, SES'],
    ['aws', 505, 65, 'neighbour', ['AWS'], 'hosting, sign-in'],
    ['pay', 505, 108, 'neighbour', ['PayHere'], 'sandbox'],
    ['vnu', 500, 150, 'neighbour', ['Venues'], 'and venue staff'],
    ['tkt', 500, 188, 'neighbour', ['Ticket', 'sellers'], ''],
    ['ig', 505, 222, 'neighbour', ['Instagram,', 'WhatsApp'], ''],
    ['pil', 500, 318, 'operational', ['Pilot partner', 'organisers'], ''],
    // Wider environment
    ['inv', 705, 10, 'financial', ['Future investors'], 'after the pilot'],
    ['cbsl', 700, 45, 'regulatory', ['Central Bank', 'of Sri Lanka'], ''],
    ['dpa', 678, 88, 'regulatory', ['Data Protection', 'Authority'], ''],
    ['ird', 695, 130, 'regulatory', ['Inland Revenue', 'Department'], ''],
    ['caa', 700, 168, 'regulatory', ['Consumer Affairs', 'Authority'], ''],
    ['law', 700, 205, 'experts', ['Lawyer and', 'accountant'], 'before real money'],
    ['sdgp', 695, 240, 'experts', ['SDGP', 'assessors'], ''],
    ['ind', 690, 270, 'social', ['Sri Lankan', 'event industry'], ''],
    ['cmp', 680, 298, 'negative', ['Competing', 'platforms'], 'MyTickets, WeddingArcade'],
    ['scam', 705, 338, 'negative', ['Fake organisers,', 'scammers'], ''],
  ];
  const C = {};
  for (const [id, r, a, role, lines, sub] of chipSpec) {
    const [x, y] = at(r, a);
    const longest = Math.max(...lines.map((l) => l.length * NAME * 0.55), sub ? sub.length * SUB * 0.52 : 0);
    const w = Math.round(longest + 28), h = Math.round(lines.length * NAME * 1.15 + (sub ? SUB * 1.3 : 0) + 18);
    C[id] = { id, x, y, w, h, a, role, lines, sub };
  }

  // arrows: from -> to; an end is a chip id, 'core', or 'ring' (the 'Our system' line, radial to the other end)
  // t = where the label sits along the arrow (0 = start), off = label offset sideways in px
  const arrows = [
    { f: 'dev', to: 'core', l: ['build and run'] },
    { f: 'adm', to: 'core', l: ['verify,', 'moderate'] },
    { f: 'org', to: 'core', l: ['publish events'], t: 0.45 },
    { f: 'con', to: 'core', l: ['find events,', "mark 'Going'"], off: -72 },
    { f: 'org', to: 'ven', l: ['hire,', 'rent stalls'] },
    { f: 'org', to: 'fre', l: ['hire'] },
    { f: 'ring', to: 'alr', l: ['sends alerts'], off: 62 },
    { f: 'aws', to: 'ring', l: ['hosts'], off: -30 },
    { f: 'pay', to: 'ring', l: ['payment', 'results'], off: 36 },
    { f: 'vnu', to: 'org', l: ['floor plans'], off: -58 },
    { f: 'ring', to: 'tkt', l: ['links to'], off: 50 },
    { f: 'ring', to: 'ig', l: ['shares', 'event links'], off: 64 },
    { f: 'pil', to: 'dev', l: ['test, give', 'feedback'], off: 58 },
    { f: 'cbsl', to: 'ring', l: ['payment rules'], t: 0.42 },
    { f: 'dpa', to: 'ring', l: ['data rules'], t: 0.42 },
    { f: 'ird', to: 'ring', l: ['tax rules'], t: 0.42 },
    { f: 'caa', to: 'ring', l: ['e-commerce', 'rules'], t: 0.42 },
    { f: 'law', to: 'ring', l: ['advise'], t: 0.42 },
    { f: 'sdgp', to: 'ring', l: ['assess'], t: 0.42 },
    { f: 'ring', to: 'ind', l: ['wider reach', '(SDG 8)'], t: 0.58 },
    { f: 'cmp', to: 'ring', l: ['compete', 'for users'], t: 0.42, neg: true },
    { f: 'scam', to: 'ring', l: ['fake events,', 'deposits'], t: 0.42, neg: true },
  ];

  // point where the ray from the chip centre towards (px, py) leaves the chip (plus a gap)
  const chipEdge = (c, px, py, gap = 7) => {
    const dx = px - c.x, dy = py - c.y;
    const k = Math.min((c.w / 2 + gap) / Math.abs(dx || 1e-9), (c.h / 2 + gap) / Math.abs(dy || 1e-9));
    return [c.x + dx * k, c.y + dy * k];
  };
  const endPoint = (end, other) => {
    if (end === 'core' || end === 'ring') {
      const o = C[other];
      const d = Math.hypot(o.x - cx, o.y - cy), r = end === 'core' ? R.core + 6 : R.our;
      return [cx + ((o.x - cx) / d) * r, cy + ((o.y - cy) / d) * r];
    }
    return null;
  };

  let s = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${H}' width='${W}' height='${H}'>\n<rect width='100%' height='100%' fill='#ffffff'/>\n`;
  s += `<defs>` +
    `<marker id='ar' viewBox='0 0 12 12' refX='11' refY='6' markerWidth='11' markerHeight='11' markerUnits='userSpaceOnUse' orient='auto'><path d='M0,0 L12,6 L0,12 Z' fill='#2b3440'/></marker>` +
    `<marker id='arneg' viewBox='0 0 12 12' refX='11' refY='6' markerWidth='11' markerHeight='11' markerUnits='userSpaceOnUse' orient='auto'><path d='M0,0 L12,6 L0,12 Z' fill='#a3322a'/></marker>` +
    `</defs>\n`;
  const rings = [
    { r: R.wide, fill: '#f1f4f0', stroke: '#9fb3a2' },
    { r: R.con, fill: '#e5ece6', stroke: '#83a08a' },
    { r: R.our, fill: '#d2e1d5', stroke: '#4f7d5c' },
    { r: R.core, fill: '#2f5d43', stroke: '#2f5d43' },
  ];
  for (const g of rings) s += `<circle cx='${cx}' cy='${cy}' r='${g.r}' fill='${g.fill}' stroke='${g.stroke}' stroke-width='${g.r === R.our ? 3 : 2}'/>\n`;

  // arrows (under the chips and labels)
  const labels = [];
  for (const ar of arrows) {
    const fc = C[ar.f], tc = C[ar.to];
    const fromCentre = fc ? [fc.x, fc.y] : null, toCentre = tc ? [tc.x, tc.y] : null;
    let p1 = endPoint(ar.f, ar.to), p2 = endPoint(ar.to, ar.f);
    if (!p1) p1 = chipEdge(fc, ...(toCentre || p2));
    if (!p2) p2 = chipEdge(tc, ...(fromCentre || p1));
    const col = ar.neg ? '#a3322a' : '#2b3440';
    s += `<line x1='${p1[0].toFixed(1)}' y1='${p1[1].toFixed(1)}' x2='${p2[0].toFixed(1)}' y2='${p2[1].toFixed(1)}' stroke='${col}' stroke-width='2.2'${ar.neg ? " stroke-dasharray='9 6'" : ''} marker-end='url(#${ar.neg ? 'arneg' : 'ar'})'/>\n`;
    const t = ar.t ?? 0.5, off = ar.off || 0;
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const nx = -(p2[1] - p1[1]) / len, ny = (p2[0] - p1[0]) / len;
    labels.push({ x: p1[0] + (p2[0] - p1[0]) * t + nx * off, y: p1[1] + (p2[1] - p1[1]) * t + ny * off, l: ar.l, neg: ar.neg });
  }
  for (const lb of labels) {
    const w = Math.max(...lb.l.map((l) => l.length)) * LAB * 0.52 + 16, h = lb.l.length * LAB * 1.2 + 8;
    s += `<rect x='${(lb.x - w / 2).toFixed(1)}' y='${(lb.y - h / 2).toFixed(1)}' width='${w.toFixed(1)}' height='${h.toFixed(1)}' rx='6' fill='#ffffff' fill-opacity='0.94' stroke='${lb.neg ? '#e3b3ae' : '#c9d3cb'}'/>\n`;
    s += text(lb.x.toFixed(1), lb.y.toFixed(1), lb.l, { size: LAB, lh: LAB * 1.2, fill: lb.neg ? '#8f2a22' : '#2b3440', italic: !!lb.neg }) + '\n';
  }

  // chips
  for (const c of Object.values(C)) {
    const ro = ROLES[c.role], neg = c.role === 'negative';
    s += `<rect x='${(c.x - c.w / 2).toFixed(1)}' y='${(c.y - c.h / 2).toFixed(1)}' width='${c.w}' height='${c.h}' rx='10' fill='${ro.fill}' stroke='${ro.stroke}' stroke-width='2.2'/>\n`;
    const nameH = c.lines.length * NAME * 1.15, total = nameH + (c.sub ? SUB * 1.3 : 0);
    const top = c.y - total / 2;
    s += text(c.x.toFixed(1), (top + nameH / 2).toFixed(1), c.lines, { size: NAME, lh: NAME * 1.15, weight: 700, fill: neg ? '#8f2a22' : '#1d1b16', italic: neg }) + '\n';
    if (c.sub) s += text(c.x.toFixed(1), (top + nameH + SUB * 0.7).toFixed(1), c.sub, { size: SUB, fill: '#3f4a44' }) + '\n';
  }

  // ring titles on solid bands at the top of each ring
  const title = (r, label, fill) => {
    const w = label.length * 11.5 + 36, y = cy - r + 22;
    return `<rect x='${cx - w / 2}' y='${y - 15}' width='${w}' height='30' rx='15' fill='${fill}'/>` +
      text(cx, y + 1, label, { size: 17, weight: 700, fill: '#ffffff' }) + '\n';
  };
  s += title(R.wide, 'WIDER ENVIRONMENT', '#6f8a75') + title(R.con, 'CONTAINING SYSTEM', '#557a5f') + title(R.our, 'OUR SYSTEM', '#2f5d43');
  s += text(cx, cy - 24, 'tezera', { size: 50, weight: 700, fill: '#ffffff' });
  s += text(cx, cy + 30, ['mobile app and', 'web portal'], { size: 18, lh: 22, fill: '#e9f0ea' });

  // legend
  const ly = 2 * cy + 40;
  s += text(40, ly, 'Stakeholder role (Table 15)', { size: 17, weight: 700, anchor: 'start' });
  Object.values(ROLES).forEach((ro, i) => {
    const x = 40 + (i % 4) * 300, y = ly + 38 + Math.floor(i / 4) * 38;
    s += `<rect x='${x}' y='${y - 12}' width='34' height='24' rx='6' fill='${ro.fill}' stroke='${ro.stroke}' stroke-width='2.2'/>`;
    s += text(x + 46, y, ro.name, { size: 17, anchor: 'start' });
  });
  const ax = 1240;
  s += text(ax, ly, 'Arrows', { size: 17, weight: 700, anchor: 'start' });
  s += `<line x1='${ax}' y1='${ly + 38}' x2='${ax + 56}' y2='${ly + 38}' stroke='#2b3440' stroke-width='2.2' marker-end='url(#ar)'/>` + text(ax + 70, ly + 38, 'interaction', { size: 17, anchor: 'start' });
  s += `<line x1='${ax}' y1='${ly + 76}' x2='${ax + 56}' y2='${ly + 76}' stroke='#a3322a' stroke-width='2.2' stroke-dasharray='9 6' marker-end='url(#arneg)'/>` + text(ax + 70, ly + 76, 'harm or competition', { size: 17, anchor: 'start', fill: '#8f2a22' });
  s += text(40, ly + 128, "An arrow that ends on the 'Our system' line acts on tezera as a whole.", { size: 16, anchor: 'start', fill: '#3f4a44', italic: true });
  s += `</svg>\n`;
  return s;
}

// ---------- Use case diagrams ----------
function actor(x, y, label, opts = {}) {
  const c = opts.system ? '#3d4b5c' : '#1d1b16';
  if (opts.system) {
    return `<rect x='${x - 70}' y='${y - 30}' width='140' height='60' rx='4' fill='#f4f6f8' stroke='${c}' stroke-width='1.6'/>` +
      text(x, y - 9, '«system»', { size: 12, fill: '#5b6776' }) + text(x, y + 10, label, { size: 14, weight: 600 });
  }
  const it = opts.abstract ? " font-style='italic'" : '';
  return `<g stroke='${c}' stroke-width='2' fill='none'><circle cx='${x}' cy='${y - 34}' r='11' fill='#fff'/><line x1='${x}' y1='${y - 23}' x2='${x}' y2='${y + 6}'/><line x1='${x - 17}' y1='${y - 12}' x2='${x + 17}' y2='${y - 12}'/><line x1='${x}' y1='${y + 6}' x2='${x - 13}' y2='${y + 28}'/><line x1='${x}' y1='${y + 6}' x2='${x + 13}' y2='${y + 28}'/></g>` +
    text(x, y + 46, label, { size: 14, weight: 600, italic: !!opts.abstract });
}
function ellipseEdge(u, px, py) {
  const dx = px - u.x, dy = py - u.y;
  const t = 1 / Math.sqrt((dx * dx) / (u.rx * u.rx) + (dy * dy) / (u.ry * u.ry));
  return [u.x + dx * t, u.y + dy * t];
}
function diagram(spec) {
  const { W, H, box, title, actors, ucs, links, rels = [], gens = [] } = spec;
  let s = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${H}' width='${W}' height='${H}'>\n<rect width='100%' height='100%' fill='#ffffff'/>\n`;
  s += `<defs><marker id='open' viewBox='0 0 10 10' refX='10' refY='5' markerWidth='9' markerHeight='9' orient='auto-start-reverse'><path d='M0,0 L10,5 L0,10' fill='none' stroke='#3d4b5c' stroke-width='1.4'/></marker>` +
    `<marker id='tri' viewBox='0 0 12 12' refX='12' refY='6' markerWidth='14' markerHeight='14' orient='auto-start-reverse'><path d='M0,0 L12,6 L0,12 Z' fill='#fff' stroke='#1d1b16' stroke-width='1.2'/></marker></defs>\n`;
  s += `<rect x='${box.x}' y='${box.y}' width='${box.w}' height='${box.h}' rx='10' fill='#fafbf9' stroke='#5f8a6b' stroke-width='2'/>\n`;
  s += text(box.x + 18, box.y + 24, title, { size: 16, weight: 700, anchor: 'start', fill: '#2f5d43' });
  const U = {};
  for (const u of ucs) { U[u.id] = { rx: 150, ry: 34, ...u }; }
  const A = {}; for (const a of actors) A[a.id] = a;
  // association lines first (under the shapes)
  for (const [aid, uid] of links) {
    const a = A[aid], u = U[uid];
    const ax = a.x + (u.x > a.x ? (a.system ? 70 : 22) : (a.system ? -70 : -22)), ay = a.y - (a.system ? 0 : 8);
    // connect to the ellipse's nearest end, so a fan layout never cuts another ellipse
    const ex = u.x > a.x ? u.x - u.rx : u.x + u.rx, ey = u.y;
    s += `<line x1='${ax}' y1='${ay}' x2='${ex.toFixed(1)}' y2='${ey.toFixed(1)}' stroke='#3d4b5c' stroke-width='1.4'/>\n`;
  }
  for (const g of gens) { // generalisation child -> parent
    const c = A[g[0]], p = A[g[1]];
    s += `<line x1='${c.x}' y1='${c.y - 50}' x2='${p.x}' y2='${p.y + 62}' stroke='#1d1b16' stroke-width='1.4' marker-end='url(#tri)'/>\n`;
  }
  for (const r of rels) { // include / extend: from -> to, dashed
    const f = U[r.from], t = U[r.to];
    const [fx, fy] = ellipseEdge(f, t.x, t.y), [tx, ty] = ellipseEdge(t, f.x, f.y);
    s += `<line x1='${fx.toFixed(1)}' y1='${fy.toFixed(1)}' x2='${tx.toFixed(1)}' y2='${ty.toFixed(1)}' stroke='#3d4b5c' stroke-width='1.4' stroke-dasharray='6 4' marker-end='url(#open)'/>\n`;
    const mx = (fx + tx) / 2 + (r.dx || 0), my = (fy + ty) / 2 + (r.dy || 0);
    s += `<rect x='${mx - 38}' y='${my - 10}' width='76' height='20' fill='#fafbf9'/>` + text(mx, my, `«${r.kind}»`, { size: 12, fill: '#3d4b5c' }) + '\n';
  }
  for (const u of Object.values(U)) {
    s += `<ellipse cx='${u.x}' cy='${u.y}' rx='${u.rx}' ry='${u.ry}' fill='#ffffff' stroke='#2f5d43' stroke-width='1.8'/>\n`;
    s += text(u.x, u.y - (u.l2 ? 18 : 9), u.id, { size: 11.5, fill: '#5f8a6b', weight: 700 });
    s += text(u.x, u.y + (u.l2 ? 14 : 8), u.l2 ? u.l.replace(' and ', ' and|').split('|') : u.l, { size: 14, lh: 17 });
  }
  for (const a of actors) s += actor(a.x, a.y, a.l, a) + '\n';
  s += `</svg>\n`;
  return s;
}

// Figure 3: actor hierarchy
function actorsFigure() {
  const W = 940, H = 520;
  let s = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${H}' width='${W}' height='${H}'>\n<rect width='100%' height='100%' fill='#ffffff'/>\n`;
  s += `<defs><marker id='tri' viewBox='0 0 12 12' refX='12' refY='6' markerWidth='14' markerHeight='14' orient='auto-start-reverse'><path d='M0,0 L12,6 L0,12 Z' fill='#fff' stroke='#1d1b16' stroke-width='1.2'/></marker></defs>\n`;
  const P = { user: [380, 90], con: [110, 290], org: [270, 290], pro: [490, 290], adm: [650, 290], ven: [420, 450], fre: [570, 450] };
  const gen = (c, p) => `<line x1='${P[c][0]}' y1='${P[c][1] - 50}' x2='${P[p][0]}' y2='${P[p][1] + 62}' stroke='#1d1b16' stroke-width='1.4' marker-end='url(#tri)'/>\n`;
  s += gen('con', 'user') + gen('org', 'user') + gen('pro', 'user') + gen('adm', 'user');
  // vendor and freelancer: shorter figures
  s += `<line x1='${P.ven[0]}' y1='${P.ven[1] - 48}' x2='${P.pro[0]}' y2='${P.pro[1] + 62}' stroke='#1d1b16' stroke-width='1.4' marker-end='url(#tri)'/>\n`;
  s += `<line x1='${P.fre[0]}' y1='${P.fre[1] - 48}' x2='${P.pro[0]}' y2='${P.pro[1] + 62}' stroke='#1d1b16' stroke-width='1.4' marker-end='url(#tri)'/>\n`;
  s += actor(P.user[0], P.user[1], 'Registered user', { abstract: true });
  s += actor(P.con[0], P.con[1], 'Consumer') + actor(P.org[0], P.org[1], 'Organiser') + actor(P.pro[0], P.pro[1], 'Provider', { abstract: true }) + actor(P.adm[0], P.adm[1], 'Admin');
  s += actor(P.ven[0], P.ven[1], 'Vendor') + actor(P.fre[0], P.fre[1], 'Freelancer');
  s += actor(830, 120, 'PayHere sandbox', { system: true }) + actor(830, 230, 'Notification services', { system: true });
  s += text(830, 300, ['Secondary actors', '(external systems)'], { size: 12.5, fill: '#5b6776' });
  s += text(380, 20, 'Italic = abstract actor (no one signs up as it directly)', { size: 12.5, fill: '#5b6776' });
  s += `</svg>\n`;
  return s;
}

// Figure 4: accounts, community and administration
// Use cases fan out from each actor (x grows with distance in y) so no line cuts an ellipse.
const fanX = (ay, x0, k) => (y) => Math.round(x0 + Math.abs(y - ay) * k);
const fanXr = (ay, x0, k) => (y) => Math.round(x0 - Math.abs(y - ay) * k);
const fa = fanX(260, 470, 0.6);
const figA = diagram({
  W: 1180, H: 800, box: { x: 230, y: 20, w: 720, h: 760 }, title: 'tezera: accounts, community and administration',
  actors: [
    { id: 'user', x: 110, y: 260, l: 'Registered user', abstract: true },
    { id: 'org', x: 100, y: 560, l: 'Organiser' }, { id: 'pro', x: 100, y: 700, l: 'Provider', abstract: true },
    { id: 'adm', x: 1070, y: 600, l: 'Admin' },
  ],
  ucs: [
    { id: 'UC-001', l: 'Register and sign in', x: fa(100), y: 100 },
    { id: 'UC-014', l: 'Join boards and communities', x: fa(180), y: 180, rx: 165 },
    { id: 'UC-015', l: 'Chat and get announcements', x: fa(260), y: 260, rx: 165 },
    { id: 'UC-013', l: 'Leave a review', x: fa(340), y: 340 },
    { id: 'UC-016', l: 'Report a user or content', x: fa(420), y: 420, rx: 160 },
    { id: 'UC-002', l: 'Get verified', x: 520, y: 640 },
    { id: 'UC-017', l: 'Moderate reports and disputes', x: 790, y: 510, rx: 140, ry: 40, l2: true },
  ],
  links: [['user', 'UC-001'], ['user', 'UC-014'], ['user', 'UC-015'], ['user', 'UC-013'], ['user', 'UC-016'],
    ['org', 'UC-002'], ['pro', 'UC-002'], ['adm', 'UC-002'], ['adm', 'UC-017']],
});

// Figure 5: events, discovery and venue maps
const fo = fanX(260, 470, 0.6), fc = fanXr(560, 720, 0.6);
const figB = diagram({
  W: 1180, H: 860, box: { x: 230, y: 20, w: 720, h: 820 }, title: 'tezera: events, discovery and venue maps',
  actors: [
    { id: 'org', x: 110, y: 260, l: 'Organiser' },
    { id: 'con', x: 1070, y: 560, l: 'Consumer' },
    { id: 'ven', x: 1070, y: 760, l: 'Vendor' },
  ],
  ucs: [
    { id: 'UC-003', l: 'Publish and manage an event', x: fo(100), y: 100, rx: 165 },
    { id: 'UC-004', l: 'Promote an event in the feed', x: fo(180), y: 180, rx: 165 },
    { id: 'UC-018', l: 'View the event dashboard', x: fo(260), y: 260 },
    { id: 'UC-011', l: 'Build the venue map', x: fo(340), y: 340 },
    { id: 'UC-005', l: 'Discover and search events', x: fc(480), y: 480, rx: 160 },
    { id: 'UC-006', l: "Mark 'Going' or 'Interested'", x: fc(560), y: 560, rx: 160 },
    { id: 'UC-012', l: 'Find a stall on the venue map', x: fc(640), y: 640, rx: 165 },
    { id: 'UC-020', l: 'List stall items and prices', x: 690, y: 760, rx: 160 },
  ],
  links: [['org', 'UC-003'], ['org', 'UC-004'], ['org', 'UC-018'], ['org', 'UC-011'], ['ven', 'UC-020'],
    ['con', 'UC-005'], ['con', 'UC-006'], ['con', 'UC-012'], ['con', 'UC-004']],
});

// Figure 6: hiring, stalls and test payments
const fh = fanX(330, 470, 0.5);
const figC = diagram({
  W: 1180, H: 780, box: { x: 230, y: 20, w: 720, h: 740 }, title: 'tezera: hiring, stalls and test payments',
  actors: [
    { id: 'org', x: 110, y: 330, l: 'Organiser' },
    { id: 'pro', x: 1070, y: 160, l: 'Provider', abstract: true },
    { id: 'ven', x: 1070, y: 650, l: 'Vendor' },
    { id: 'pay', x: 1070, y: 480, l: 'PayHere sandbox', system: true },
  ],
  ucs: [
    { id: 'UC-007', l: 'Send a direct booking request', x: 640, y: 110, rx: 165 },
    { id: 'UC-008', l: 'Post a job and compare quotes', x: 500, y: 210, rx: 165 },
    { id: 'UC-019', l: 'Confirm a booking with terms', x: 800, y: 370, rx: 145 },
    { id: 'UC-009', l: 'Make a test payment', x: fh(460), y: 460 },
    { id: 'UC-010', l: 'Run stall applications', x: fh(610), y: 610 },
  ],
  links: [['org', 'UC-007'], ['org', 'UC-008'], ['org', 'UC-010'], ['org', 'UC-009'],
    ['pro', 'UC-007'], ['pro', 'UC-008'], ['ven', 'UC-010'], ['ven', 'UC-009'], ['pay', 'UC-009']],
  rels: [
    { from: 'UC-007', to: 'UC-019', kind: 'include', dx: 56, dy: -20 },
    { from: 'UC-008', to: 'UC-019', kind: 'include', dx: -30, dy: 14 },
    { from: 'UC-009', to: 'UC-019', kind: 'extend', dx: 46, dy: 0 },
  ],
});

const files = {
  'fig-onion-model.svg': onion(),
  'fig-actors.svg': actorsFigure(),
  'fig-uc-accounts-community-admin.svg': figA,
  'fig-uc-events-maps.svg': figB,
  'fig-uc-hiring-stalls-payments.svg': figC,
};
for (const [f, svg] of Object.entries(files)) fs.writeFileSync(path.join(OUT, f), svg);
console.log('wrote', Object.keys(files).join(', '));
