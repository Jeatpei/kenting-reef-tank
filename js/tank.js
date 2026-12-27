// js/tank.js — 24小時活生態珊瑚礁模擬引擎（Boids群游AI、撒飼料搶食成長繁殖、逗魚河豚鼓氣、水質刷玻璃與自動存檔）

import { SPECIES, SPECIES_MAP, DECOR_MAP } from './species.js';

export const SAVE_KEY = 'kenting_reef_tank_v1';

export class ReefTank {
  constructor() {
    this.w = 1200;
    this.h = 720;

    this.pearls = 180;
    this.sandboxMode = false;
    this.lightMode = 'day'; // 'day' | 'sunset' | 'night'
    this.bubblerOn = true;
    this.cleanliness = 96; // 0..100

    this.creatures = [];
    this.decors = [];
    this.discovered = {}; // { speciesId: totalEverOwned }

    // Dynamic transient entities
    this.foods = [];
    this.bubbles = [];
    this.ripples = [];
    this.floatingPearls = [];
    this.popups = [];
    this.algae = [];
    this.plankton = Array.from({ length: 48 }, () => ({
      x: Math.random(),
      y: 0.08 + Math.random() * 0.82,
      r: 1.0 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.008,
      vy: (Math.random() - 0.5) * 0.005,
      phase: Math.random() * Math.PI * 2,
      col: ['#67e8f9', '#e879f9', '#fde047', '#5eead4'][Math.floor(Math.random() * 4)]
    }));

    // Finger/mouse tease target
    this.teasePos = null;
    this.teaseTimer = 0;

    // Callbacks
    this.onEat = null;
    this.onPearlCollect = null;
    this.onBreed = null;
    this.onPuff = null;

    this._bubbleAcc = 0;
    this._algaeAcc = 0;
    this._pearlAcc = 0;
    this._saveAcc = 0;

    if (!this.load()) {
      this.initStarterReef();
    }
  }

  setViewport(w, h) {
    this.w = Math.max(320, w);
    this.h = Math.max(320, h);
  }

  initStarterReef() {
    this.pearls = 200;
    this.cleanliness = 98;
    this.creatures = [];
    this.decors = [];
    this.discovered = {};
    this.algae = [];
    this.foods = [];
    this.floatingPearls = [];

    // Lush starter Kenting coral garden!
    this.decors = [
      { id: 'd1', type: 'kelp',      x: 0.10, scale: 1.08 },
      { id: 'd2', type: 'anemone',   x: 0.22, scale: 1.0 },
      { id: 'd3', type: 'staghorn',  x: 0.34, scale: 1.05 },
      { id: 'd4', type: 'shipwreck', x: 0.52, scale: 1.0 },
      { id: 'd5', type: 'brain',     x: 0.68, scale: 1.0 },
      { id: 'd6', type: 'volcano',   x: 0.80, scale: 0.95 },
      { id: 'd7', type: 'clam',      x: 0.90, scale: 0.95 }
    ];

    // Vibrant starter Taiwan marine community!
    const starter = [
      'clownfish', 'clownfish',
      'blue_tang', 'yellow_tang',
      'blue_damsel', 'blue_damsel', 'blue_damsel',
      'puffer',
      'jellyfish',
      'turtle',
      'shrimp'
    ];
    for (const spId of starter) {
      this.spawnCreature(spId, { free: true, startAdult: spId === 'turtle' });
    }
    // Seed 2 tiny subtle algae spots near glass edges so cleaning mode is fun right away
    this.algae = [
      { x: 0.06, y: 0.22, r: 16, alpha: 0.45 },
      { x: 0.93, y: 0.34, r: 18, alpha: 0.48 }
    ];
    this.save();
  }

