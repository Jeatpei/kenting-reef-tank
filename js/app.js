// js/app.js — 墾丁星光海生館主控制器（餵食、逗魚、刷玻璃、夜光藍燈、商店圖鑑、沙盒與純粹觀賞模式）

import { SPECIES, DECORS } from './species.js';
import { ReefTank } from './tank.js';
import { ReefRenderer } from './renderer.js';
import { ReefAudio } from './sfx.js';

const canvas = document.getElementById('reef-canvas');
const tank = new ReefTank();
const renderer = new ReefRenderer(canvas, tank);
const sfx = new ReefAudio();

const el = {
  statPearls: document.getElementById('stat-pearls'),
  statCount: document.getElementById('stat-count'),
  statClean: document.getElementById('stat-clean'),
  statDex: document.getElementById('stat-dex'),

  btnLightDay: document.getElementById('btn-light-day'),
  btnLightSunset: document.getElementById('btn-light-sunset'),
  btnLightNight: document.getElementById('btn-light-night'),
  btnBubbles: document.getElementById('btn-bubbles'),
  btnAmbience: document.getElementById('btn-ambience'),
  btnSandbox: document.getElementById('btn-sandbox'),
  btnSnap: document.getElementById('btn-snap'),
  btnZen: document.getElementById('btn-zen'),
  btnZenExit: document.getElementById('btn-zen-exit'),

  toastBanner: document.getElementById('toast-banner'),
  modeTip: document.getElementById('mode-tip'),
  btnShop: document.getElementById('btn-shop'),

  shopModal: document.getElementById('shop-modal'),
  btnCloseShop: document.getElementById('btn-close-shop'),
  modalPearls: document.getElementById('modal-pearls'),
  tabFish: document.getElementById('tab-fish'),
  tabDecor: document.getElementById('tab-decor'),
  tabDex: document.getElementById('tab-dex'),
  btnClearDecor: document.getElementById('btn-clear-decor'),
  btnMute: document.getElementById('btn-mute'),
  btnResetTank: document.getElementById('btn-reset-tank')
};

const MODE_TIPS = {
  feed:  '🍤 點擊水中任意處撒飼料，看魚群搶食長大、掉落發光珍珠！',
  tease: '👆 輕點或滑動逗魚！魚兒會游過來跟著你，點微笑河豚還會氣噗噗鼓成氣球喔！',
  clean: '🧽 按住滑過玻璃角落的青苔，把魚缸擦得閃閃發亮領珍珠獎金！'
};

let activeMode = 'feed';
let activeShopTab = 'fish';
let toastTimer = null;

function showToast(msg, ms = 2400) {
  el.toastBanner.textContent = msg;
  el.toastBanner.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.toastBanner.hidden = true; }, ms);
}

// Ecosystem sound & UI callbacks
tank.onEat = () => {
  sfx.playBubblePop(1.25);
  syncHUD();
};
tank.onPearlCollect = () => {
  sfx.playPearlChime();
  syncHUD();
};
tank.onBreed = (sp) => {
  sfx.playBreedFanfare();
  showToast(`👶 太棒了！魚缸新誕生了一隻小「${sp.name}」寶寶！`, 3400);
  syncHUD();
};
tank.onPuff = () => {
  sfx.playWaterPlop();
};

function syncHUD() {
  const pearlText = tank.sandboxMode ? '∞ 沙盒' : tank.pearls.toLocaleString();
  el.statPearls.textContent = pearlText;
  el.modalPearls.textContent = pearlText;
  el.statCount.textContent = tank.creatures.length;
  el.statClean.textContent = `${tank.cleanliness}%`;
  const unlocked = Object.keys(tank.discovered || {}).length;
  el.statDex.textContent = `${unlocked}/${SPECIES.length}`;

  [el.btnLightDay, el.btnLightSunset, el.btnLightNight].forEach((b) => {
    b.classList.toggle('active', b.dataset.light === tank.lightMode);
  });
  el.btnBubbles.classList.toggle('active-sky', tank.bubblerOn);
  el.btnSandbox.classList.toggle('active-pink', tank.sandboxMode);
}

function selectMode(mode) {
  activeMode = mode;
  document.querySelectorAll('.mode-btn[data-mode]').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === mode);
  });
  el.modeTip.textContent = MODE_TIPS[mode] || '';
}

document.querySelectorAll('.mode-btn[data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => selectMode(btn.dataset.mode));
});

// Canvas Pointer Interactions (Feed / Tease / Clean + Click Floating Pearls anytime!)
let dragging = false;

function getPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  const pos = getPos(e);
  // Clicking directly on a glowing floating pearl always collects it!
  const collected = tank.collectPearlNear(pos.x, pos.y, 34);
  if (collected > 0) return;

  if (activeMode === 'feed') {
    tank.dropFood(pos.x, pos.y);
    sfx.playWaterPlop();
  } else if (activeMode === 'tease') {
    tank.teaseAt(pos.x, pos.y);
    sfx.playBubblePop(0.9);
  } else if (activeMode === 'clean') {
    tank.cleanAt(pos.x, pos.y);
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const pos = getPos(e);
  if (activeMode === 'tease') {
    tank.teasePos = pos;
    tank.teaseTimer = 1.6;
  } else if (activeMode === 'clean') {
    tank.cleanAt(pos.x, pos.y);
  }
});

window.addEventListener('pointerup', () => { dragging = false; });

// Lighting & Audio Controls
[el.btnLightDay, el.btnLightSunset, el.btnLightNight].forEach((b) => {
  b.addEventListener('click', () => {
    tank.lightMode = b.dataset.light;
    tank.save();
    syncHUD();
    const msg = {
      day: '☀️ 已切換「墾丁碧海晴空」陽光水柱模式',
      sunset: '🌇 已切換「關山夕陽餘暉」暖金海洋光影',
      night: '🌌 已開啟「深夜夜光藍燈」！快看水母、珊瑚與鯨鯊發光！'
    };
    showToast(msg[tank.lightMode], 2400);
  });
});

el.btnBubbles.addEventListener('click', () => {
  tank.bubblerOn = !tank.bubblerOn;
  tank.save();
  syncHUD();
  showToast(tank.bubblerOn ? '🫧 打氣機氣泡：開' : '🫧 打氣機氣泡：關', 1400);
});

el.btnAmbience.addEventListener('click', () => {
  const on = sfx.toggleAmbience();
  el.btnAmbience.classList.toggle('active-sky', on);
  showToast(on ? '🌊 已開啟療癒深海氣泡水聲' : '🌊 已關閉深海白噪音', 1600);
});

el.btnSandbox.addEventListener('click', () => {
  tank.sandboxMode = !tank.sandboxMode;
  tank.save();
  syncHUD();
  if (!el.shopModal.hidden) renderShopTabs();
  showToast(
    tank.sandboxMode
      ? '🎨 已開啟「自由養殖沙盒」！無限珍珠免費放養鯨鯊、鬼蝠魟、綠蠵龜與全珊瑚造景！'
      : '🐚 已切回「珍珠經營養殖模式」',
    3000
  );
});

