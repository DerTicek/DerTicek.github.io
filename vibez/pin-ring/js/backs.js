// VIBEZ · Paper Studio · the prints' backs
//
// Each print is a card from one deck: the back is printed in a deep tone from its own film's world, with a pattern
// drawn from that film (the clouds of the flight, the stay's channel-tufted headboard and coral blanket, the table's
// lace, the venue's art deco fanlight, the favourites' map, the friends' city blocks, the ticket's guilloche, the
// coins), a fine double frame, and in the middle a medallion with the VIBEZ pin foil-stamped in pearl with its mint
// arc and dot, the film's line running round it like the legend on a coin.
//
// Two textures: the art (one per print) and one shared map for the foil (r: pearl foil, g: mint, b: the emboss's
// height), so the pin and the rules catch the studio's light as the prints move (the card shader in ring.js).
//
// The backs are seen lying down (the deck, the deal, the ring lying down as the page scrolls), mostly from the print's
// top edge, so the art is drawn the right way up for that view (turned half round on the card).

export const PIN_D = ['M164.413 80.844C164.413 51.171 142.612 15.1393 109.911 3.63344C107.792 2.72508 105.672 2.11951 103.553 1.51393C98.1028 0.302787 93.8638 0 93.8638 0V23.0118L97.4972 23.9202C101.131 24.8285 106.884 27.2508 108.7 28.1592C128.684 38.1511 141.704 58.4378 141.704 80.844C141.704 86.2942 140.796 91.1388 139.585 95.9834C138.071 102.039 141.704 108.398 148.063 110.214C148.971 110.517 149.879 110.517 150.788 110.517C155.935 110.517 160.78 107.187 161.991 102.039C163.505 95.075 164.413 88.1109 164.413 80.844Z',
  'M125.959 126.565L69.6408 242.229H95.0749L151.696 126.565H125.959Z',
  'M71.1548 192.27L39.0594 126.565H13.3225L50.2625 202.564C52.9876 208.014 60.2544 210.437 65.7046 207.712C71.7603 204.684 74.1826 198.325 71.1548 192.27Z'];
export const MINT_D = ['M25.1313 95.9834C26.6452 102.039 23.0118 108.398 16.6533 110.214C15.7449 110.517 14.8365 110.517 13.9282 110.517C8.78081 110.517 3.93623 107.187 2.72508 102.039C0.90836 95.075 0 88.1109 0 80.844C0 46.0236 22.1034 15.1393 54.8044 3.63344C56.9239 2.72508 59.0434 2.11951 61.1629 1.51393C67.5214 5.96046e-07 73.88 3.63344 75.3939 9.99196C77.2106 16.0477 73.2744 22.4062 67.2187 23.9202C65.7047 24.5257 64.1908 24.8285 62.6768 25.4341C39.0595 33.6093 23.0118 56.0155 23.0118 80.844C23.0118 86.2942 23.9201 91.1388 25.1313 95.9834Z',
  'M82.0552 97.8001C72.9716 97.8001 65.0991 90.2304 65.0991 80.844C65.0991 71.1549 72.9716 63.2824 82.0552 63.2824C91.7444 63.2824 99.6168 71.4577 99.6168 80.844C99.6168 90.2304 91.7444 97.8001 82.0552 97.8001Z'];
// the wordmark's letters after the pin (assets/brand/wordmark-white.svg): i b e z
const WORD = {
  fill: ["M512.315 207.712L565 126.565H537.446L462.961 242.229H562.275V218.915H518.674C512.618 218.915 508.984 212.556 512.315 207.712Z", "M472.65 149.879C472.65 149.879 472.347 149.879 500.506 149.879C506.865 149.577 512.315 144.429 512.315 138.071C512.315 131.712 506.865 126.565 500.506 126.565H472.65C466.291 126.565 461.144 131.712 461.144 138.071C461.144 144.429 466.291 149.577 472.65 149.879Z", "M171.377 126.565V242.229H194.692V126.565H171.377Z"],
  eo: ["M398.77 125.959C366.372 125.959 343.966 152.907 343.966 185.305C343.966 219.823 367.886 244.349 399.981 244.349C423.599 244.349 442.068 230.723 449.941 208.923H425.415C419.965 217.401 410.579 221.337 399.981 221.337C383.328 221.337 370.611 209.831 367.886 194.086H451.152C451.758 190.453 451.758 188.031 451.758 184.397C451.758 152.907 431.168 125.959 398.77 125.959Z M427.535 173.8H368.189C370.611 158.66 383.025 148.365 398.77 148.365C414.515 148.365 424.81 158.66 427.535 173.8Z", "M275.839 125.959C262.213 125.959 248.891 130.804 241.926 139.585V80.844H218.612V242.229H241.926V231.632C249.193 240.11 261.608 244.349 275.839 244.349C310.053 244.349 329.432 216.795 329.432 185.608C329.432 154.421 310.053 125.959 275.839 125.959Z M274.022 221.337C258.277 221.337 241.018 209.831 241.018 185.608C241.018 161.385 258.277 148.365 274.022 148.365C293.097 148.365 306.117 166.23 306.117 185.608C306.117 204.987 293.097 221.337 274.022 221.337Z"],
};