  spawnCreature(speciesId, opts = {}) {
    const sp = SPECIES_MAP[speciesId];
    if (!sp) return { ok: false, reason: '找不到這個海洋生物' };
    if (this.creatures.length >= 45) return { ok: false, reason: '魚缸生態已達 45 隻上限囉！讓魚兒保持舒適空間吧' };

    if (!opts.free && !this.sandboxMode) {
      if (this.pearls < sp.cost) {
        return { ok: false, reason: `珍珠貝幣不足（需要 🐚 ${sp.cost}，快餵魚或收集發光珍珠！）` };
      }
      this.pearls -= sp.cost;
    }

    const dir = Math.random() < 0.5 ? 1 : -1;
    const minY = sp.zone[0], maxY = sp.zone[1];
    const cy = opts.yNorm !== undefined ? opts.yNorm : (minY + Math.random() * (maxY - minY));
    const cx = opts.xNorm !== undefined ? opts.xNorm : (0.14 + Math.random() * 0.72);
    const stage = opts.startAdult ? 1 : (opts.isBaby ? 0 : 0);

    const c = {
      uid: 'c_' + Date.now() + '_' + Math.floor(Math.random() * 9999),
      speciesId,
      x: cx * this.w,
      y: cy * this.h,
      vx: dir * sp.speed * (0.45 + Math.random() * 0.35),
      vy: (Math.random() - 0.5) * 14,
      facing: dir,
      tailPhase: Math.random() * Math.PI * 2,
      meals: stage === 1 ? 5 : 0, // 0..3幼魚, 4..9成魚, 10+巨無霸!
      happiness: 85,
      puffTimer: 0,
      breedCd: 30 + Math.random() * 30,
      scaleMult: stage === 1 ? 1.0 : (opts.isBaby ? 0.65 : 0.85)
    };
    this.creatures.push(c);
    this.discovered[speciesId] = (this.discovered[speciesId] || 0) + 1;
    this.save();
    return { ok: true, creature: c, species: sp };
  }

  getGrowthStage(c) {
    if (c.meals >= 10) return { label: '巨無霸', scale: 1.22 };
    if (c.meals >= 4)  return { label: '成魚',   scale: 1.0 };
    return { label: '幼魚', scale: 0.78 };
  }

  addDecor(decorId, xNorm = null) {
    const spec = DECOR_MAP[decorId];
    if (!spec) return { ok: false, reason: '未知造景' };
    if (this.decors.length >= 16) return { ok: false, reason: '海底珊瑚造景已達 16 座上限囉！' };
    if (!this.sandboxMode) {
      if (this.pearls < spec.cost) return { ok: false, reason: `珍珠貝幣不足（需要 🐚 ${spec.cost}）` };
      this.pearls -= spec.cost;
    }
    const x = xNorm !== null ? Math.max(0.06, Math.min(0.94, xNorm)) : (0.12 + Math.random() * 0.76);
    this.decors.push({
      id: 'd_' + Date.now() + '_' + Math.floor(Math.random() * 999),
      type: decorId,
      x,
      scale: 0.92 + Math.random() * 0.22
    });
    this.save();
    return { ok: true, spec };
  }

  removeDecorNear(px) {
    const xNorm = px / this.w;
    let bestIdx = -1;
    let bestDist = 0.06;
    this.decors.forEach((d, i) => {
      const dist = Math.abs(d.x - xNorm);
      if (dist < bestDist) { bestDist = dist; bestIdx = i; }
    });
    if (bestIdx >= 0) {
      const removed = this.decors.splice(bestIdx, 1)[0];
      const spec = DECOR_MAP[removed.type];
      if (spec && !this.sandboxMode) this.pearls += Math.round(spec.cost * 0.6);
      this.save();
      return { ok: true, spec };
    }
    return { ok: false };
  }

