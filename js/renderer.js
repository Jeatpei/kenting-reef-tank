// js/renderer.js — 墾丁星光海生館 60fps 活生態珊瑚礁渲染引擎（水底陽光水柱、搖曳珊瑚、16種精繪台灣海洋生物與深夜夜光藍燈模式！）

import { SPECIES_MAP } from './species.js';

function lerp(a, b, t) { return a + (b - a) * t; }

export class ReefRenderer {
  constructor(canvas, tank) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.tank = tank;

    this.w = 1200;
    this.h = 720;
    this.dpr = 1;
    this.time = 0;

    // Smooth atmospheric blend
    this.nightMix = 0;
    this.sunsetMix = 0;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = rect.width;
    this.h = rect.height;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.tank.setViewport(this.w, this.h);
  }

  render(dt) {
    this.time += dt;
    const targetNight = this.tank.lightMode === 'night' ? 1 : (this.tank.lightMode === 'sunset' ? 0.28 : 0);
    const targetSunset = this.tank.lightMode === 'sunset' ? 1 : 0;
    const rate = Math.min(1, dt * 3.5);
    this.nightMix += (targetNight - this.nightMix) * rate;
    this.sunsetMix += (targetSunset - this.sunsetMix) * rate;

    const ctx = this.ctx;
    const W = this.w, H = this.h;
    ctx.save();

    // 1. Deep Ocean Gradient Backdrop
    this._drawWaterBackdrop(ctx, W, H);

    // 2. Drifting Underwater Caustic Sunbeams (God-rays!)
    this._drawSunbeams(ctx, W, H);

    // 3. Distant Reef Rock Silhouette Layers
    this._drawBackgroundReef(ctx, W, H);

    // 4. Shimmering Plankton / Bioluminescent Sea Sparkles (glow vividly at Night!)
    this._drawPlankton(ctx, W, H);

    // 5. Coral Sand Floor + Caustic Light Ripples
    this._drawSeabed(ctx, W, H);

    // 6. Interactive Reef Decorations (Kelp, Anemone, Coral, Shipwreck, Volcano, Giant Clam)
    for (const d of this.tank.decors) {
      this._drawDecor(ctx, d, W, H);
    }

    // 7. Rising Air Bubbles
    this._drawBubbles(ctx);

    // 8. Sinking Food Pellets & Floating Collectible Pearls
    this._drawFoodAndPearls(ctx);

    // 9. All 16 Living Marine Species (sorted slightly so giant species glide serenely behind smaller foreground fish)
    const sorted = [...this.tank.creatures].sort((a, b) => {
      const sa = (SPECIES_MAP[a.speciesId]?.size || 16);
      const sb = (SPECIES_MAP[b.speciesId]?.size || 16);
      return sb - sa;
    });
    for (const c of sorted) {
      this._drawCreature(ctx, c);
    }

    // 10. Touch Ripples
    this._drawRipples(ctx);

    // 11. Subtle Corner Glass Algae Patches (for magnetic scraper game!)
    this._drawAlgae(ctx, W, H);

    // 12. Subtle Top Water Surface Meniscus & LED Light Bar Glow
    this._drawSurfaceAndGlassFrame(ctx, W, H);

    // 13. Floating Popups
    this._drawPopups(ctx);

    ctx.restore();
  }

  _drawWaterBackdrop(ctx, W, H) {
    const n = this.nightMix, s = this.sunsetMix;
    const g = ctx.createLinearGradient(0, 0, 0, H);

    const topR = Math.round(lerp(lerp(18, 92, s), 6, n));
    const topG = Math.round(lerp(lerp(168, 96, s), 20, n));
    const topB = Math.round(lerp(lerp(208, 152, s), 58, n));

    const midR = Math.round(lerp(lerp(8, 34, s), 5, n));
    const midG = Math.round(lerp(lerp(102, 58, s), 16, n));
    const midB = Math.round(lerp(lerp(152, 114, s), 48, n));

    const botR = Math.round(lerp(lerp(5, 16, s), 3, n));
    const botG = Math.round(lerp(lerp(52, 34, s), 10, n));
    const botB = Math.round(lerp(lerp(92, 68, s), 30, n));

    g.addColorStop(0, `rgb(${topR},${topG},${topB})`);
    g.addColorStop(0.55, `rgb(${midR},${midG},${midB})`);
    g.addColorStop(1, `rgb(${botR},${botG},${botB})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  _drawSunbeams(ctx, W, H) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rays = 6;
    for (let i = 0; i < rays; i++) {
      const sway = Math.sin(this.time * 0.55 + i * 1.3) * 42;
      const topX = W * (0.10 + i * 0.16) + sway;
      const spread = 60 + (i % 3) * 28;
      const alpha = this.nightMix > 0.65
        ? 0.045
        : (this.sunsetMix > 0.5 ? 0.095 : 0.11);

      const grad = ctx.createLinearGradient(topX, 0, topX + 55, H * 0.85);
      const rgb = this.nightMix > 0.65
        ? '56, 189, 248'
        : (this.sunsetMix > 0.5 ? '253, 186, 116' : '165, 243, 252');
      grad.addColorStop(0, `rgba(${rgb}, ${alpha})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(topX - spread * 0.45, 0);
      ctx.lineTo(topX + spread * 0.45, 0);
      ctx.lineTo(topX + spread * 1.45 + 60, H * 0.88);
      ctx.lineTo(topX - spread * 0.4 + 20, H * 0.88);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawBackgroundReef(ctx, W, H) {
    const n = this.nightMix;
    ctx.fillStyle = n > 0.6 ? 'rgba(10, 25, 58, 0.72)' : 'rgba(6, 58, 96, 0.42)';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, H * 0.72);
    ctx.quadraticCurveTo(W * 0.14, H * 0.56, W * 0.28, H * 0.74);
    ctx.quadraticCurveTo(W * 0.48, H * 0.84, W * 0.66, H * 0.70);
    ctx.quadraticCurveTo(W * 0.84, H * 0.54, W, H * 0.72);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  _drawPlankton(ctx, W, H) {
    ctx.save();
    if (this.nightMix > 0.35) ctx.globalCompositeOperation = 'lighter';
    for (const pl of this.tank.plankton) {
      const tw = 0.35 + 0.65 * Math.sin(this.time * 2.2 + pl.phase);
      const px = pl.x * W;
      const py = pl.y * H;
      if (this.nightMix > 0.35) {
        ctx.fillStyle = pl.col;
        ctx.globalAlpha = tw * (0.25 + this.nightMix * 0.55);
        ctx.beginPath();
        ctx.arc(px, py, pl.r * 1.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.28)';
        ctx.globalAlpha = tw * 0.5;
        ctx.beginPath();
        ctx.arc(px, py, pl.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawSeabed(ctx, W, H) {
    const n = this.nightMix, s = this.sunsetMix;
    const sandY = H * 0.86;
    const grad = ctx.createLinearGradient(0, sandY - 20, 0, H);
    if (n > 0.6) {
      grad.addColorStop(0, '#1e3554');
      grad.addColorStop(1, '#0e1d36');
    } else if (s > 0.5) {
      grad.addColorStop(0, '#c89b7b');
      grad.addColorStop(1, '#7c5548');
    } else {
      grad.addColorStop(0, '#e8d8b5');
      grad.addColorStop(1, '#bfa67a');
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, sandY);
    for (let x = 0; x <= W; x += 60) {
      const y = sandY + Math.sin(x * 0.008) * 12 + Math.cos(x * 0.02) * 5;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, sandY);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Shimmering caustic light ribbons dancing on sand floor!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = n > 0.6 ? 'rgba(56, 189, 248, 0.14)' : 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      const cx = ((i * W * 0.19 + this.time * 18) % (W + 140)) - 70;
      const cy = sandY + 14 + (i % 3) * 14;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 46, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // =========================================================
  // 8 INTERACTIVE REEF DECORATIONS (Glow Vividly in Night Blue-Light!)
  // =========================================================
  _drawDecor(ctx, d, W, H) {
    const x = d.x * W;
    const baseY = H * 0.87 + Math.sin(x * 0.008) * 10;
    const sc = (d.scale || 1) * Math.max(0.72, Math.min(1.18, Math.min(W, H) / 680));
    const n = this.nightMix;

    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(sc, sc);

    if (d.type === 'kelp') {
      const stalks = [-18, -5, 9, 20];
      stalks.forEach((ox, idx) => {
        const height = 95 + (idx % 2) * 42;
        const sway = Math.sin(this.time * 1.7 + ox) * 16;
        ctx.strokeStyle = n > 0.55 ? '#2dd4bf' : '#15803d';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ox, 6);
        ctx.quadraticCurveTo(ox + sway * 0.5, -height * 0.5, ox + sway, -height);
        ctx.stroke();

        // Leaf blades
        ctx.fillStyle = n > 0.55 ? 'rgba(45, 212, 191, 0.72)' : 'rgba(34, 197, 94, 0.85)';
        for (let k = 1; k <= 4; k++) {
          const t = k / 5;
          const lx = ox + sway * t;
          const ly = -height * t;
          const dir = k % 2 === 0 ? 1 : -1;
          ctx.beginPath();
          ctx.ellipse(lx + dir * 10, ly, 12, 4.5, dir * 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    } else if (d.type === 'anemone') {
      // Glowing Sea Anemone!
      ctx.fillStyle = n > 0.5 ? '#581c87' : '#7e22ce';
      ctx.beginPath(); ctx.ellipse(0, 2, 30, 14, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = -6; i <= 6; i++) {
        const sway = Math.sin(this.time * 2.5 + i * 0.6) * 9;
        const h = 36 + (6 - Math.abs(i)) * 4;
        ctx.strokeStyle = n > 0.5 ? '#e879f9' : '#c084fc';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(i * 4, 0);
        ctx.quadraticCurveTo(i * 6 + sway * 0.5, -h * 0.55, i * 7 + sway, -h);
        ctx.stroke();
        // Luminous neon tips!
        ctx.fillStyle = n > 0.45 ? '#67e8f9' : '#f9a8d4';
        ctx.beginPath(); ctx.arc(i * 7 + sway, -h, 3.8, 0, Math.PI * 2); ctx.fill();
      }
      if (n > 0.35) this._glow(ctx, 0, -24, 65, '232, 121, 249', 0.36 * n);
    } else if (d.type === 'staghorn') {
      ctx.strokeStyle = n > 0.5 ? '#fb7185' : '#f43f5e';
      ctx.lineCap = 'round';
      const branch = (x1, y1, ang, len, w, depth) => {
        if (depth <= 0) return;
        const x2 = x1 + Math.cos(ang) * len;
        const y2 = y1 + Math.sin(ang) * len;
        ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        branch(x2, y2, ang - 0.42, len * 0.72, w * 0.72, depth - 1);
        branch(x2, y2, ang + 0.38, len * 0.72, w * 0.72, depth - 1);
      };
      branch(0, 6, -Math.PI / 2, 34, 9, 4);
      if (n > 0.4) this._glow(ctx, 0, -35, 62, '251, 113, 133', 0.32 * n);
    } else if (d.type === 'brain') {
      ctx.fillStyle = n > 0.5 ? '#0f766e' : '#14b8a6';
      ctx.beginPath(); ctx.arc(0, 6, 36, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = n > 0.4 ? '#5eead4' : '#99f6e4';
      ctx.lineWidth = 2.6;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(i * 11, -6 + Math.abs(i) * 4, 8, 0.2, Math.PI * 1.4);
        ctx.stroke();
      }
      if (n > 0.35) this._glow(ctx, 0, -10, 64, '45, 212, 191', 0.42 * n);
    } else if (d.type === 'clam') {
      // Opening/Closing Giant Tridacna Clam with glowing pearl!
      const open = 0.5 + 0.5 * Math.sin(this.time * 0.9 + x);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.ellipse(0, 4, 34, 14, 0, 0, Math.PI); ctx.fill();
      // Iridescent glowing mantle
      ctx.fillStyle = n > 0.4 ? '#38bdf8' : '#0284c7';
      ctx.beginPath(); ctx.ellipse(0, 2 - open * 6, 26, 7 + open * 5, 0, 0, Math.PI * 2); ctx.fill();
      // Luminous Pearl inside!
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath(); ctx.arc(0, -1 - open * 5, 6.5, 0, Math.PI * 2); ctx.fill();
      // Upper shell lid
      ctx.save();
      ctx.translate(0, 2);
      ctx.rotate(-0.18 - open * 0.42);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.ellipse(0, -8, 32, 11, 0, Math.PI, 0); ctx.fill();
      ctx.restore();
      if (n > 0.3) this._glow(ctx, 0, -6, 52, '103, 232, 249', 0.42 * n);
    } else if (d.type === 'volcano') {
      ctx.fillStyle = n > 0.5 ? '#1e293b' : '#475569';
      ctx.beginPath();
      ctx.moveTo(-42, 10); ctx.lineTo(-14, -46); ctx.lineTo(14, -46); ctx.lineTo(42, 10);
      ctx.closePath(); ctx.fill();
      // Glowing underwater thermal vent glow
      ctx.fillStyle = '#fb923c';
      ctx.beginPath(); ctx.ellipse(0, -45, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
      this._glow(ctx, 0, -45, 40, '251, 146, 60', 0.3 + n * 0.3);
    } else if (d.type === 'shipwreck') {
      // Cozy Miniature Sunken Wooden Boat Wreck!
      ctx.save();
      ctx.rotate(-0.12);
      // Mast
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-10, -18); ctx.lineTo(-10, -92); ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-36, -64); ctx.lineTo(16, -54); ctx.stroke();
      // Wooden hull
      ctx.fillStyle = n > 0.5 ? '#451a03' : '#78350f';
      ctx.beginPath();
      ctx.moveTo(-66, -24); ctx.lineTo(68, -28); ctx.lineTo(50, 12); ctx.lineTo(-48, 12);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2.5; ctx.stroke();
      // Cabin & warm glowing porthole
      ctx.fillStyle = n > 0.5 ? '#5c2808' : '#92400e';
      ctx.fillRect(10, -46, 36, 20);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(28, -36, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-22, -8, 5, 0, Math.PI * 2); ctx.fill();
      if (n > 0.25) this._glow(ctx, 28, -36, 48, '254, 240, 138', 0.45 * n);
      ctx.restore();
    } else if (d.type === 'anchor') {
      ctx.save();
      ctx.rotate(0.24);
      ctx.strokeStyle = n > 0.5 ? '#64748b' : '#475569';
      ctx.lineWidth = 6.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -56); ctx.lineTo(0, 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-16, -42); ctx.lineTo(16, -42); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -14, 24, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -61, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  _glow(ctx, x, y, r, rgb, a) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb}, ${a})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  _drawBubbles(ctx) {
    for (const b of this.tank.bubbles) {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.fillStyle = 'rgba(224, 242, 254, 0.16)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.28, 0, Math.PI * 2); ctx.fill();
    }
  }

  _drawFoodAndPearls(ctx) {
    for (const f of this.tank.foods) {
      ctx.fillStyle = f.col;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath(); ctx.arc(f.x - 1, f.y - 1, f.r * 0.35, 0, Math.PI * 2); ctx.fill();
    }

    for (const p of this.tank.floatingPearls) {
      this._glow(ctx, p.x, p.y, 24, '254, 240, 138', 0.45);
      const grad = ctx.createRadialGradient(p.x - 3, p.y - 3, 1, p.x, p.y, 9);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.55, '#fef08a');
      grad.addColorStop(1, '#f59e0b');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(p.x, p.y, 8.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // =========================================================
  // CUSTOM ARTICULATED RENDERING FOR ALL 16 TAIWAN MARINE SPECIES!
  // =========================================================
  _drawCreature(ctx, c) {
    const sp = SPECIES_MAP[c.speciesId];
    if (!sp) return;
    const sc = c.scaleMult * (sp.size / 18) * Math.max(0.8, Math.min(1.15, Math.min(this.w, this.h) / 680));
    const wag = Math.sin(c.tailPhase);
    const n = this.nightMix;

    ctx.save();
    ctx.translate(c.x, c.y);

    // Subtle bioluminescent aura in Night Blue-Light mode!
    if (n > 0.35) {
      const auraR = (sp.shape === 'jelly' || sp.shape === 'whaleshark') ? 48 * sc : 28 * sc;
      this._glow(ctx, 0, 0, auraR, sp.glowRgb, (sp.shape === 'jelly' ? 0.45 : 0.25) * n);
    }

    // Special vertical / top-down / pulsing silhouettes
    if (sp.shape === 'jelly') {
      this._drawJellyfish(ctx, sp, sc, wag, n);
      ctx.restore();
      return;
    }
    if (sp.shape === 'starfish') {
      this._drawStarfish(ctx, sp, sc);
      ctx.restore();
      return;
    }
    if (sp.shape === 'seahorse') {
      ctx.scale(c.facing, 1);
      this._drawSeahorse(ctx, sp, sc, wag);
      ctx.restore();
      return;
    }

    // Horizontal swimmers: face swimming direction with gentle pitch tilt!
    const tilt = Math.max(-0.28, Math.min(0.28, (c.vy / Math.max(30, sp.speed)) * 0.32));
    ctx.scale(c.facing, 1);
    ctx.rotate(tilt);

    if (sp.shape === 'clown') {
      this._drawClownfish(ctx, sp, sc, wag);
    } else if (sp.shape === 'puffer') {
      const puff = c.puffTimer > 0 ? (1 + Math.min(1, c.puffTimer) * 0.52) : 1;
      this._drawPufferfish(ctx, sp, sc, wag, puff);
    } else if (sp.shape === 'turtle') {
      this._drawSeaTurtle(ctx, sp, sc, wag);
    } else if (sp.shape === 'shark') {
      this._drawReefShark(ctx, sp, sc, wag);
    } else if (sp.shape === 'manta') {
      this._drawMantaRay(ctx, sp, sc, wag);
    } else if (sp.shape === 'whaleshark') {
      this._drawWhaleShark(ctx, sp, sc, wag, n);
    } else if (sp.shape === 'shrimp') {
      this._drawShrimp(ctx, sp, sc, wag);
    } else {
      // Tang, Damsel, Sergeant, Butterfly, Firefish
      this._drawReefFish(ctx, sp, sc, wag);
    }

    ctx.restore();
  }

  _drawClownfish(ctx, sp, sc, wag) {
    const r = 18 * sc;
    // Wagging rounded tail
    ctx.fillStyle = sp.bodyColor;
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, 0);
    ctx.lineTo(-r * 1.45, -r * 0.55 + wag * 4 * sc);
    ctx.quadraticCurveTo(-r * 1.55, wag * 3 * sc, -r * 1.45, r * 0.55 + wag * 4 * sc);
    ctx.closePath(); ctx.fill();

    // Dorsal fin
    ctx.beginPath();
    ctx.ellipse(-r * 0.1, -r * 0.56, r * 0.55, r * 0.28, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Plump oval body
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp white clownfish bands with subtle dark outline
    ctx.save();
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.6 * sc;
    for (const bx of [-r * 0.52, r * 0.04, r * 0.52]) {
      ctx.fillRect(bx - r * 0.11, -r, r * 0.22, r * 2);
      ctx.strokeRect(bx - r * 0.11, -r, r * 0.22, r * 2);
    }
    ctx.restore();

    // Cute pectoral fin & eye
    ctx.fillStyle = sp.finColor;
    ctx.beginPath(); ctx.ellipse(r * 0.1, r * 0.28, r * 0.28, r * 0.16, 0.4 + wag * 0.25, 0, Math.PI * 2); ctx.fill();
    this._drawEye(ctx, r * 0.65, -r * 0.1, 3.1 * sc);
  }

  _drawReefFish(ctx, sp, sc, wag) {
    const r = 18 * sc;
    const tall = sp.shape === 'disc' ? 0.84 : (sp.shape === 'tang' ? 0.70 : (sp.shape === 'slim' || sp.shape === 'dart' ? 0.44 : 0.62));

    // Tail fin
    ctx.fillStyle = sp.finColor;
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, 0);
    ctx.lineTo(-r * 1.5, -r * 0.6 + wag * 5 * sc);
    ctx.lineTo(-r * 1.28, wag * 2.5 * sc);
    ctx.lineTo(-r * 1.5, r * 0.6 + wag * 5 * sc);
    ctx.closePath(); ctx.fill();

    // Long firefish antenna dorsal fin!
    if (sp.shape === 'dart') {
      ctx.strokeStyle = sp.finColor; ctx.lineWidth = 2.6 * sc; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(r * 0.15, -r * tall); ctx.quadraticCurveTo(-r * 0.2, -r * 1.25, -r * 0.75, -r * 0.95); ctx.stroke();
    }

    // Main body
    ctx.fillStyle = sp.bodyColor;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * tall, 0, 0, Math.PI * 2); ctx.fill();

    // Species markings
    ctx.save();
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * tall, 0, 0, Math.PI * 2); ctx.clip();
    if (sp.id === 'blue_tang') {
      ctx.fillStyle = sp.accentColor;
      ctx.beginPath(); ctx.ellipse(-r * 0.12, -r * 0.24, r * 0.65, r * 0.34, 0.1, 0, Math.PI * 2); ctx.fill();
    } else if (sp.id === 'sergeant' || sp.id === 'butterfly') {
      ctx.fillStyle = sp.accentColor;
      for (const bx of [-r * 0.42, 0, r * 0.42]) {
        ctx.fillRect(bx - r * 0.08, -r, r * 0.16, r * 2);
      }
    } else if (sp.shape === 'dart') {
      const grad = ctx.createLinearGradient(-r, 0, r, 0);
      grad.addColorStop(0, sp.finColor);
      grad.addColorStop(0.55, sp.accentColor);
      grad.addColorStop(1, sp.bodyColor);
      ctx.fillStyle = grad;
      ctx.fillRect(-r, -r, r * 2, r * 2);
    }
    ctx.restore();

    this._drawEye(ctx, r * 0.58, -r * 0.12, 3 * sc);
  }

  _drawPufferfish(ctx, sp, sc, wag, puff) {
    const r = 17 * sc * puff;
    // Cute tiny fluttering tail
    ctx.fillStyle = sp.finColor;
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, 0);
    ctx.lineTo(-r * 1.28, -r * 0.35 + wag * 3 * sc);
    ctx.lineTo(-r * 1.28, r * 0.35 + wag * 3 * sc);
    ctx.closePath(); ctx.fill();

    // Spines when puffed up!
    if (puff > 1.08) {
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2 * sc;
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.82);
        ctx.lineTo(Math.cos(a) * r * 1.18, Math.sin(a) * r * 1.08);
        ctx.stroke();
      }
    }

    // Plump golden-cream body
    ctx.fillStyle = sp.bodyColor;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * (0.78 + (puff - 1) * 0.32), 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath(); ctx.ellipse(r * 0.05, r * 0.28, r * 0.78, r * 0.46, 0, 0, Math.PI); ctx.fill();

    // Cute spots
    ctx.fillStyle = 'rgba(146, 64, 14, 0.38)';
    for (const [sx, sy] of [[-0.4, -0.3], [-0.05, -0.42], [0.25, -0.35], [-0.25, 0]]) {
      ctx.beginPath(); ctx.arc(sx * r, sy * r, 2.8 * sc, 0, Math.PI * 2); ctx.fill();
    }
    this._drawEye(ctx, r * 0.56, -r * 0.15, (puff > 1.1 ? 4.4 : 3.4) * sc);
    // Tiny cute smile
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.6 * sc;
    ctx.beginPath(); ctx.arc(r * 0.82, r * 0.1, 3 * sc, 0.2 * Math.PI, 0.9 * Math.PI); ctx.stroke();
  }

  _drawJellyfish(ctx, sp, sc, wag, n) {
    const r = 18 * sc;
    const pulse = Math.sin(wag * 1.2) * 0.14;
    // Flowing translucent glowing tentacles
    for (let i = -2; i <= 2; i++) {
      ctx.strokeStyle = n > 0.4 ? 'rgba(103, 232, 249, 0.78)' : 'rgba(232, 121, 249, 0.62)';
      ctx.lineWidth = 2.2 * sc;
      ctx.beginPath();
      ctx.moveTo(i * r * 0.28, r * 0.1);
      ctx.bezierCurveTo(
        i * r * 0.35 + Math.sin(this.time * 3 + i) * 9 * sc, r * 0.8,
        i * r * 0.2 - Math.sin(this.time * 3 + i) * 9 * sc, r * 1.45,
        i * r * 0.25 + Math.sin(this.time * 2.5 + i) * 7 * sc, r * 2.0
      );
      ctx.stroke();
    }
    // Translucent luminous bell dome
    const bellG = ctx.createRadialGradient(0, -r * 0.45, 2, 0, 0, r * 1.1);
    bellG.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
    bellG.addColorStop(0.45, n > 0.4 ? 'rgba(103, 232, 249, 0.75)' : 'rgba(192, 132, 252, 0.72)');
    bellG.addColorStop(1, 'rgba(232, 121, 249, 0.42)');
    ctx.fillStyle = bellG;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * (1 + pulse), r * (0.78 - pulse * 0.6), 0, Math.PI, 0);
    ctx.quadraticCurveTo(0, r * 0.25, -r * (1 + pulse), 0);
    ctx.fill();
  }

  _drawSeaTurtle(ctx, sp, sc, wag) {
    const r = 19 * sc;
    const flap = Math.sin(wag * 1.1) * 0.45;
    // Back flipper
    ctx.fillStyle = sp.finColor;
    ctx.beginPath(); ctx.ellipse(-r * 0.85, r * 0.35, r * 0.42, r * 0.18, 0.4, 0, Math.PI * 2); ctx.fill();
    // Graceful head
    ctx.fillStyle = sp.finColor;
    ctx.beginPath(); ctx.ellipse(r * 1.12, -r * 0.05, r * 0.38, r * 0.26, -0.1, 0, Math.PI * 2); ctx.fill();
    this._drawEye(ctx, r * 1.24, -r * 0.12, 2.4 * sc);
    // Patterned emerald carapace shell
    ctx.fillStyle = sp.accentColor;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.08, r * 0.96, r * 0.56, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = sp.bodyColor;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.12, r * 0.82, r * 0.44, 0, Math.PI, 0); ctx.fill();
    // Underbelly
    ctx.fillStyle = '#d1fae5';
    ctx.beginPath(); ctx.ellipse(0, r * 0.04, r * 0.86, r * 0.22, 0, 0, Math.PI); ctx.fill();
    // Iconic flapping front flipper!
    ctx.save();
    ctx.translate(r * 0.36, r * 0.14);
    ctx.rotate(0.45 + flap);
    ctx.fillStyle = sp.finColor;
    ctx.beginPath(); ctx.ellipse(0, r * 0.42, r * 0.24, r * 0.58, -0.18, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  _drawReefShark(ctx, sp, sc, wag) {
    const r = 21 * sc;
    // Sweeping crescent shark tail
    ctx.fillStyle = sp.bodyColor;
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, 0);
    ctx.lineTo(-r * 1.65, -r * 0.65 + wag * 5 * sc);
    ctx.lineTo(-r * 1.25, wag * 2 * sc);
    ctx.lineTo(-r * 1.5, r * 0.42 + wag * 4 * sc);
    ctx.closePath(); ctx.fill();
    // Iconic tall curved dorsal fin with black tip!
    ctx.beginPath();
    ctx.moveTo(r * 0.18, -r * 0.34); ctx.quadraticCurveTo(-r * 0.1, -r * 1.0, -r * 0.32, -r * 0.32); ctx.closePath(); ctx.fill();
    ctx.fillStyle = sp.finColor;
    ctx.beginPath(); ctx.arc(-r * 0.08, -r * 0.72, 3.2 * sc, 0, Math.PI * 2); ctx.fill();
    // Sleek torpedo body
    ctx.fillStyle = sp.bodyColor;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.15, r * 0.36, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = sp.accentColor;
    ctx.beginPath(); ctx.ellipse(r * 0.1, r * 0.14, r * 0.95, r * 0.18, 0, 0, Math.PI); ctx.fill();
    // Pectoral fin
    ctx.fillStyle = sp.bodyColor;
    ctx.beginPath(); ctx.moveTo(r * 0.28, r * 0.15); ctx.lineTo(-r * 0.12, r * 0.68); ctx.lineTo(-r * 0.04, r * 0.18); ctx.closePath(); ctx.fill();
    this._drawEye(ctx, r * 0.78, -r * 0.08, 2.2 * sc);
  }

  _drawMantaRay(ctx, sp, sc, wag) {
    const r = 20 * sc;
    const flap = Math.sin(wag * 1.1) * 10 * sc;
    // Long whip tail
    ctx.strokeStyle = sp.bodyColor; ctx.lineWidth = 2.4 * sc;
    ctx.beginPath(); ctx.moveTo(-r * 0.8, 0); ctx.quadraticCurveTo(-r * 1.6, flap * 0.4, -r * 2.1, -flap * 0.3); ctx.stroke();
    // Majestic gliding wings!
    ctx.fillStyle = sp.bodyColor;
    ctx.beginPath();
    ctx.moveTo(r * 0.95, 0);
    ctx.quadraticCurveTo(r * 0.15, -r * 1.15 + flap, -r * 0.85, 0);
    ctx.quadraticCurveTo(r * 0.15, r * 1.15 - flap, r * 0.95, 0);
    ctx.fill();
    // Glowing cyan wing accents
    ctx.fillStyle = sp.accentColor;
    ctx.beginPath(); ctx.ellipse(r * 0.1, r * 0.12, r * 0.55, r * 0.24, 0, 0, Math.PI * 2); ctx.fill();
    this._drawEye(ctx, r * 0.66, -r * 0.15, 2.2 * sc);
  }

  _drawWhaleShark(ctx, sp, sc, wag, n) {
    const r = 22 * sc;
    // Huge sweeping tail
    ctx.fillStyle = sp.bodyColor;
    ctx.beginPath();
    ctx.moveTo(-r * 1.0, 0);
    ctx.lineTo(-r * 1.75, -r * 0.62 + wag * 5 * sc);
    ctx.lineTo(-r * 1.38, wag * 2 * sc);
    ctx.lineTo(-r * 1.62, r * 0.48 + wag * 4 * sc);
    ctx.closePath(); ctx.fill();
    // Dorsal fin
    ctx.beginPath(); ctx.moveTo(-r * 0.08, -r * 0.38); ctx.lineTo(-r * 0.38, -r * 0.88); ctx.lineTo(-r * 0.55, -r * 0.32); ctx.closePath(); ctx.fill();
    // Massive gentle rounded body
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.24, r * 0.44, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath(); ctx.ellipse(r * 0.1, r * 0.18, r * 1.05, r * 0.22, 0, 0, Math.PI); ctx.fill();
    // Iconic Starry Blue-Tears Spots along back!
    ctx.fillStyle = n > 0.35 ? '#67e8f9' : '#bae6fd';
    for (let sx = -0.85; sx <= 0.72; sx += 0.26) {
      for (let sy = -0.26; sy <= -0.02; sy += 0.14) {
        ctx.beginPath(); ctx.arc(sx * r, sy * r, 2.1 * sc, 0, Math.PI * 2); ctx.fill();
      }
    }
    this._drawEye(ctx, r * 0.92, -r * 0.06, 2.2 * sc);
  }

  _drawSeahorse(ctx, sp, sc, wag) {
    const r = 15 * sc;
    ctx.strokeStyle = sp.bodyColor;
    ctx.lineWidth = 5.5 * sc;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.75);
    ctx.bezierCurveTo(r * 0.55, -r * 0.3, -r * 0.45, r * 0.35, r * 0.1, r * 0.95);
    ctx.arc(-r * 0.12, r * 0.92, r * 0.22, 0, Math.PI * 1.2);
    ctx.stroke();
    // Head + tubular snout
    ctx.fillStyle = sp.bodyColor;
    ctx.beginPath(); ctx.arc(r * 0.08, -r * 0.82, r * 0.36, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(r * 0.32, -r * 0.9, r * 0.42, r * 0.18);
    // Fluttering tiny back fin
    ctx.fillStyle = sp.accentColor;
    ctx.beginPath(); ctx.ellipse(-r * 0.36, -r * 0.1, r * 0.22, r * 0.32, wag * 0.25, 0, Math.PI * 2); ctx.fill();
    this._drawEye(ctx, r * 0.18, -r * 0.88, 2.1 * sc);
  }

  _drawShrimp(ctx, sp, sc, wag) {
    const r = 14 * sc;
    // Long playful white antennae!
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2 * sc;
    ctx.beginPath();
    ctx.moveTo(r * 0.65, -r * 0.1); ctx.quadraticCurveTo(r * 1.2, -r * 0.9 + wag * 3, r * 1.7, -r * 0.7);
    ctx.moveTo(r * 0.65, 0); ctx.quadraticCurveTo(r * 1.3, -r * 0.3 - wag * 2, r * 1.8, r * 0.1);
    ctx.stroke();
    ctx.fillStyle = sp.bodyColor;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.85, r * 0.32, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-r * 0.35, -r * 0.28, r * 0.2, r * 0.56);
    ctx.fillRect(r * 0.12, -r * 0.28, r * 0.2, r * 0.56);
    this._drawEye(ctx, r * 0.58, -r * 0.12, 1.8 * sc);
  }

  _drawStarfish(ctx, sp, sc) {
    const r = 15 * sc;
    ctx.fillStyle = sp.bodyColor;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.44;
      const px = Math.cos(a) * rad, py = Math.sin(a) * rad * 0.72;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = sp.accentColor;
    ctx.beginPath(); ctx.arc(0, 0, 3 * sc, 0, Math.PI * 2); ctx.fill();
  }

  _drawEye(ctx, x, y, r) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(x + r * 0.22, y, r * 0.56, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x + r * 0.35, y - r * 0.22, r * 0.24, 0, Math.PI * 2); ctx.fill();
  }

  _drawRipples(ctx) {
    for (const r of this.tank.ripples) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, r.life);
      ctx.strokeStyle = r.col;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  _drawAlgae(ctx, W, H) {
    for (const a of this.tank.algae) {
      const ax = a.x * W, ay = a.y * H;
      const g = ctx.createRadialGradient(ax, ay, 2, ax, ay, a.r);
      g.addColorStop(0, `rgba(74, 222, 128, ${a.alpha * 0.72})`);
      g.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(ax, ay, a.r, 0, Math.PI * 2); ctx.fill();
    }
  }

  _drawSurfaceAndGlassFrame(ctx, W, H) {
    // Rippling water surface meniscus at top
    ctx.save();
    ctx.strokeStyle = this.nightMix > 0.5 ? 'rgba(56, 189, 248, 0.45)' : 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 28) {
      const y = 10 + Math.sin(x * 0.02 + this.time * 2.2) * 3.5;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Soft glass inner bevel reflection along edges
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.14)';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, W - 8, H - 8);
    ctx.restore();
  }

  _drawPopups(ctx) {
    for (const p of this.tank.popups) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life);
      ctx.font = '800 13px system-ui, "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(4, 16, 36, 0.85)';
      ctx.fillText(p.text, p.x + 1, p.y + 1);
      ctx.fillStyle = p.col;
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
  }
}