export const BACK_W = 468, BACK_H = 832;   // 9:16, the print's shape
const U = 900, V = 1600;                     // drawn in these units
const CX = U / 2, CY = V / 2, MR = 236;      // the medallion
const PEARL = '#F7F2E7', MINT = '#00FFB2';

// each film's back: its ground (deep, from the film's world), the ink its pattern and rules are printed in, the pattern
const LOOKS = {
  flight:     { ground: '#165E69', accent: '#D5EEEA', motif: clouds },     // the tail's teal; clouds and the route
  stay:       { ground: '#0B4448', accent: '#EFA48C', motif: tufting, open: true },   // (the blanket runs on into the medallion)    // the velvet headboard, the coral blanket
  table:      { ground: '#70303A', accent: '#F5C7BF', motif: lace },       // rosé; the tablecloth's lace, the plates
  venues:     { ground: '#30261A', accent: '#DDB872', motif: deco },       // the brass fanlight over the door, at night
  favourites: { ground: '#1D5A4E', accent: '#B4E4D6', motif: map },        // the map, sea glass
  friends:    { ground: '#15303E', accent: '#AAD2CC', motif: blocks },     // the city at dusk, friends nearby
  ticket:     { ground: '#7A4129', accent: '#F7CFB4', motif: guilloche },  // a ticket's security print
  points:     { ground: '#A64F3C', accent: '#FFDDC6', motif: coins },      // the coins' world
};