  dropFood(px, py) {
    const count = 3;
    const colors = ['#fb923c', '#facc15', '#4ade80', '#f472b6'];
    for (let i = 0; i < count; i++) {
      this.foods.push({
        x: px + (Math.random() - 0.5) * 26,
        y: Math.max(24, py + (Math.random() - 0.5) * 14),
        vx: (Math.random() - 0.5) * 16,
        vy: 18 + Math.random() * 14,
        r: 3.4 + Math.random() * 1.4,
        col: colors[Math.floor(Math.random() * colors.length)],
        life: 16
      });
    }
    this.addRipple(px, py, '#fde68a');
    if (this.foods.length > 45) this.foods.splice(0, this.foods.length - 45);
  }

  teaseAt(px, py) {
    this.teasePos = { x: px, y: py };
    this.teaseTimer = 2.6;
    this.addRipple(px, py, '#7dd3fc');

    // Check if near any pufferfish -> adorable puff up! Or tap floating pearl to collect!
    this.collectPearlNear(px, py, 36);

    for (const c of this.creatures) {
      const sp = SPECIES_MAP[c.speciesId];
      if (!sp) continue;
      const dist = Math.hypot(c.x - px, c.y - py);
      if (sp.shape === 'puffer' && dist < 82) {
        c.puffTimer = 4.2;
        this.popups.push({ x: c.x, y: c.y - 26, text: '🐡 噗呼！（生氣氣球！）', col: '#fef08a', life: 1.5 });
        if (this.onPuff) this.onPuff(c);
      } else if (dist < 64) {
        c.happiness = Math.min(100, c.happiness + 4);
      }
    }
  }

  cleanAt(px, py) {
    let cleaned = 0;
    for (let i = this.algae.length - 1; i >= 0; i--) {
      const a = this.algae[i];
      const ax = a.x * this.w;
      const ay = a.y * this.h;
      if (Math.hypot(ax - px, ay - py) < a.r + 34) {
        a.alpha -= 0.36;
        if (a.alpha <= 0.08) {
          this.algae.splice(i, 1);
          cleaned++;
        }
      }
    }
    if (cleaned > 0) {
      const bonus = cleaned * 12;
      if (!this.sandboxMode) this.pearls += bonus;
      this.cleanliness = Math.min(100, 100 - this.algae.length * 4);
      this.popups.push({ x: px, y: py - 16, text: `✨ 玻璃閃亮！+🐚 ${bonus}`, col: '#67e8f9', life: 1.4 });
      if (this.onPearlCollect) this.onPearlCollect(bonus);
    }
    return cleaned;
  }

  collectPearlNear(px, py, radius = 34) {
    let gained = 0;
    for (let i = this.floatingPearls.length - 1; i >= 0; i--) {
      const p = this.floatingPearls[i];
      if (Math.hypot(p.x - px, p.y - py) <= radius) {
        gained += p.val;
        this.floatingPearls.splice(i, 1);
      }
    }
    if (gained > 0) {
      if (!this.sandboxMode) this.pearls += gained;
      this.popups.push({ x: px, y: py - 18, text: `+🐚 ${gained}`, col: '#fef08a', life: 1.3 });
      if (this.onPearlCollect) this.onPearlCollect(gained);
      this.save();
    }
    return gained;
  }

  addRipple(x, y, col = '#7dd3fc') {
    this.ripples.push({ x, y, r: 6, maxR: 54, col, life: 1.0 });
  }

