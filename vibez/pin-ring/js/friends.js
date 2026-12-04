// VIBEZ · Paper Studio · See who's out: the friends' things on the page (props.js draws them with its helpers).
// The guitar the friends meet at stands in the square in front of the print; the film's peg friends walk in from the
// page's edges, their routes marching on the paper, "Meet at 9?" goes up, and they gather round the guitar.
// (stagelight.js raises the film's white city round the print for this cue.)

export function createFriends(k) {
  const { S, load, ready, clamp, smooth, back, stand, blob, floorPath, stay, sctx, ctx, hero } = k;
  let env = null, dpr = 1, W = 1;

  const PEOPLE = { cw: 160, ch: 280, cols: 5, ay: 0.9204, ax: [0.417, 0.5, 0.5, 0.5, 0.5], hf: [0.791, 0.8835, 0.791, 0.791, 0.791] };
  const GUITAR = { cw: 96, ch: 293, ax: 0.498, ay: 0.9512, hf: 0.946 };
  // each: figure, side it comes from (-1 left, 1 right), depth offset, start, arrival, end spot round the guitar
  const WALK = [[0, -1, 0.06, 0.2, 2.72, -0.3, 0.04], [1, 1, 0.0, 0.35, 2.82, 0.3, 0.0], [2, 1, 0.34, 0.65, 2.95, 0.07, 0.26], [3, -1, -0.26, 0.5, 2.88, -0.04, -0.26]];
  const meet = () => [env.foot[0] - 0.95, env.foot[1] + 0.55];
  function walker(w, age) {
    const [fig, side, dz, t0, t1, ex, ez] = w, [mx, mz] = meet();
    const z = mz + dz, [, sy] = env.project(mx, 0, z);
    const edge = env.floorAt(side < 0 ? -40 : W + 40, sy)[0] + side * 0.5;
    const u = clamp((age - t0) / (t1 - t0)), e = u < 1 ? smooth(u) * 0.25 + u * 0.75 : 1;
    const x = edge + (mx + ex - edge) * e, zz = z + (mz + ez - z) * e;
    const walking = u > 0 && u < 1;
    const hop = age > 3.0 + fig * 0.06 && age < 3.32 + fig * 0.06 ? Math.sin((age - 3.0 - fig * 0.06) / 0.32 * Math.PI) * 0.07 : 0;
    return { fig, x, z: zz, from: [x, zz], to: [mx + ex, mz + ez], walking, side, lift: (walking ? Math.abs(Math.sin(age * 13 + fig)) * 0.018 : 0) + hop, tilt: walking ? Math.sin(age * 13 + fig) * 0.07 : 0 };
  }
  function draw(age, end) {
    env = k.env(); dpr = k.dpr(); W = k.W();
    if (!ready(S.people) || !ready(S.peopleSh) || !ready(S.guitar) || !ready(S.guitarSh)) return false;
    const kk = stay(age, end);
    if (kk <= 0) return false;
    const [mx, mz] = meet();
    const ws = WALK.map((w) => walker(w, age));
    // the meeting place: a ring drawn on the paper round the guitar, and the routes to it, marching in
    const rr = smooth((age - 1.4) / 0.5) * kk;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0); sctx.globalAlpha = 1; sctx.lineCap = 'round';
    const lw = Math.max(1.6, Math.abs(env.project(mx, 0, mz)[1] - env.project(mx, 0.03, mz)[1]));
    if (rr > 0) {
      const pts = []; for (let i = 0; i <= 40 * rr; i++) { const a = -Math.PI / 2 + (i / 40) * Math.PI * 2; pts.push([mx + Math.cos(a) * 0.42, mz + Math.sin(a) * 0.42]); }
      sctx.strokeStyle = 'rgba(14,111,106,0.9)'; sctx.lineWidth = lw * 1.3; sctx.setLineDash([]); floorPath(sctx, pts); sctx.stroke();
    }
    const rt = smooth((age - 1.5) / 0.35) * kk;
    if (rt > 0) {
      sctx.strokeStyle = `rgba(14,111,106,${0.9 * rt})`; sctx.lineWidth = lw; sctx.setLineDash([lw * 2.6, lw * 2.4]); sctx.lineDashOffset = -age * lw * 14;
      for (const p of ws) { if (!p.walking) continue; floorPath(sctx, [p.from, p.to]); sctx.stroke(); }
      sctx.setLineDash([]);
    }
    // the guitar, then the friends, far to near
    const g = back((age - 0.2) / 0.45) * kk;
    const things = ws.map((p) => ({ z: p.z, draw: () => stand({ im: S.people, sh: S.peopleSh, f: p.fig, cols: PEOPLE.cols, cw: PEOPLE.cw, ch: PEOPLE.ch, ax: PEOPLE.ax[p.fig], ay: PEOPLE.ay, hf: PEOPLE.hf[p.fig], x: p.x, z: p.z, h: p.fig === 1 ? 0.33 : 0.3, lift: p.lift, tilt: p.tilt, flip: p.walking && p.side > 0, sy: kk, alpha: 1, shA: 0.3 }) }));
    if (g > 0.01) things.push({ z: mz, draw: () => stand({ im: S.guitar, sh: S.guitarSh, cw: GUITAR.cw, ch: GUITAR.ch, ax: GUITAR.ax, ay: GUITAR.ay, hf: GUITAR.hf, x: mx, z: mz, h: 0.5, sy: g, sx: 0.85 + 0.15 * g, shA: 0.3 }) });
    things.sort((a, b) => a.z - b.z).forEach((t) => t.draw());
    // "Meet at 9?": the message goes up from the first of them, as in the film
    const m = age - 1.4;
    if (m > 0 && m < 1.6) {
      const p = ws[0], [bx, by] = env.project(p.x, 0.48 + p.lift, p.z);
      const u = back(m / 0.3) * (1 - smooth((m - 1.3) / 0.3)) * kk;
      if (u > 0.01) {
        const fs = Math.max(11, Math.min(15, W / 95));
        ctx.setTransform(dpr * u, 0, 0, dpr * u, bx * dpr, by * dpr);
        ctx.font = `500 ${fs}px ${getComputedStyle(hero).getPropertyValue('--display') || 'sans-serif'}`;
        const txt = 'Meet at 9?', tw = ctx.measureText(txt).width, bw = tw + fs * 1.3, bh = fs * 2;
        ctx.fillStyle = '#0B6B6B';
        ctx.beginPath(); ctx.roundRect(-bw / 2, -bh - fs * 0.5, bw, bh, fs * 0.35); ctx.moveTo(-fs * 0.4, -fs * 0.5 - 1); ctx.lineTo(0, 0); ctx.lineTo(fs * 0.25, -fs * 0.5 - 1); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 0, -bh / 2 - fs * 0.5);
      }
    }
    return true;
  }
  return {
    // the sheets (props.js loads them 6 s after start, or when this film opens first)
    load: () => { if (!S.people) { S.people = load('props/people.webp'); S.peopleSh = load('props/people-sh.webp'); S.guitar = load('props/guitar.webp'); S.guitarSh = load('props/guitar-sh.webp'); } },
    draw,
    tail: 1,   // seconds it may run on after its film closes
  };
}
