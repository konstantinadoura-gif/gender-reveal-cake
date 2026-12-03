/* Procedural watercolor cake + pâtisserie stand.
   Real 3D turntable: every surface detail (piping, garlands, bows, fluting)
   sits at an angle around the vertical axis and is re-projected per frame.
   Light stays fixed (top-left), so shading never rotates with the cake. */
(function () {
  const W = 600, H = 740, CX = 300, K = 0.24; // K = ellipse squash (camera tilt)
  const C = {
    ivory: '#FAF1E5', pink: '#D9A6AE', blue: '#A9BDD4', gold: '#B59664', brown: '#725748'
  };

  /* ---------- colour helpers ---------- */
  const hex = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); };
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')'; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  let cv, ctx, noisePat;

  function makeNoise() {
    const n = document.createElement('canvas'); n.width = n.height = 192;
    const g = n.getContext('2d'), img = g.createImageData(192, 192);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 150 + Math.random() * 105;
      img.data[i] = v; img.data[i + 1] = v * 0.96; img.data[i + 2] = v * 0.9; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // soft watercolour blooms
    for (let i = 0; i < 18; i++) {
      const x = Math.random() * 192, y = Math.random() * 192, r = 10 + Math.random() * 30;
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(120,90,70,.18)'); rg.addColorStop(1, 'rgba(120,90,70,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 192, 192);
    }
    return ctx.createPattern(n, 'repeat');
  }

  /* ---------- primitives ---------- */
  function bead(x, y, r, shade, pal) {
    pal = pal || CREAM;
    const mid = mix(pal[1], pal[2], shade * 0.7);
    const g = ctx.createRadialGradient(x - r * .4, y - r * .45, r * .08, x, y, r * 1.05);
    g.addColorStop(0, pal[0]); g.addColorStop(.5, mid); g.addColorStop(1, mix(pal[2], C.brown, .15 + shade * .2));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  }
  const CREAM = ['#fffdf8', '#f5ead9', '#d9c4a6'];
  const GOLDB = ['#fbf0d6', '#cdb184', '#8a6d44'];

  function goldGrad(x0, x1) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, '#d8c193'); g.addColorStop(.18, '#f6ead0'); g.addColorStop(.42, '#cdb183');
    g.addColorStop(.75, '#a98a5a'); g.addColorStop(1, '#7c6240');
    return g;
  }
  function creamGrad(r) {
    const g = ctx.createLinearGradient(CX - r, 0, CX + r, 0);
    g.addColorStop(0, '#f6ebdc'); g.addColorStop(.12, '#fffaf2'); g.addColorStop(.35, C.ivory);
    g.addColorStop(.72, '#ecdecb'); g.addColorStop(.94, '#d9c6ac'); g.addColorStop(1, '#cdb99d');
    return g;
  }
  function ink(a, w) { ctx.strokeStyle = 'rgba(114,87,72,' + a + ')'; ctx.lineWidth = w || 1.2; ctx.stroke(); }

  function cylSide(r, yT, yB) {
    const ry = r * K;
    ctx.beginPath();
    ctx.moveTo(CX - r, yT); ctx.lineTo(CX - r, yB);
    ctx.ellipse(CX, yB, r, ry, 0, Math.PI, 0, true);
    ctx.lineTo(CX + r, yT);
    ctx.ellipse(CX, yT, r, ry, 0, 0, Math.PI, false);
    ctx.closePath();
  }

  /* Bow drawn in local space: knot at 0,0, ~80 wide. sx<0 mirrors (back side). */
  function bow(x, y, s, sx, colL, colR, light) {
    const sh = (1 - light) * 0.42;
    const tone = c => [mix(c, '#ffffff', .5 - sh * .5), mix(c, C.brown, sh), mix(c, C.brown, .32 + sh * .5)];
    const L = tone(colL), R = tone(colR);
    const sgn = sx < 0 ? -1 : 1, ax = Math.max(Math.abs(sx), .07);
    ctx.save(); ctx.translate(x, y); ctx.scale(ax * s * sgn, s);
    ctx.lineJoin = 'round';
    const lw = 1 / s;
    // tails
    const tail = (d, T) => {
      ctx.beginPath(); ctx.moveTo(-3 * d, 3);
      ctx.bezierCurveTo(-8 * d, 16, -15 * d, 30, -22 * d, 45);
      ctx.lineTo(-14 * d, 41); ctx.lineTo(-10 * d, 51);
      ctx.bezierCurveTo(-5 * d, 35, 0, 20, 4 * d, 5); ctx.closePath();
      const g = ctx.createLinearGradient(0, 0, 0, 50); g.addColorStop(0, T[1]); g.addColorStop(1, T[2]);
      ctx.fillStyle = g; ctx.fill(); ink(.35, lw);
      ctx.beginPath(); ctx.moveTo(-4 * d, 10); ctx.quadraticCurveTo(-10 * d, 26, -15 * d, 38);
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1.6 * lw; ctx.stroke();
    };
    tail(1, L); tail(-1, R);
    // loops
    const loop = (d, T) => {
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-8 * d, -21, -39 * d, -27, -41 * d, -8);
      ctx.bezierCurveTo(-42 * d, 7, -22 * d, 11, 0, 2); ctx.closePath();
      const g = ctx.createLinearGradient(0, -24, 0, 10);
      g.addColorStop(0, T[0]); g.addColorStop(.45, T[1]); g.addColorStop(1, T[2]);
      ctx.fillStyle = g; ctx.fill(); ink(.38, lw);
      // inner fold
      ctx.beginPath(); ctx.moveTo(-5 * d, -1); ctx.bezierCurveTo(-13 * d, -9, -27 * d, -11, -31 * d, -3);
      ctx.bezierCurveTo(-26 * d, 3, -14 * d, 3, -5 * d, -1);
      ctx.fillStyle = T[2]; ctx.globalAlpha = .55; ctx.fill(); ctx.globalAlpha = 1;
      // satin sheen
      ctx.beginPath(); ctx.moveTo(-9 * d, -12); ctx.quadraticCurveTo(-24 * d, -22, -35 * d, -15);
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2.2 * lw; ctx.stroke();
    };
    loop(1, L); loop(-1, R);
    // knot
    ctx.beginPath(); ctx.roundRect(-6.5, -7.5, 13, 14, 4.5);
    const kg = ctx.createLinearGradient(-6, -7, 6, 7);
    kg.addColorStop(0, L[0]); kg.addColorStop(.5, L[1]); kg.addColorStop(.5, R[1]); kg.addColorStop(1, R[2]);
    ctx.fillStyle = kg; ctx.fill(); ink(.45, lw);
    ctx.beginPath(); ctx.moveTo(-3, -4); ctx.lineTo(-2, 3);
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.5 * lw; ctx.stroke();
    ctx.restore();
  }

  function rosette(x, y, r, shade) {
    bead(x, y, r, shade);
    ctx.save(); ctx.strokeStyle = mix('#d9c4a6', C.brown, .2 + shade * .2); ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let a = 0; a < 9.5; a += .25) { const rr = r * .85 * (a / 9.5); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .8); }
    ctx.stroke(); ctx.restore();
  }

  /* ring of beads around the axis; which: 'front' | 'back' | 'all' */
  function ring(r, y, n, size, rot, which, pal, off) {
    const list = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832 + rot + (off || 0), c = Math.cos(a), s = Math.sin(a);
      if (which === 'front' && c < -0.02) continue;
      if (which === 'back' && c >= -0.02) continue;
      list.push({ x: CX + r * s, y: y + r * K * c, c, s });
    }
    list.sort((p, q) => p.c - q.c);
    for (const p of list) bead(p.x, p.y, size * (.86 + .14 * p.c), clamp(.35 + .45 * p.s - .2 * p.c, 0, 1), pal);
  }

  /* piped garlands between bows + bows themselves */
  function tierDecor(r, yT, n, rot, off, sag, bowS, startPink) {
    const step = 6.2832 / n, yb = yT + 20;
    for (let j = 0; j < n; j++) {
      const a0 = j * step + rot + off;
      for (let k = 1; k < 16; k++) {
        const t = k / 16, a = a0 + t * step, c = Math.cos(a);
        if (c < 0.03) continue;
        const s = Math.sin(a), yy = yb + sag * Math.sin(Math.PI * t);
        bead(CX + r * s, yy + r * K * c, 4.6 * (.75 + .25 * c), clamp(.35 + .45 * s, 0, 1));
      }
    }
    const bows = [];
    for (let j = 0; j < n; j++) {
      const a = j * step + rot + off, c = Math.cos(a);
      if (c < 0.05) continue;
      const s = Math.sin(a), col = ((j % 2 === 0) === startPink) ? C.pink : C.blue;
      bows.push({ x: CX + (r + 3) * s, y: yb + r * K * c, c, s, col });
    }
    bows.sort((p, q) => p.c - q.c);
    for (const b of bows) bow(b.x, b.y, bowS, b.c, b.col, b.col, clamp(.7 - .5 * b.s + .15 * b.c, 0, 1));
  }

  /* ---------- stand ---------- */
  const PROFILE = [[574, 44], [586, 27], [598, 22], [610, 32], [622, 39], [634, 33], [646, 21], [660, 23], [670, 38], [680, 74], [687, 106], [692, 118], [704, 118]];
  const wAt = y => { for (let i = 1; i < PROFILE.length; i++) if (y <= PROFILE[i][0]) { const [y0, w0] = PROFILE[i - 1], [y1, w1] = PROFILE[i]; return w0 + (w1 - w0) * (y - y0) / (y1 - y0); } return 118; };

  function stand(rot) {
    // pedestal silhouette (rotationally symmetric → static shape)
    ctx.beginPath();
    PROFILE.forEach(([y, w], i) => i ? ctx.lineTo(CX - w, y) : ctx.moveTo(CX - w, y));
    ctx.ellipse(CX, 704, 118, 118 * K, 0, Math.PI, 0, true);
    for (let i = PROFILE.length - 1; i >= 0; i--) ctx.lineTo(CX + PROFILE[i][1], PROFILE[i][0]);
    ctx.closePath(); ctx.fillStyle = goldGrad(CX - 118, CX + 118); ctx.fill(); ink(.4);
    // foot rim highlight
    ctx.beginPath(); ctx.ellipse(CX, 692, 116, 116 * K * .9, 0, .15, Math.PI - .15);
    ctx.strokeStyle = 'rgba(255,246,222,.55)'; ctx.lineWidth = 1.4; ctx.stroke();
    // fluting that turns with the stand
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * 6.2832 + rot, c = Math.cos(a), s = Math.sin(a);
      if (c < 0.08) continue;
      ctx.beginPath();
      for (let y = 590; y <= 686; y += 3) { const w = wAt(y); ctx.lineTo(CX + w * s, y + w * K * c * .5); }
      ctx.strokeStyle = 'rgba(110,84,52,' + (.12 + .25 * c) + ')'; ctx.lineWidth = 1.3; ctx.stroke();
    }
    ring(118, 698, 30, 3.4, rot, 'front', GOLDB);
    ring(39, 622, 12, 3, rot, 'front', GOLDB);

    // plate band
    const R = 232, ry = R * K;
    ctx.beginPath(); ctx.moveTo(CX - R, 560); ctx.lineTo(CX - R + 3, 574);
    ctx.ellipse(CX, 574, R - 3, (R - 3) * K, 0, Math.PI, 0, true);
    ctx.lineTo(CX + R, 560); ctx.ellipse(CX, 560, R, ry, 0, 0, Math.PI, false); ctx.closePath();
    ctx.fillStyle = goldGrad(CX - R, CX + R); ctx.fill(); ink(.45);
    // scalloped rim (turns)
    for (let i = 0; i < 44; i++) {
      const a = i / 44 * 6.2832 + rot, c = Math.cos(a); if (c < 0) continue;
      const s = Math.sin(a), x = CX + (R - 1) * s, y = 574 + (R - 1) * K * c;
      ctx.beginPath(); ctx.ellipse(x, y + 2.5, 8 * (.4 + .6 * c), 4.5, 0, 0, Math.PI);
      ctx.fillStyle = mix('#c8ac7c', '#7c6240', clamp(.3 + .5 * s, 0, 1)); ctx.fill(); ink(.3, .8);
    }
    ring(R - 2, 566, 44, 2.6, rot, 'front', GOLDB, .07);
    // plate top
    ctx.beginPath(); ctx.ellipse(CX, 560, R, ry, 0, 0, 6.2832);
    let g = ctx.createRadialGradient(CX - 90, 530, 10, CX, 560, R);
    g.addColorStop(0, '#fbf3df'); g.addColorStop(.55, '#e2cda3'); g.addColorStop(1, '#b99a68');
    ctx.fillStyle = g; ctx.fill(); ink(.4);
    ctx.beginPath(); ctx.ellipse(CX, 561, R - 16, (R - 16) * K, 0, 0, 6.2832);
    ctx.strokeStyle = 'rgba(140,108,66,.35)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(CX, 559, R - 18, (R - 18) * K, 0, Math.PI * 1.05, Math.PI * 1.6);
    ctx.strokeStyle = 'rgba(255,250,235,.8)'; ctx.lineWidth = 1.5; ctx.stroke();
    // cake contact shadow
    g = ctx.createRadialGradient(CX + 14, 563, 120, CX + 14, 563, 200);
    g.addColorStop(0, 'rgba(98,70,48,.32)'); g.addColorStop(1, 'rgba(98,70,48,0)');
    ctx.save(); ctx.translate(0, 563); ctx.scale(1, K * 1.05); ctx.translate(0, -563);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(CX + 14, 563, 200, 0, 6.2832); ctx.fill(); ctx.restore();
  }

  function tierBody(r, yT, yB) {
    cylSide(r, yT, yB); ctx.fillStyle = creamGrad(r); ctx.fill();
    const g = ctx.createLinearGradient(0, yT, 0, yB + r * K);
    g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(.18, 'rgba(255,255,255,0)');
    g.addColorStop(.8, 'rgba(114,87,72,0)'); g.addColorStop(1, 'rgba(114,87,72,.14)');
    ctx.fillStyle = g; ctx.fill(); ink(.38);
  }
  function tierTop(r, yT) {
    ctx.beginPath(); ctx.ellipse(CX, yT, r, r * K, 0, 0, 6.2832);
    const g = ctx.createRadialGradient(CX - r * .45, yT - r * K * .6, 4, CX, yT, r * 1.1);
    g.addColorStop(0, '#fffdf8'); g.addColorStop(.6, '#f8eedf'); g.addColorStop(1, '#e8d8c1');
    ctx.fillStyle = g; ctx.fill(); ink(.3);
  }

  /* ---------- full frame ---------- */
  function draw(rot) {
    ctx.clearRect(0, 0, W, H);
    stand(rot);
    const r1 = 172, t1 = 405, b1 = 554, r2 = 116, t2 = 288, b2 = 405;
    // bottom tier
    tierBody(r1, t1, b1);
    tierDecor(r1, t1, 6, rot, 0, 36, 1.0, true);
    ring(r1, b1, 40, 6, rot, 'front');
    tierTop(r1, t1);
    ring(r1 - 4, t1, 40, 5.4, rot, 'back', null, .04);
    // shadow of top tier on lower top
    ctx.save(); ctx.beginPath(); ctx.ellipse(CX, t1, r1, r1 * K, 0, 0, 6.2832); ctx.clip();
    const sg = ctx.createRadialGradient(CX + 18, t1 + 4, r2 * .8, CX + 18, t1 + 4, r2 + 34);
    sg.addColorStop(0, 'rgba(110,84,62,.25)'); sg.addColorStop(1, 'rgba(110,84,62,0)');
    ctx.translate(0, t1); ctx.scale(1, K * 1.1); ctx.translate(0, -t1);
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H); ctx.restore();
    // top tier
    tierBody(r2, t2, b2);
    tierDecor(r2, t2, 4, rot, Math.PI / 4, 28, .72, false);
    ring(r2, b2, 30, 5, rot, 'front');
    ring(r1 - 4, t1, 40, 5.4, rot, 'front', null, .04);
    tierTop(r2, t2);
    // rosette crown + two-tone topper bow, depth-sorted
    const items = [];
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * 6.2832 + rot, c = Math.cos(a), s = Math.sin(a);
      items.push({ c, draw: () => rosette(CX + (r2 - 14) * s, t2 + (r2 - 14) * K * c, 8.5 * (.88 + .12 * c), clamp(.35 + .4 * s, 0, 1)) });
    }
    items.push({ c: 0.001, draw: () => bow(CX, t2 - 22, .82, Math.cos(rot), C.pink, C.blue, .8) });
    items.sort((p, q) => p.c - q.c).forEach(it => it.draw());

    // matte paper / watercolour grain, only where paint is
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = .09; ctx.fillStyle = noisePat; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    const lg = ctx.createLinearGradient(0, 200, W, 740);
    lg.addColorStop(0, 'rgba(255,250,240,.12)'); lg.addColorStop(1, 'rgba(114,87,72,.06)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function init(canvas) {
    cv = canvas; ctx = cv.getContext('2d');
    if (!ctx.roundRect) ctx.roundRect = function (x, y, w, h, r) { this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
    noisePat = makeNoise();
    resize();
  }
  let lastRot = 0;
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(lastRot);
  }
  window.Cake = { init, resize, draw: rot => { lastRot = rot; draw(rot); } };
})();