  update(dt) {
    const W = this.w, H = this.h;
    const sandTop = H * 0.87;

    if (this.teaseTimer > 0) {
      this.teaseTimer = Math.max(0, this.teaseTimer - dt);
      if (this.teaseTimer === 0) this.teasePos = null;
    }

    // 1. Plankton gentle ocean drift
    for (const pl of this.plankton) {
      pl.x += pl.vx * dt;
      pl.y += pl.vy * dt;
      if (pl.x < 0) pl.x = 1;
      if (pl.x > 1) pl.x = 0;
      if (pl.y < 0.06) pl.y = 0.85;
      if (pl.y > 0.86) pl.y = 0.08;
    }

    // 2. Bubbles from air-stone / volcano / giant clam!
    this._bubbleAcc += dt;
    if (this.bubblerOn && this._bubbleAcc >= 0.14) {
      this._bubbleAcc = 0;
      // Pick a volcano, clam, or default corner diffuser
      const emitters = this.decors.filter((d) => d.type === 'volcano' || d.type === 'clam');
      const srcX = emitters.length && Math.random() < 0.78
        ? emitters[Math.floor(Math.random() * emitters.length)].x * W
        : W * 0.86;
      this.bubbles.push({
        x: srcX + (Math.random() - 0.5) * 18,
        y: sandTop - 6,
        r: 2.2 + Math.random() * 4.5,
        vy: -(42 + Math.random() * 45),
        wobble: Math.random() * Math.PI * 2
      });
    }
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.y += b.vy * dt;
      b.wobble += dt * 3.5;
      b.x += Math.sin(b.wobble) * 14 * dt;
      if (b.y < 14) this.bubbles.splice(i, 1);
    }

    // 3. Food pellets sinking slowly
    for (let i = this.foods.length - 1; i >= 0; i--) {
      const f = this.foods[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vx *= Math.pow(0.92, dt * 6);
      f.life -= dt;
      if (f.y > sandTop + 6) { f.y = sandTop + 6; f.vy = 0; }
      if (f.life <= 0) this.foods.splice(i, 1);
    }

    // 4. Floating collectible Pearls (auto-collect if they reach bottom or stay long so player never loses out!)
    for (let i = this.floatingPearls.length - 1; i >= 0; i--) {
      const p = this.floatingPearls[i];
      p.y += p.vy * dt;
      p.phase += dt * 3;
      p.x += Math.sin(p.phase) * 8 * dt;
      p.life -= dt;
      if (p.y > sandTop - 10) { p.y = sandTop - 10; p.vy = 0; }
      if (p.life <= 0) {
        if (!this.sandboxMode) this.pearls += p.val;
        this.floatingPearls.splice(i, 1);
      }
    }

    // 5. Gradual natural algae (slowed by cleaner shrimp!)
    const shrimps = this.creatures.filter((c) => c.speciesId === 'shrimp').length;
    this._algaeAcc += dt;
    if (this._algaeAcc >= 26 + shrimps * 14 && this.algae.length < 7) {
      this._algaeAcc = 0;
      const onLeft = Math.random() < 0.5;
      this.algae.push({
        x: onLeft ? (0.04 + Math.random() * 0.08) : (0.88 + Math.random() * 0.08),
        y: 0.16 + Math.random() * 0.56,
        r: 15 + Math.random() * 14,
        alpha: 0.42 + Math.random() * 0.25
      });
    }
    this.cleanliness = Math.max(40, 100 - this.algae.length * 6);

    // 6. Periodic passive pearl drop from happy adults & giant clams
    this._pearlAcc += dt;
    if (this._pearlAcc >= 7.5 && this.creatures.length > 0 && this.floatingPearls.length < 10) {
      this._pearlAcc = 0;
      const donor = this.creatures[Math.floor(Math.random() * this.creatures.length)];
      const sp = SPECIES_MAP[donor.speciesId];
      if (sp) {
        this.floatingPearls.push({
          x: donor.x,
          y: donor.y,
          vy: 14,
          val: sp.pearlVal,
          phase: Math.random() * Math.PI * 2,
          life: 14
        });
      }
    }

    // 7. Creature AI (Boids Schooling + Feeding Frenzy + Tease Curiosity + Breeding!)
    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i];
      const sp = SPECIES_MAP[c.speciesId];
      if (!sp) continue;

      if (c.puffTimer > 0) c.puffTimer = Math.max(0, c.puffTimer - dt);
      if (c.breedCd > 0) c.breedCd = Math.max(0, c.breedCd - dt);

      const stage = this.getGrowthStage(c);
      c.scaleMult += (stage.scale - c.scaleMult) * Math.min(1, dt * 3);

      let ax = 0, ay = 0;