// ---------- helpers ----------
const rgbOf = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
const rgba = (hex, a) => `rgba(${rgbOf(hex).join(',')},${a})`;
const shade = (hex, k) => '#' + rgbOf(hex).map((v) => Math.round(Math.max(0, Math.min(255, k < 0 ? v * (1 + k) : v + (255 - v) * k))).toString(16).padStart(2, '0')).join('');
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function rrect(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
const FRAME = { x: 40, y: 40, w: U - 80, h: V - 80, r: 34 };     // the outer rule
const INNER = { x: 58, y: 58, w: U - 116, h: V - 116, r: 22 };   // the inner rule; the pattern stays inside it

function surface() {
  const c = document.createElement('canvas'); c.width = BACK_W; c.height = BACK_H;
  const g = c.getContext('2d');
  // drawn the right way up as seen from the print's top edge: turned half round
  g.translate(BACK_W, BACK_H); g.rotate(Math.PI); g.scale(BACK_W / U, BACK_H / V);
  return [c, g];
}
function pinPaths() { return { body: PIN_D.map((d) => new Path2D(d)), mint: MINT_D.map((d) => new Path2D(d)) }; }
// the pin, centred on (x, y), h tall (its paths are 164.4 x 242.2)
function atPin(g, x, y, h, fn) { const s = h / 242.229; g.save(); g.translate(x - 82.2 * s, y - 121.1 * s); g.scale(s, s); fn(s); g.restore(); }
function wordmark(g, x, y, h, body, mint, P) {   // the whole wordmark, centred on (x, y), h tall (565 x 244.3)
  const s = h / 244.35; g.save(); g.translate(x - 282.5 * s, y - 122.2 * s); g.scale(s, s);
  g.fillStyle = body; P.body.forEach((p) => g.fill(p)); WORD.fill.forEach((d) => g.fill(new Path2D(d))); WORD.eo.forEach((d) => g.fill(new Path2D(d), 'evenodd'));
  g.fillStyle = mint; P.mint.forEach((p) => g.fill(p));
  g.restore();
}
// text round a circle, reading clockwise over the top: two or three copies of the line, spaced out to close it exactly
function ringText(g, text, r, size, color) {
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
  const font = (px) => `500 ${px}px "Red Hat Mono", ui-monospace, monospace`;
  const unit = text + '  ·  ', circ = Math.PI * 2 * r;
  g.font = font(size);
  const w1 = g.measureText(unit).width, k = Math.max(2, Math.round(circ * 0.88 / w1));
  const px = Math.max(15, Math.min(26, size * circ * 0.88 / (k * w1)));
  g.font = font(px);
  const chars = [...unit.repeat(k)], ws = chars.map((ch) => g.measureText(ch).width);
  const track = (circ - ws.reduce((a, b) => a + b, 0)) / chars.length;
  const n = [...text].length, firstW = ws.slice(0, n).reduce((a, b) => a + b, 0) + track * n;
  let a = -Math.PI / 2 - firstW / 2 / r;   // the first copy centred over the top
  chars.forEach((ch, j) => {
    const w = ws[j] + track, mid = a + w / 2 / r;
    g.save(); g.translate(CX + Math.cos(mid) * r, CY + Math.sin(mid) * r); g.rotate(mid + Math.PI / 2); g.fillText(ch, 0, 0); g.restore();
    a += w / r;
  });
  g.restore();
}
function clipInner(g) { rrect(g, INNER.x + 6, INNER.y + 6, INNER.w - 12, INNER.h - 12, INNER.r - 4); g.clip(); }

// ---------- the patterns (inside the inner rule; the medallion covers the middle) ----------
function clouds(g, L, R) {
  const ink = L.accent;
  // cloud banks: puffs on a flat base, outlined as one shape
  const cloud = (x, y, w) => {
    const p = new Path2D(), n = 3 + Math.floor(R() * 3);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, cx = x + (t - 0.5) * w, rr = w * (0.17 + 0.16 * Math.sin(t * Math.PI)) * (0.85 + R() * 0.3);
      p.moveTo(cx + rr, y - rr * 0.55); p.arc(cx, y - rr * 0.55, rr, 0, Math.PI * 2);
    }
    p.rect(x - w * 0.5, y - w * 0.12, w, w * 0.12);
    return p;
  };
  const rows = [170, 330, 500, 1100, 1270, 1440];
  rows.forEach((y, k) => {
    for (let x = (k % 2 ? 90 : 210) + R() * 40; x < U + 80; x += 250 + R() * 80) {
      const w = 150 + R() * 90, p = cloud(x, y + (R() - 0.5) * 30, w);
      g.lineWidth = 5; g.strokeStyle = rgba(ink, 0.34); g.stroke(p);
      g.fillStyle = L.ground; g.fill(p);
      g.fillStyle = rgba(ink, 0.13); g.fill(p);
      g.lineWidth = 2; g.strokeStyle = rgba(ink, 0.1);   // a soft inner line under each bank
      g.beginPath(); g.moveTo(x - w * 0.36, y - w * 0.035); g.lineTo(x + w * 0.36, y - w * 0.035); g.stroke();
    }
  });
  // the route: a dashed great circle from corner to corner, a little plane on it
  g.setLineDash([16, 14]); g.lineWidth = 3.5; g.strokeStyle = rgba(ink, 0.55);
  g.beginPath(); g.moveTo(120, 1380); g.quadraticCurveTo(-60, 520, 760, 230); g.stroke();
  g.beginPath(); g.moveTo(800, 1450); g.quadraticCurveTo(980, 1000, 520, 760); g.stroke();
  g.setLineDash([]);
  [[120, 1380], [760, 230], [800, 1450]].forEach(([x, y]) => { g.fillStyle = rgba(ink, 0.75); g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.strokeStyle = rgba(ink, 0.4); g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 19, 0, 7); g.stroke(); });
  plane(g, 352, 412, -0.62, 46, rgba(ink, 0.85));
}
function plane(g, x, y, ang, s, color) {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(s / 100, s / 100); g.fillStyle = color;
  g.beginPath();
  g.moveTo(52, 0); g.quadraticCurveTo(50, -6, 40, -6); g.lineTo(10, -6); g.lineTo(-14, -46); g.lineTo(-26, -46); g.lineTo(-10, -6);
  g.lineTo(-34, -6); g.lineTo(-44, -20); g.lineTo(-52, -20); g.lineTo(-46, 0); g.lineTo(-52, 20); g.lineTo(-44, 20); g.lineTo(-34, 6);
  g.lineTo(-10, 6); g.lineTo(-26, 46); g.lineTo(-14, 46); g.lineTo(10, 6); g.lineTo(40, 6); g.quadraticCurveTo(50, 6, 52, 0);
  g.fill(); g.restore();
}
function tufting(g, L) {
  const ink = '#8CC7C1', w = 74;
  // channels like the headboard: each a soft round cushion with a seam
  for (let x = INNER.x - 10; x < INNER.x + INNER.w + 10; x += w) {
    const gr = g.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, rgba('#000000', 0.16)); gr.addColorStop(0.18, rgba(ink, 0.02)); gr.addColorStop(0.5, rgba(ink, 0.15)); gr.addColorStop(0.82, rgba(ink, 0.02)); gr.addColorStop(1, rgba('#000000', 0.16));
    g.fillStyle = gr; g.fillRect(x, 0, w, V);
    g.strokeStyle = rgba(ink, 0.3); g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, V); g.stroke();
  }
  // the coral blanket across the middle: a band with fine weave lines, under the medallion
  const y0 = CY - 112, y1 = CY + 112;
  g.fillStyle = rgba(L.accent, 0.92); g.fillRect(0, y0, U, y1 - y0);
  g.fillStyle = rgba('#7A2E22', 0.22); g.fillRect(0, y1 - 22, U, 22); g.fillRect(0, y0, U, 8);
  g.strokeStyle = rgba('#FFFFFF', 0.16); g.lineWidth = 2;
  for (let y = y0 + 18; y < y1 - 26; y += 13) { g.beginPath(); g.moveTo(0, y); g.lineTo(U, y); g.stroke(); }
  g.fillStyle = rgba(L.accent, 0.95); g.fillRect(0, y1 + 10, U, 6); g.fillRect(0, y0 - 16, U, 6);
}
function lace(g, L) {
  const ink = L.accent, r = 44;
  // fish-scale lace, a little dot in each scale
  g.lineWidth = 3;
  for (let row = 0, y = INNER.y; y < V; row++, y += r) {
    for (let x = INNER.x + (row % 2 ? r : 0); x < U + r; x += r * 2) {
      g.strokeStyle = rgba(ink, 0.26); g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.stroke();
      g.strokeStyle = rgba(ink, 0.12); g.beginPath(); g.arc(x, y, r * 0.62, Math.PI * 1.1, -Math.PI * 0.1); g.stroke();
      g.fillStyle = rgba(ink, 0.3); g.beginPath(); g.arc(x, y - r * 0.32, 4, 0, 7); g.fill();
    }
  }
  // the plates: rims round the medallion
  [[292, 0.5, 4], [318, 0.3, 2.5], [350, 0.18, 2]].forEach(([rr, a, lw]) => { g.strokeStyle = rgba(ink, a); g.lineWidth = lw; g.beginPath(); g.arc(CX, CY, rr, 0, 7); g.stroke(); });
  g.fillStyle = L.ground; g.beginPath(); g.arc(CX, CY, 286, 0, 7); g.fill();
}
function deco(g, L) {
  const ink = L.accent;
  // the fanlight: rays from the medallion, wide and thin in turn
  const n = 56;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    if (k % 2 === 0) {
      g.fillStyle = rgba(ink, 0.075); g.beginPath(); g.moveTo(CX, CY);
      g.arc(CX, CY, 1400, a - 0.022, a + 0.022); g.closePath(); g.fill();
    } else {
      g.strokeStyle = rgba(ink, 0.28); g.lineWidth = 2; g.beginPath(); g.moveTo(CX + Math.cos(a) * 300, CY + Math.sin(a) * 300); g.lineTo(CX + Math.cos(a) * 1400, CY + Math.sin(a) * 1400); g.stroke();
    }
  }
  // the doorway: a tall arch round the medallion, in two lines, with steps at its foot and over its top
  const arch = (w, top, bottom) => { g.beginPath(); g.moveTo(CX - w, bottom); g.lineTo(CX - w, top + w); g.arc(CX, top + w, w, Math.PI, 0); g.lineTo(CX + w, bottom); };
  g.fillStyle = L.ground; arch(318, 250, 1236); g.fill();
  g.strokeStyle = rgba(ink, 0.85); g.lineWidth = 5; arch(318, 250, 1236); g.stroke();
  g.strokeStyle = rgba(ink, 0.45); g.lineWidth = 2.5; arch(298, 270, 1236); g.stroke();
  // fan inside the arch's head
  for (let k = 1; k < 12; k++) { const a = Math.PI + (k / 12) * Math.PI; g.strokeStyle = rgba(ink, 0.3); g.lineWidth = 2; g.beginPath(); g.moveTo(CX + Math.cos(a) * 60, 568 + Math.sin(a) * 60); g.lineTo(CX + Math.cos(a) * 290, 568 + Math.sin(a) * 290); g.stroke(); }
  g.strokeStyle = rgba(ink, 0.5); g.lineWidth = 2.5; g.beginPath(); g.arc(CX, 568, 60, Math.PI, 0); g.stroke();
  [0, 1, 2].forEach((k) => { g.strokeStyle = rgba(ink, 0.6 - k * 0.15); g.lineWidth = 3; g.strokeRect(CX - 340 - k * 26, 1236 + k * 20, 680 + k * 52, 20); });
  // the red carpet up to the door
  g.fillStyle = rgba('#C8604C', 0.7); g.beginPath(); g.moveTo(CX - 84, 1236); g.lineTo(CX + 84, 1236); g.lineTo(CX + 120, 1330); g.lineTo(CX - 120, 1330); g.closePath(); g.fill();
}
function map(g, L, R) {
  const ink = L.accent;
  g.save(); g.translate(CX, CY); g.rotate(-0.33);
  // the sea along one side, its shore in two lines
  const shore = (off) => { g.beginPath(); g.moveTo(-900, 380 + off); for (let x = -900; x <= 900; x += 30) g.lineTo(x, 380 + off + Math.sin(x * 0.006) * 90 + Math.sin(x * 0.017) * 26); };
  shore(0); g.lineTo(900, 1400); g.lineTo(-900, 1400); g.closePath(); g.fillStyle = rgba(ink, 0.14); g.fill();
  shore(0); g.strokeStyle = rgba(ink, 0.55); g.lineWidth = 3.5; g.stroke();
  shore(26); g.strokeStyle = rgba(ink, 0.22); g.lineWidth = 2; g.stroke();
  shore(54); g.strokeStyle = rgba(ink, 0.12); g.stroke();
  // streets: a grid, main roads heavier, a few blocks filled in
  for (let k = -12; k <= 12; k++) {
    const main = k % 3 === 0;
    g.strokeStyle = rgba(ink, main ? 0.34 : 0.14); g.lineWidth = main ? 5 : 2;
    g.beginPath(); g.moveTo(k * 70, -1100); g.lineTo(k * 70, 380 + Math.sin(k * 70 * 0.006) * 90); g.stroke();
    g.beginPath(); g.moveTo(-1000, k * 70); g.lineTo(1000, k * 70); if (k * 70 < 300) g.stroke();
  }
  for (let n = 0; n < 26; n++) { const i = Math.floor(R() * 24) - 12, j = Math.floor(R() * 16) - 12; g.fillStyle = rgba(ink, 0.08 + R() * 0.08); g.fillRect(i * 70 + 6, j * 70 + 6, 58, 58); }
  // a route between two pins, dashed
  g.setLineDash([12, 10]); g.strokeStyle = rgba(ink, 0.7); g.lineWidth = 4;
  g.beginPath(); g.moveTo(-280, -560); g.lineTo(-280, -350); g.lineTo(-70, -350); g.lineTo(-70, -280); g.stroke();
  g.beginPath(); g.moveTo(210, 280); g.lineTo(350, 280); g.lineTo(350, 70); g.stroke();
  g.setLineDash([]);
  g.restore();
  // pins: the places the favourites mark
  const P = pinPaths();
  [[170, 330], [700, 300], [620, 1150], [200, 1060], [740, 1250], [330, 1290]].forEach(([x, y], k) => atPin(g, x, y, 54 + (k % 3) * 8, () => { g.fillStyle = rgba(ink, 0.8); P.body.forEach((p) => g.fill(p)); P.mint.forEach((p) => g.fill(p)); }));
}
function blocks(g, L, R) {
  const ink = L.accent, s = 116, gap = 30;
  // city blocks seen from above; some with buildings in them
  for (let y = INNER.y - 40; y < V; y += s + gap) for (let x = INNER.x - 50; x < U; x += s + gap) {
    g.fillStyle = rgba(ink, 0.07); rrect(g, x, y, s, s, 10); g.fill();
    g.strokeStyle = rgba(ink, 0.2); g.lineWidth = 2; g.stroke();
    const m = Math.floor(R() * 4);
    for (let k = 0; k < m; k++) { const bw = 26 + R() * 30, bh = 26 + R() * 30; g.fillStyle = rgba(ink, 0.1 + R() * 0.1); g.fillRect(x + 8 + R() * (s - bw - 16), y + 8 + R() * (s - bh - 16), bw, bh); }
  }
  // friends converge: dashed routes along the streets to the middle
  g.setLineDash([10, 10]); g.lineWidth = 4; g.strokeStyle = rgba(ink, 0.6);
  const st = (k) => INNER.x - 50 + k * (s + gap) - gap / 2;
  [[[st(1), 1500], [st(1), st(7)], [st(3), st(7)]], [[860, st(2)], [st(5), st(2)], [st(5), st(4)]], [[60, st(4)], [st(2), st(4)]], [[st(5), 1530], [st(5), st(7)]]].forEach((pts) => {
    g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  });
  g.setLineDash([]);
  // people: little round heads in the films' colours, in twos and threes
  const cols = ['#EE9A82', '#E9BE6C', '#86CFC6', '#F4EEE2'];
  [[st(1), 1180], [st(1) + 26, 1196], [st(5), 410], [st(5) - 24, 432], [st(5) + 22, 438], [120, st(4)], [st(3) - 20, st(7)], [st(3) + 10, st(7) + 22], [700, st(2)], [st(5) + 6, 1300]].forEach(([x, y], k) => {
    g.fillStyle = rgba('#000000', 0.25); g.beginPath(); g.arc(x + 3, y + 4, 13, 0, 7); g.fill();
    g.fillStyle = cols[k % cols.length]; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill();
  });
}
function guilloche(g, L) {
  const ink = L.accent;
  // the rosette round the medallion: interlaced waves
  for (let k = 0; k < 14; k++) {
    g.strokeStyle = rgba(ink, k % 2 ? 0.16 : 0.3); g.lineWidth = 2;
    g.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.01) {
      const r = 318 + 52 * Math.sin(18 * a + k * 0.45) + 14 * Math.sin(5 * a - k * 0.3);
      const x = CX + Math.cos(a) * r, y = CY + Math.sin(a) * r * 1.08;
      a ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
  // the bands top and bottom: wave lines, like a banknote
  [[INNER.y + 60, 1], [V - INNER.y - 60, -1]].forEach(([y0]) => {
    for (let k = 0; k < 9; k++) {
      g.strokeStyle = rgba(ink, 0.22); g.lineWidth = 1.8; g.beginPath();
      for (let x = INNER.x; x <= INNER.x + INNER.w; x += 4) { const y = y0 + (k - 4) * 9 + 18 * Math.sin(x * 0.034 + k * 0.5) * Math.cos(x * 0.006); x === INNER.x ? g.moveTo(x, y) : g.lineTo(x, y); }
      g.stroke();
    }
  });
  // the stub's perforation and its notches
  [470, 1130].forEach((y) => {
    g.fillStyle = rgba(ink, 0.55); for (let x = INNER.x + 30; x < INNER.x + INNER.w - 20; x += 22) { g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
    g.fillStyle = rgba('#000000', 0.22); [0, U].forEach((x) => { g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); });
  });
  // a barcode in the lower band
  let x = CX - 170; const R = rng(77);
  while (x < CX + 170) { const w = 2 + Math.floor(R() * 4) * 2; g.fillStyle = rgba(ink, 0.6); g.fillRect(x, 1210, w, 62); x += w + 3 + Math.floor(R() * 3) * 3; }
}
function coins(g, L, R) {
  const ink = L.accent;
  const coin = (x, y, r, a) => {
    g.fillStyle = rgba(ink, 0.1 * a); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.strokeStyle = rgba(ink, 0.36 * a); g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
    g.strokeStyle = rgba(ink, 0.24 * a); g.lineWidth = 2; g.beginPath(); g.arc(x, y, r * 0.74, 0, 7); g.stroke();
    g.lineWidth = 1.6; g.strokeStyle = rgba(ink, 0.26 * a);
    for (let k = 0; k < 40; k++) { const t = (k / 40) * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(t) * r * 0.8, y + Math.sin(t) * r * 0.8); g.lineTo(x + Math.cos(t) * r * 0.94, y + Math.sin(t) * r * 0.94); g.stroke(); }
    // a little pin struck in the middle
    atPin(g, x, y, r * 0.8, () => { g.fillStyle = rgba(ink, 0.34 * a); PINS.body.forEach((p) => g.fill(p)); PINS.mint.forEach((p) => g.fill(p)); });
  };
  const PINS = pinPaths();
  for (let row = 0, y = INNER.y + 40; y < V; row++, y += 128) for (let x = INNER.x + (row % 2 ? 0 : 74) + 10; x < U; x += 148) coin(x + (R() - 0.5) * 20, y + (R() - 0.5) * 16, 52 + R() * 10, 0.7 + R() * 0.5);
}

