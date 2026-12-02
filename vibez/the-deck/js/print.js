// Printed graphics: barcodes, a QR-like placeholder, the pin mark.

function rng(seed) {
  let x = (seed * 7919 + 17) % 233280;
  return () => (x = (x * 9301 + 49297) % 233280) / 233280;
}

export function barcode(seed = 1, bars = 50, h = 40) {
  const r = rng(seed);
  let out = '', X = 0;
  for (let i = 0; i < bars; i++) {
    const w = 1 + Math.floor(r() * 3.4);
    if (i % 2 === 0) out += `<rect x="${X}" width="${w}" height="${h}"/>`;
    X += i % 2 ? Math.max(1, w - 1) : w;
  }
  return `<svg class="barcode" viewBox="0 0 ${X} ${h}" preserveAspectRatio="none" aria-hidden="true">${out}</svg>`;
}

// not a real code: three finder squares and seeded modules, labelled as a placeholder in the page
export function qr(n = 29, seed = 11) {
  const r = rng(seed);
  const on = Array.from({ length: n }, () => Array(n).fill(0));
  const finder = (x, y) => { for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) on[y + j][x + i] = (i === 0 || i === 6 || j === 0 || j === 6 || (i > 1 && i < 5 && j > 1 && j < 5)) ? 1 : 2; };
  finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
  let rects = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const inF = (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
    if (on[y][x] === 1 || (!inF && r() > .52)) rects += `<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`;
  }
  return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" fill="#0B3F44" aria-hidden="true">${rects}</svg>`;
}

const P_INK = ['M164.413 80.844C164.413 51.171 142.612 15.1393 109.911 3.63344C107.792 2.72508 105.672 2.11951 103.553 1.51393C98.1028 0.302787 93.8638 0 93.8638 0V23.0118L97.4972 23.9202C101.131 24.8285 106.884 27.2508 108.7 28.1592C128.684 38.1511 141.704 58.4378 141.704 80.844C141.704 86.2942 140.796 91.1388 139.585 95.9834C138.071 102.039 141.704 108.398 148.063 110.214C148.971 110.517 149.879 110.517 150.788 110.517C155.935 110.517 160.78 107.187 161.991 102.039C163.505 95.075 164.413 88.1109 164.413 80.844Z',
  'M125.959 126.565L69.6408 242.229H95.0749L151.696 126.565H125.959Z',
  'M71.1548 192.27L39.0594 126.565H13.3225L50.2625 202.564C52.9876 208.014 60.2544 210.437 65.7046 207.712C71.7603 204.684 74.1826 198.325 71.1548 192.27Z'];
const P_ARC = 'M25.1313 95.9834C26.6452 102.039 23.0118 108.398 16.6533 110.214C15.7449 110.517 14.8365 110.517 13.9282 110.517C8.78081 110.517 3.93623 107.187 2.72508 102.039C0.90836 95.075 0 88.1109 0 80.844C0 46.0236 22.1034 15.1393 54.8044 3.63344C56.9239 2.72508 59.0434 2.11951 61.1629 1.51393C67.5214 5.96046e-07 73.88 3.63344 75.3939 9.99196C77.2106 16.0477 73.2744 22.4062 67.2187 23.9202C65.7047 24.5257 64.1908 24.8285 62.6768 25.4341C39.0595 33.6093 23.0118 56.0155 23.0118 80.844C23.0118 86.2942 23.9201 91.1388 25.1313 95.9834Z';
const P_DOT = 'M82.0552 97.8001C72.9716 97.8001 65.0991 90.2304 65.0991 80.844C65.0991 71.1549 72.9716 63.2824 82.0552 63.2824C91.7444 63.2824 99.6168 71.4577 99.6168 80.844C99.6168 90.2304 91.7444 97.8001 82.0552 97.8001Z';
export const PIN_PATHS = { ink: P_INK, arc: P_ARC, dot: P_DOT };

// the brand pin: teal V, mint arc and dot
export const PIN_SVG = `<svg viewBox="0 0 164.413 242.229" aria-hidden="true"><g fill="#007981">${P_INK.map(d => `<path d="${d}"/>`).join('')}</g><g fill="#00FFB2"><path d="${P_ARC}"/><path d="${P_DOT}"/></g></svg>`;
// one colour, for print on a band (current colour)
export const PIN_MONO = `<svg viewBox="0 0 164.413 242.229" aria-hidden="true" fill="currentColor">${[...P_INK, P_ARC, P_DOT].map(d => `<path d="${d}"/>`).join('')}</svg>`;