      // A) Seek nearest food pellet!
      let targetFood = null;
      let bestFoodD = 290;
      if (sp.shape !== 'starfish') {
        for (const f of this.foods) {
          const d = Math.hypot(f.x - c.x, f.y - c.y);
          if (d < bestFoodD) { bestFoodD = d; targetFood = f; }
        }
      }

      if (targetFood) {
        const dx = targetFood.x - c.x;
        const dy = targetFood.y - c.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        ax += (dx / d) * sp.speed * 3.0;
        ay += (dy / d) * sp.speed * 3.0;
        if (d < sp.size * c.scaleMult + 8) {
          // Gulp!
          const idx = this.foods.indexOf(targetFood);
          if (idx >= 0) this.foods.splice(idx, 1);
          const prevStage = this.getGrowthStage(c).label;
          c.meals += 1;
          c.happiness = Math.min(100, c.happiness + 12);
          const nextStage = this.getGrowthStage(c).label;
          if (prevStage !== nextStage) {
            this.popups.push({ x: c.x, y: c.y - 24, text: `✨ ${sp.name}長成「${nextStage}」！`, col: '#a7f3d0', life: 1.9 });
          }
          // Reward pearl!
          const bonus = Math.max(4, Math.round(sp.pearlVal * 0.7));
          if (!this.sandboxMode) this.pearls += bonus;
          this.popups.push({ x: c.x, y: c.y - 12, text: `😋 +🐚${bonus}`, col: '#fef08a', life: 1.0 });
          if (this.onEat) this.onEat(c, sp);

          // Chance to breed a cute baby fish if 2+ well-fed adults of same species exist!
          if (c.meals >= 5 && c.breedCd <= 0 && this.creatures.length < 40) {
            const partner = this.creatures.find((o) => o !== c && o.speciesId === c.speciesId && o.meals >= 4);
            if (partner && Math.random() < 0.35) {
              c.breedCd = 60;
              partner.breedCd = 60;
              this.spawnCreature(c.speciesId, {
                free: true,
                isBaby: true,
                xNorm: c.x / W,
                yNorm: c.y / H
              });
              this.popups.push({ x: c.x, y: c.y - 34, text: `👶 誕生小${sp.name}寶寶！`, col: '#f9a8d4', life: 2.3 });
              if (this.onBreed) this.onBreed(sp);
            }
          }
        }
      } else if (this.teasePos && sp.shape !== 'starfish') {
        // B) Curious swim toward user's finger/cursor tap!
        const dx = this.teasePos.x - c.x;
        const dy = this.teasePos.y - c.y;
        const d = Math.hypot(dx, dy);
        if (d > 48 && d < 320) {
          ax += (dx / d) * sp.speed * 1.4;
          ay += (dy / d) * sp.speed * 1.4;
        }
      } else if (sp.schooling) {
        // C) Classic Boids Schooling AI (cohesion + alignment + separation with same species!)
        let cx = 0, cy = 0, avx = 0, avy = 0, sepX = 0, sepY = 0, cnt = 0;
        for (let j = 0; j < this.creatures.length; j++) {
          if (i === j) continue;
          const o = this.creatures[j];
          const dx = o.x - c.x;
          const dy = o.y - c.y;
          const d = Math.hypot(dx, dy);
          if (d < 34 && d > 0.1) {
            sepX -= (dx / d) * (34 - d) * 2.2;
            sepY -= (dy / d) * (34 - d) * 2.2;
          }
          if (o.speciesId === c.speciesId && d < 165) {
            cx += o.x; cy += o.y;
            avx += o.vx; avy += o.vy;
            cnt++;
          }
        }
        if (cnt > 0) {
          ax += ((cx / cnt - c.x) * 0.45 + (avx / cnt - c.vx) * 0.5);
          ay += ((cy / cnt - c.y) * 0.45 + (avy / cnt - c.vy) * 0.5);
        }
        ax += sepX;
        ay += sepY;
      }