el.btnSnap.addEventListener('click', () => {
  const link = document.createElement('a');
  link.download = `kenting-reef-tank-${tank.lightMode}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  showToast('📸 已拍下你的墾丁珊瑚礁海生館美照！', 2200);
});

// Pure Zen Display Mode (hides all HUD chrome cleanly on iPhone, iPad & Desktop!)
el.btnZen.addEventListener('click', () => {
  document.body.classList.add('is-zen');
  el.btnZenExit.hidden = false;
});

function exitZen() {
  document.body.classList.remove('is-zen');
  el.btnZenExit.hidden = true;
}
el.btnZenExit.addEventListener('click', exitZen);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('is-zen')) exitZen();
});

// =========================================================
// Shop, Reef Decor & 16-Species Marine Dex Modal
// =========================================================
function renderShopTabs() {
  syncHUD();
  // Count owned per species
  const ownedCounts = {};
  for (const c of tank.creatures) ownedCounts[c.speciesId] = (ownedCounts[c.speciesId] || 0) + 1;

  // 1. Fish Store
  el.tabFish.innerHTML = SPECIES.map((sp) => {
    const owned = ownedCounts[sp.id] || 0;
    const priceLabel = tank.sandboxMode ? '∞ 免費放養' : `🐚 ${sp.cost} 放養`;
    return `
      <div class="shop-item">
        <div>
          <div class="si-top">
            <span class="si-ico">${sp.emoji}</span>
            <div>
              <span class="si-name">${sp.name}</span>
              <span class="si-badge rare-${sp.rarity}">${sp.rarity}</span>
            </div>
          </div>
          <p class="si-lore" style="margin-top:6px;">${sp.lore}</p>
        </div>
        <div class="si-foot">
          <span class="si-owned">缸內：${owned} 隻</span>
          <button class="hud-btn active" data-buy-fish="${sp.id}" type="button">${priceLabel}</button>
        </div>
      </div>
    `;
  }).join('');

  el.tabFish.querySelectorAll('[data-buy-fish]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = tank.spawnCreature(btn.dataset.buyFish);
      if (res.ok) {
        sfx.playPearlChime();
        showToast(`✨ 歡迎新夥伴「${res.species.emoji} ${res.species.name}」游進珊瑚礁！`, 2200);
        renderShopTabs();
      } else {
        showToast(res.reason, 2200);
      }
    });
  });

  // 2. Coral Decor Store
  const decorCounts = {};
  for (const d of tank.decors) decorCounts[d.type] = (decorCounts[d.type] || 0) + 1;

  el.tabDecor.innerHTML = DECORS.map((d) => {
    const cnt = decorCounts[d.id] || 0;
    const priceLabel = tank.sandboxMode ? '∞ 免費擺放' : `🐚 ${d.cost} 擺放`;
    return `
      <div class="shop-item">
        <div>
          <div class="si-top">
            <span class="si-ico">${d.icon}</span>
            <div class="si-name">${d.name}</div>
          </div>
          <p class="si-lore" style="margin-top:6px;">${d.desc}</p>
        </div>
        <div class="si-foot">
          <span class="si-owned">已擺放：${cnt} 座</span>
          <button class="hud-btn active-sky" data-buy-decor="${d.id}" type="button">${priceLabel}</button>
        </div>
      </div>
    `;
  }).join('');

  el.tabDecor.querySelectorAll('[data-buy-decor]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = tank.addDecor(btn.dataset.buyDecor);
      if (res.ok) {
        sfx.playWaterPlop();
        showToast(`🪸 已在海底擺放「${res.spec.name}」！`, 2000);
        renderShopTabs();
      } else {
        showToast(res.reason, 2200);
      }
    });
  });

  // 3. 16-Species Marine Dex
  el.tabDex.innerHTML = SPECIES.map((sp) => {
    const ever = (tank.discovered && tank.discovered[sp.id]) || 0;
    const unlocked = ever > 0;
    return `
      <div class="shop-item ${unlocked ? '' : 'locked'}">
        <div class="si-top">
          <span class="si-ico">${unlocked ? sp.emoji : '❓'}</span>
          <div>
            <span class="si-name">${unlocked ? sp.name : '尚未發現物種'}</span>
            <span class="si-badge rare-${sp.rarity}">${sp.rarity}</span>
          </div>
        </div>
        <p class="si-lore" style="margin-top:6px;">${unlocked ? sp.lore : '在商店放養即可點亮這項台灣海洋圖鑑！'}</p>
        <div class="si-owned">${unlocked ? `累計飼養過 ${ever} 隻｜珍珠產值 🐚 ${sp.pearlVal}` : '未收集'}</div>
      </div>
    `;
  }).join('');
}

function switchShopTab(tab) {
  activeShopTab = tab;
  document.querySelectorAll('.modal-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  el.tabFish.hidden = tab !== 'fish';
  el.tabDecor.hidden = tab !== 'decor';
  el.tabDex.hidden = tab !== 'dex';
}

document.querySelectorAll('.modal-tab').forEach((btn) => {
  btn.addEventListener('click', () => switchShopTab(btn.dataset.tab));
});

el.btnShop.addEventListener('click', () => {
  renderShopTabs();
  switchShopTab(activeShopTab);
  el.shopModal.hidden = false;
});
el.btnCloseShop.addEventListener('click', () => { el.shopModal.hidden = true; });
el.shopModal.addEventListener('click', (e) => {
  if (e.target === el.shopModal) el.shopModal.hidden = true;
});

el.btnClearDecor.addEventListener('click', () => {
  if (!tank.decors.length) { showToast('海底目前沒有造景喔！', 1600); return; }
  const removed = tank.decors.pop();
  tank.save();
  renderShopTabs();
  showToast('🧹 已移除最後一座造景！', 1600);
});

el.btnMute.addEventListener('click', () => {
  sfx.setMuted(!sfx.muted);
  el.btnMute.textContent = sfx.muted ? '🔇 音效：關' : '🔊 音效：開';
  el.btnAmbience.classList.toggle('active-sky', sfx.ambienceOn);
});

el.btnResetTank.addEventListener('click', () => {
  if (confirm('確定要重置回「墾丁初心珊瑚礁」嗎？')) {
    tank.initStarterReef();
    renderShopTabs();
    el.shopModal.hidden = true;
    showToast('🐠 歡迎回到全新的墾丁珊瑚礁水族箱！');
  }
});

// =========================================================
// Main 60fps Loop
// =========================================================
let lastNow = performance.now();
let hudAcc = 0;

function frame(now) {
  const dt = Math.min(0.06, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;

  tank.update(dt);
  renderer.render(dt);

  hudAcc += dt;
  if (hudAcc >= 0.5) {
    hudAcc = 0;
    syncHUD();
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => renderer.resize());
renderer.resize();
syncHUD();
selectMode('feed');
requestAnimationFrame(frame);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