// ---------- the back ----------
function frame(g, color, lineK = 1) {
  g.strokeStyle = color; g.lineWidth = 5 * lineK; rrect(g, FRAME.x, FRAME.y, FRAME.w, FRAME.h, FRAME.r); g.stroke();
  g.lineWidth = 2.2 * lineK; rrect(g, INNER.x, INNER.y, INNER.w, INNER.h, INNER.r); g.stroke();
  // corners: a dot and a quarter ring
  [[FRAME.x + 62, FRAME.y + 62, 0], [U - FRAME.x - 62, FRAME.y + 62, 1], [U - FRAME.x - 62, V - FRAME.y - 62, 2], [FRAME.x + 62, V - FRAME.y - 62, 3]].forEach(([x, y, q]) => {
    g.fillStyle = color; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
    g.lineWidth = 2.2 * lineK; g.beginPath(); g.arc(x, y, 22, q * Math.PI / 2 + Math.PI, q * Math.PI / 2 + Math.PI * 1.5); g.stroke();
  });
}
function medallionRings(g, color, lineK = 1) {
  g.strokeStyle = color;
  g.lineWidth = 5 * lineK; g.beginPath(); g.arc(CX, CY, MR, 0, 7); g.stroke();
  g.lineWidth = 2.2 * lineK; g.beginPath(); g.arc(CX, CY, MR - 16, 0, 7); g.stroke();
  g.lineWidth = 2.2 * lineK; g.beginPath(); g.arc(CX, CY, MR - 64, 0, 7); g.stroke();
}
const PIN_H = 236, PIN_Y = CY + 4;
const WORD_H = 52, WORD_Y = 158;