      // Gentle organic wander & preferred vertical swimming zone
      const minY = sp.zone[0] * H;
      const maxY = sp.zone[1] * H;
      if (c.y < minY) ay += (minY - c.y) * 1.8;
      if (c.y > maxY) ay -= (c.y - maxY) * 1.8;

      // Soft wall turn-around padding
      const pad = 44;
      if (c.x < pad) ax += (pad - c.x) * 3.5;
      if (c.x > W - pad) ax -= (c.x - (W - pad)) * 3.5;

      // Gentle natural cruise wander
      if (sp.shape === 'jelly') {
        const pulse = Math.sin(c.tailPhase * 0.9);
        ay += (pulse > 0.3 ? -26 : 10);
        ax += Math.sin(c.tailPhase * 0.35) * 14;
      } else {
        ax += Math.sin(c.tailPhase * 0.25 + i) * 16;
        ay += Math.cos(c.tailPhase * 0.33 + i) * 11;
      }

      c.vx += ax * dt;
      c.vy += ay * dt;

      // Clamp speed smoothly
      const maxSpd = targetFood ? sp.speed * 1.55 : sp.speed;
      const minSpd = sp.shape === 'starfish' ? 4 : sp.speed * 0.28;
      const curSpd = Math.hypot(c.vx, c.vy) || 1;
      if (curSpd > maxSpd) {
        c.vx = (c.vx / curSpd) * maxSpd;
        c.vy = (c.vy / curSpd) * maxSpd;
      } else if (curSpd < minSpd) {
        c.vx = (c.vx / curSpd) * minSpd;
        c.vy = (c.vy / curSpd) * minSpd;
      }

      c.x = Math.max(18, Math.min(W - 18, c.x + c.vx * dt));
      c.y = Math.max(24, Math.min(H * 0.94, c.y + c.vy * dt));
      if (Math.abs(c.vx) > 4) c.facing = c.vx >= 0 ? 1 : -1;
      c.tailPhase += dt * (3.2 + (curSpd / Math.max(20, sp.speed)) * 5.2);
    }

    // 8. Ripples & Popups
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.r += dt * 75;
      r.life -= dt * 1.4;
      if (r.life <= 0) this.ripples.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.y -= dt * 28;
      p.life -= dt;
      if (p.life <= 0) this.popups.splice(i, 1);
    }

    // Auto-save every 8s
    this._saveAcc += dt;
    if (this._saveAcc >= 8) {
      this._saveAcc = 0;
      this.save();
    }
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        pearls: this.pearls,
        sandboxMode: this.sandboxMode,
        lightMode: this.lightMode,
        bubblerOn: this.bubblerOn,
        discovered: this.discovered,
        decors: this.decors,
        creatures: this.creatures.map((c) => ({
          speciesId: c.speciesId,
          xNorm: Number((c.x / Math.max(320, this.w)).toFixed(3)),
          yNorm: Number((c.y / Math.max(320, this.h)).toFixed(3)),
          meals: c.meals,
          happiness: Math.round(c.happiness)
        }))
      }));
    } catch {
      // ignore quota
    }
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!Array.isArray(d.creatures)) return false;
      this.pearls = typeof d.pearls === 'number' ? d.pearls : 200;
      this.sandboxMode = !!d.sandboxMode;
      this.lightMode = d.lightMode || 'day';
      this.bubblerOn = d.bubblerOn !== false;
      this.discovered = d.discovered || {};
      this.decors = Array.isArray(d.decors) ? d.decors : [];
      this.creatures = [];
      for (const item of d.creatures) {
        const res = this.spawnCreature(item.speciesId, {
          free: true,
          xNorm: item.xNorm,
          yNorm: item.yNorm
        });
        if (res.ok) {
          res.creature.meals = item.meals || 0;
          res.creature.happiness = item.happiness || 85;
          res.creature.scaleMult = this.getGrowthStage(res.creature).scale;
        }
      }
      return true;
    } catch {
      return false;
    }
  }
}