export function paintBack(id, n, total, title, line) {
  const L = LOOKS[id] || LOOKS.flight;
  const R = rng(n * 977 + 13);
  const [c, g] = surface();
  // the ground: the deep tone, lifted a little in the middle
  const ground = (gg) => {
    const gr = gg.createRadialGradient(CX, CY, 60, CX, CY, 1000);
    gr.addColorStop(0, shade(L.ground, 0.1)); gr.addColorStop(1, shade(L.ground, -0.12));
    gg.fillStyle = gr; gg.fillRect(0, 0, U, V);
  };
  ground(g);
  // the pattern
  g.save(); clipInner(g); L.motif(g, L, R); g.restore();
  // a hush: the bare ground again, softly, round the medallion and under the wordmark and the title
  const [hc, hg] = surface(), [mc, mg] = surface();
  ground(hg);
  const band = (y0, y1, a) => {
    const gr = mg.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, `rgba(0,0,0,0)`); gr.addColorStop(0.32, `rgba(0,0,0,${a})`); gr.addColorStop(0.68, `rgba(0,0,0,${a})`); gr.addColorStop(1, `rgba(0,0,0,0)`);
    mg.fillStyle = gr; mg.fillRect(0, y0, U, y1 - y0);
  };
  band(86, 232, 0.9); band(V - 300, V - 92, 0.9);
  if (!L.open) {
    const gr = mg.createRadialGradient(CX, CY, MR, CX, CY, MR + 90);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    mg.fillStyle = gr; mg.beginPath(); mg.arc(CX, CY, MR + 90, 0, 7); mg.fill();
  }
  hg.setTransform(1, 0, 0, 1, 0, 0); hg.globalCompositeOperation = 'destination-in'; hg.drawImage(mc, 0, 0);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(hc, 0, 0); g.restore();
  // a fine grain, like ink on paper
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  for (let k = 0; k < 2600; k++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; g.fillRect(R() * BACK_W, R() * BACK_H, 1, 1); }
  g.restore();
  // the medallion: a deeper disc, its rings, the film's line round it, ping rings, the pin
  const md = g.createRadialGradient(CX - 60, CY - 80, 20, CX, CY, MR);
  md.addColorStop(0, shade(L.ground, 0.06)); md.addColorStop(1, shade(L.ground, -0.22));
  g.fillStyle = md; g.beginPath(); g.arc(CX, CY, MR, 0, 7); g.fill();
  ringText(g, line.replace(/\.$/, '').toUpperCase(), MR - 40, 20, rgba(L.accent, 0.9));
  [128, 150].forEach((r, k) => { g.strokeStyle = rgba(MINT, k ? 0.12 : 0.2); g.lineWidth = 2; g.beginPath(); g.arc(CX, CY - 26, r, 0, 7); g.stroke(); });
  medallionRings(g, rgba(L.accent, 0.95));
  frame(g, rgba(L.accent, 0.9));
  const P = pinPaths();
  // the pin: a soft shadow under it, a mint glow round its dot, then the foil
  atPin(g, CX, PIN_Y, PIN_H, (s) => {
    g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 14; g.shadowOffsetX = -3; g.shadowOffsetY = -5;   // (canvas px: the art is turned half round)
    g.fillStyle = PEARL; P.body.forEach((p) => g.fill(p)); g.restore();
    const glow = g.createRadialGradient(82, 81, 4, 82, 81, 120);
    glow.addColorStop(0, rgba(MINT, 0.42)); glow.addColorStop(0.35, rgba(MINT, 0.12)); glow.addColorStop(1, rgba(MINT, 0));
    g.fillStyle = glow; g.beginPath(); g.arc(82, 81, 120, 0, 7); g.fill();
    g.fillStyle = PEARL; P.body.forEach((p) => g.fill(p));
    g.fillStyle = MINT; P.mint.forEach((p) => g.fill(p));
  });
  // the wordmark at the head, the print's number and title at the foot
  wordmark(g, CX, WORD_Y, WORD_H, PEARL, MINT, P);
  g.fillStyle = rgba(L.accent, 0.95); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = '500 50px "Red Hat Display", system-ui, sans-serif';
  if (g.letterSpacing !== undefined) g.letterSpacing = '-0.5px';
  g.fillText(title, CX, V - 190);
  g.font = '500 23px "Red Hat Mono", ui-monospace, monospace';
  if (g.letterSpacing !== undefined) g.letterSpacing = '5px';
  g.fillStyle = rgba(L.accent, 0.7);
  g.fillText(`${String(n + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, CX + 2.5, V - 132);
  if (g.letterSpacing !== undefined) g.letterSpacing = '0px';
  return c;
}

// the shared foil map: r pearl foil, g mint, b height (the pin and the wordmark stand proud; the rules a little)
export function paintBackFx() {
  const [c, g] = surface();
  g.fillStyle = '#000'; g.fillRect(0, 0, U, V);
  g.globalCompositeOperation = 'lighter';
  const P = pinPaths();
  frame(g, 'rgb(255,0,90)', 1.25); medallionRings(g, 'rgb(255,0,110)', 1.25);
  atPin(g, CX, PIN_Y, PIN_H, () => { g.fillStyle = 'rgb(255,0,255)'; P.body.forEach((p) => g.fill(p)); g.fillStyle = 'rgb(0,255,255)'; P.mint.forEach((p) => g.fill(p)); });
  wordmark(g, CX, WORD_Y, WORD_H, 'rgb(255,0,200)', 'rgb(0,255,200)', P);
  g.globalCompositeOperation = 'source-over';
  return c;
}
