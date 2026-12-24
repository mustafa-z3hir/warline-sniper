// WARLINE: SNIPER SQUAD — Complete Tactical Sniper + City Reclamation + Base RTS Engine

(() => {
  const SAVE_KEY = 'warline_sniper_squad_v1';

  const DISTRICTS = [
    {
      id: 0,
      name: 'Bölge 1: Liman Kapısı',
      desc: 'İşgal altındaki liman kulelerindeki gözcüleri ve devriyeleri temizle.',
      sky: ['#162436', '#334e68'],
      accent: '#38bdf8',
      enemies: 6,
      types: ['infantry', 'infantry', 'sniper', 'infantry', 'sniper', 'heavy'],
      barrels: 2,
      rewards: { gold: 180, steel: 120, energy: 60 },
    },
    {
      id: 1,
      name: 'Bölge 2: Sanayi Köprüsü',
      desc: 'Köprü hattını tutan zırhlı birlikleri ve devriye ciplerini imha et.',
      sky: ['#2a1f2d', '#7c3f58'],
      accent: '#fb923c',
      enemies: 8,
      types: ['infantry', 'sniper', 'jeep', 'heavy', 'infantry', 'sniper', 'jeep', 'heavy'],
      barrels: 3,
      rewards: { gold: 280, steel: 190, energy: 100 },
    },
    {
      id: 2,
      name: 'Bölge 3: Gece Komuta Kulesi',
      desc: 'Gece karanlığında keskin nişancı düellosu ve gözcü droneları.',
      sky: ['#070b14', '#16253f'],
      accent: '#34d399',
      enemies: 9,
      types: ['sniper', 'drone', 'infantry', 'sniper', 'heavy', 'drone', 'sniper', 'jeep', 'heavy'],
      barrels: 3,
      rewards: { gold: 400, steel: 260, energy: 150 },
    },
    {
      id: 3,
      name: 'Bölge 4: Zırhlı Konvoy Hattı',
      desc: 'Şehir merkezine ilerleyen zırhlı konvoyu ve ağır makineli timlerini durdur.',
      sky: ['#261a14', '#5c3b28'],
      accent: '#f59e0b',
      enemies: 11,
      types: ['jeep', 'heavy', 'sniper', 'drone', 'jeep', 'heavy', 'sniper', 'infantry', 'jeep', 'heavy', 'drone'],
      barrels: 4,
      rewards: { gold: 560, steel: 380, energy: 210 },
    },
    {
      id: 4,
      name: 'Bölge 5: Karargâh Kuşatması',
      desc: 'Düşman komuta karargâhına son taarruz! Tüm elit birimleri etkisiz hale getir.',
      sky: ['#1b0d14', '#4a1826'],
      accent: '#ef4444',
      enemies: 13,
      types: ['sniper', 'heavy', 'jeep', 'drone', 'sniper', 'heavy', 'drone', 'jeep', 'sniper', 'heavy', 'heavy', 'drone', 'jeep'],
      barrels: 4,
      rewards: { gold: 850, steel: 600, energy: 350 },
    },
  ];

  const DEFAULT_STATE = {
    gold: 160,
    steel: 100,
    energy: 60,
    liberated: [],
    rifle: {
      damageLv: 1,
      zoomLv: 1,
      magLv: 1,
      stabilityLv: 1,
    },
    base: {
      hqLv: 1,
      foundryLv: 1,
      droneLv: 1,
      airstrikeLv: 1,
    },
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_STATE),
        ...parsed,
        rifle: { ...DEFAULT_STATE.rifle, ...(parsed.rifle || {}) },
        base: { ...DEFAULT_STATE.base, ...(parsed.base || {}) },
      };
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  let state = loadState();
  function saveState() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
  }

  // Passive Base Resource Income (every 4 seconds while in HQ)
  setInterval(() => {
    if (!mission.active) {
      state.gold += state.base.hqLv * 3;
      state.steel += state.base.foundryLv * 3;
      state.energy += Math.max(1, state.base.droneLv * 2);
      saveState();
      renderResources();
    }
  }, 4000);

  // DOM refs
  const hqTopbar = document.getElementById('hqTopbar');
  const hqScreen = document.getElementById('hqScreen');
  const combatScreen = document.getElementById('combatScreen');
  const debriefModal = document.getElementById('debriefModal');
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // HQ Rendering
  function renderResources() {
    document.getElementById('resGold').textContent = Math.floor(state.gold);
    document.getElementById('resSteel').textContent = Math.floor(state.steel);
    document.getElementById('resEnergy').textContent = Math.floor(state.energy);
    const perMin = (state.base.hqLv * 3 + state.base.foundryLv * 3) * 15;
    document.getElementById('passiveIncome').textContent = `+${perMin} kaynak/dk`;
    const totalLv = state.rifle.damageLv + state.rifle.zoomLv + state.rifle.magLv + state.rifle.stabilityLv - 3;
    document.getElementById('rifleName').textContent = `M24-WARLINE Mk.${totalLv}`;
  }

  function renderHQ() {
    renderResources();
    document.getElementById('liberationProgress').textContent = `${state.liberated.length} / ${DISTRICTS.length} Bölge Kurtarıldı`;

    // Districts
    const dGrid = document.getElementById('districtGrid');
    dGrid.innerHTML = DISTRICTS.map((d, idx) => {
      const isLib = state.liberated.includes(d.id);
      const unlocked = idx === 0 || state.liberated.includes(idx - 1) || isLib;
      const statusHtml = isLib
        ? `<span class="d-status st-liberated">KURTARILDI</span>`
        : unlocked
          ? `<span class="d-status st-occupied">İŞGAL ALTINDA</span>`
          : `<span class="d-status st-locked">KİLİTLİ</span>`;

      return `
        <div class="district-card ${isLib ? 'liberated' : ''} ${!unlocked ? 'locked' : ''}">
          <div>
            <div class="d-title">${d.name} ${statusHtml}</div>
            <div class="d-desc">${d.desc}</div>
            <div class="d-meta">
              <span>🎯 ${d.enemies} Hedef</span>
              <span>🪙 +${d.rewards.gold}</span>
              <span>⚙️ +${d.rewards.steel}</span>
              <span>⚡ +${d.rewards.energy}</span>
            </div>
          </div>
          <button class="btn-tac ${unlocked ? 'btn-primary' : ''}" data-launch="${d.id}" ${!unlocked ? 'disabled' : ''}>
            ${isLib ? '↺ Tekrar Oyna' : '▶ Operasyona Gir'}
          </button>
        </div>
      `;
    }).join('');

    dGrid.querySelectorAll('[data-launch]').forEach(btn => {
      btn.onclick = () => {
        window.WarAudio.click();
        startMission(Number(btn.dataset.launch));
      };
    });

    // Rifle Armory
    const armoryItems = [
      { key: 'damageLv',    name: 'Namlu & Mermi Hasarı', desc: `Atış Hasarı: ${55 + state.rifle.damageLv * 22}`, lv: state.rifle.damageLv, gold: 90 * state.rifle.damageLv, steel: 50 * state.rifle.damageLv },
      { key: 'zoomLv',      name: 'Taktik Dürbün',        desc: `Yakınlaştırma: ${(2.0 + state.rifle.zoomLv * 0.45).toFixed(1)}x`, lv: state.rifle.zoomLv, gold: 80 * state.rifle.zoomLv, steel: 40 * state.rifle.zoomLv },
      { key: 'magLv',       name: 'Genişletilmiş Şarjör', desc: `Kapasite: ${4 + state.rifle.magLv} mermi`, lv: state.rifle.magLv, gold: 85 * state.rifle.magLv, steel: 55 * state.rifle.magLv },
      { key: 'stabilityLv', name: 'Dengeleyici & Susturucu', desc: `Dürbün Sallantısı -%${Math.min(70, state.rifle.stabilityLv * 14)}`, lv: state.rifle.stabilityLv, gold: 95 * state.rifle.stabilityLv, steel: 45 * state.rifle.stabilityLv },
    ];
    const armoryEl = document.getElementById('armoryList');
    armoryEl.innerHTML = armoryItems.map(it => {
      const can = state.gold >= it.gold && state.steel >= it.steel && it.lv < 5;
      return `
        <div class="upg-row">
          <div>
            <div class="upg-name">${it.name} <span style="color:#f59e0b">Sv.${it.lv}</span></div>
            <div class="upg-desc">${it.desc}</div>
          </div>
          <button class="btn-tac" data-upg-rifle="${it.key}" data-g="${it.gold}" data-s="${it.steel}" ${!can ? 'disabled' : ''}>
            ${it.lv >= 5 ? 'MAX' : `🪙${it.gold} ⚙️${it.steel}`}
          </button>
        </div>
      `;
    }).join('');
    armoryEl.querySelectorAll('[data-upg-rifle]').forEach(btn => {
      btn.onclick = () => {
        const g = Number(btn.dataset.g), s = Number(btn.dataset.s), k = btn.dataset.upgRifle;
        if (state.gold >= g && state.steel >= s) {
          state.gold -= g;
          state.steel -= s;
          state.rifle[k]++;
          window.WarAudio.click();
          saveState();
          renderHQ();
        }
      };
    });

    // Base Facilities & Squad
    const baseItems = [
      { key: 'hqLv',        name: 'Komuta Merkezi',     desc: `Maks. Zırh: ${100 + state.base.hqLv * 25} • Altın üretimi`, lv: state.base.hqLv, steel: 70 * state.base.hqLv, energy: 35 * state.base.hqLv },
      { key: 'foundryLv',   name: 'Çelik Dökümhanesi',  desc: `Pasif Çelik üretimi + Zırh Delici gücü`, lv: state.base.foundryLv, steel: 65 * state.base.foundryLv, energy: 30 * state.base.foundryLv },
      { key: 'droneLv',     name: 'Termal Gözcü Drone', desc: `Süre: ${6 + state.base.droneLv * 2}s (Tuş 1)`, lv: state.base.droneLv, steel: 60 * state.base.droneLv, energy: 50 * state.base.droneLv },
      { key: 'airstrikeLv', name: 'Hava Desteği Filosu',desc: `Alan Hasarı: ${120 + state.base.airstrikeLv * 45} (Tuş 2)`, lv: state.base.airstrikeLv, steel: 95 * state.base.airstrikeLv, energy: 70 * state.base.airstrikeLv },
    ];
    const baseEl = document.getElementById('baseList');
    baseEl.innerHTML = baseItems.map(it => {
      const can = state.steel >= it.steel && state.energy >= it.energy && it.lv < 5;
      return `
        <div class="upg-row">
          <div>
            <div class="upg-name">${it.name} <span style="color:#38bdf8">Sv.${it.lv}</span></div>
            <div class="upg-desc">${it.desc}</div>
          </div>
          <button class="btn-tac" data-upg-base="${it.key}" data-s="${it.steel}" data-e="${it.energy}" ${!can ? 'disabled' : ''}>
            ${it.lv >= 5 ? 'MAX' : `⚙️${it.steel} ⚡${it.energy}`}
          </button>
        </div>
      `;
    }).join('');
    baseEl.querySelectorAll('[data-upg-base]').forEach(btn => {
      btn.onclick = () => {
        const s = Number(btn.dataset.s), e = Number(btn.dataset.e), k = btn.dataset.upgBase;
        if (state.steel >= s && state.energy >= e) {
          state.steel -= s;
          state.energy -= e;
          state.base[k]++;
          window.WarAudio.click();
          saveState();
          renderHQ();
        }
      };
    });
  }

  // =========================================================================
  // COMBAT ENGINE (Tactical Urban Sniper + Slow-Mo Kill-Cam + Squad Support)
  // =========================================================================
  const WORLD_W = 1280;
  const WORLD_H = 720;

  const mission = {
    active: false,
    district: null,
    hp: 100,
    maxHp: 100,
    ammo: 5,
    maxAmmo: 5,
    reloading: 0,
    scoped: false,
    holdingBreath: false,
    breath: 100,
    mouseX: WORLD_W / 2,
    mouseY: WORLD_H / 2,
    swayX: 0,
    swayY: 0,
    recoilY: 0,
    shake: 0,
    damageFlash: 0,
    slowMoTimer: 0,
    killCamTarget: null,
    thermalTimer: 0,
    armorPiercingReady: false,
    cdDrone: 0,
    cdAir: 0,
    cdArmor: 0,
    shotsFired: 0,
    shotsHit: 0,
    headshots: 0,
    kills: 0,
    totalTargets: 0,
    spawnQueue: [],
    spawnTimer: 0,
    enemies: [],
    barrels: [],
    particles: [],
    floatTexts: [],
    tracers: [],
    buildings: [],
  };

  function generateCityBackdrop(district) {
    const b = [];
    // Back skyline silhouettes
    for (let x = 0; x < WORLD_W; x += 72 + Math.floor(Math.random() * 48)) {
      const w = 64 + Math.floor(Math.random() * 68);
      const h = 190 + Math.floor(Math.random() * 190);
      b.push({ layer: 0, x, y: 540 - h, w, h });
    }
    // Midground tactical structures (rooftops, balconies, bridge)
    const spots = [
      { x: 70,  y: 340, w: 210, h: 240, windows: true },
      { x: 330, y: 270, w: 230, h: 310, windows: true },
      { x: 630, y: 310, w: 220, h: 270, windows: true },
      { x: 920, y: 260, w: 260, h: 320, windows: true },
    ];
    for (const s of spots) b.push({ layer: 1, ...s });
    return b;
  }

  function spawnEnemy(type) {
    const id = Math.random().toString(36).slice(2);
    if (type === 'jeep') {
      const fromLeft = Math.random() < 0.5;
      return {
        id, type,
        x: fromLeft ? -70 : WORLD_W + 70,
        y: 590 + Math.random() * 26,
        vx: fromLeft ? 78 : -78,
        w: 84, h: 36,
        hp: 150 + mission.district.id * 35,
        maxHp: 150 + mission.district.id * 35,
        fireCd: 2.8 + Math.random() * 2,
        aiming: 0,
        alive: true,
      };
    }
    if (type === 'drone') {
      return {
        id, type,
        x: 160 + Math.random() * 960,
        y: 120 + Math.random() * 110,
        vx: (Math.random() < 0.5 ? 1 : -1) * (58 + Math.random() * 25),
        w: 38, h: 18,
        hp: 60 + mission.district.id * 15,
        maxHp: 60 + mission.district.id * 15,
        fireCd: 2.4 + Math.random() * 2,
        aiming: 0,
        alive: true,
      };
    }

    // Rooftop / street positions
    const anchors = [
      { x: 130, y: 340 }, { x: 220, y: 340 },
      { x: 390, y: 270 }, { x: 495, y: 270 },
      { x: 690, y: 310 }, { x: 790, y: 310 },
      { x: 980, y: 260 }, { x: 1100, y: 260 },
      { x: 260, y: 565 }, { x: 580, y: 565 }, { x: 870, y: 565 },
    ];
    const spot = anchors[Math.floor(Math.random() * anchors.length)];
    const jitterX = (Math.random() - 0.5) * 34;

    const hpMap = {
      infantry: 70 + mission.district.id * 15,
      sniper:   65 + mission.district.id * 15,
      heavy:    175 + mission.district.id * 30,
    };
    return {
      id, type,
      x: spot.x + jitterX,
      y: spot.y,
      baseX: spot.x + jitterX,
      vx: type === 'infantry' ? (Math.random() < 0.5 ? 24 : -24) : 0,
      w: 22, h: 46,
      hp: hpMap[type] || 80,
      maxHp: hpMap[type] || 80,
      fireCd: type === 'sniper' ? 3.2 : 3.8 + Math.random() * 2,
      aiming: 0,
      alive: true,
    };
  }

  function startMission(districtId) {
    const d = DISTRICTS[districtId];
    mission.active = true;
    mission.district = d;
    mission.maxHp = 100 + state.base.hqLv * 25;
    mission.hp = mission.maxHp;
    mission.maxAmmo = 4 + state.rifle.magLv;
    mission.ammo = mission.maxAmmo;
    mission.reloading = 0;
    mission.scoped = false;
    mission.holdingBreath = false;
    mission.breath = 100;
    mission.recoilY = 0;
    mission.shake = 0;
    mission.damageFlash = 0;
    mission.slowMoTimer = 0;
    mission.killCamTarget = null;
    mission.thermalTimer = 0;
    mission.armorPiercingReady = false;
    mission.cdDrone = 0;
    mission.cdAir = 0;
    mission.cdArmor = 0;
    mission.shotsFired = 0;
    mission.shotsHit = 0;
    mission.headshots = 0;
    mission.kills = 0;
    mission.totalTargets = d.types.length;
    mission.spawnQueue = [...d.types];
    mission.spawnTimer = 0.2;
    mission.enemies = [];
    mission.particles = [];
    mission.floatTexts = [];
    mission.tracers = [];
    mission.buildings = generateCityBackdrop(d);

    // Place explosive barrels near street & roofs
    mission.barrels = [];
    const barrelSpots = [
      { x: 285, y: 565 }, { x: 560, y: 565 }, { x: 845, y: 565 },
      { x: 445, y: 270 }, { x: 745, y: 310 },
    ];
    for (let i = 0; i < d.barrels; i++) {
      const sp = barrelSpots[i % barrelSpots.length];
      mission.barrels.push({ x: sp.x, y: sp.y, alive: true });
    }

    // Spawn initial wave of 4 enemies
    for (let i = 0; i < 4 && mission.spawnQueue.length; i++) {
      mission.enemies.push(spawnEnemy(mission.spawnQueue.shift()));
    }

    hqTopbar.classList.add('hidden');
    hqScreen.classList.add('hidden');
    debriefModal.classList.add('hidden');
    combatScreen.classList.remove('hidden');
    resizeCombatCanvas();
    updateCombatHUD();
  }

  let alertTimeout = null;
  function showAlert(text, color = '#fde047') {
    const el = document.getElementById('hudAlert');
    el.textContent = text;
    el.style.color = color;
    el.classList.remove('hidden');
    clearTimeout(alertTimeout);
    alertTimeout = setTimeout(() => el.classList.add('hidden'), 1100);
  }

  function addFloatText(x, y, text, color = '#fde047') {
    mission.floatTexts.push({ x, y, text, color, life: 1.1 });
  }

  function addExplosion(x, y, radius = 120) {
    window.WarAudio.explosion();
    mission.shake = Math.max(mission.shake, 14);
    for (let i = 0; i < 32; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 210;
      mission.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        r: 3 + Math.random() * 6,
        color: i % 2 === 0 ? '#f97316' : '#fde047',
        life: 0.55 + Math.random() * 0.4,
      });
    }
    // Splash damage to nearby enemies
    for (const en of mission.enemies) {
      if (!en.alive) continue;
      const dist = Math.hypot(en.x - x, (en.y - en.h / 2) - y);
      if (dist < radius) {
        damageEnemy(en, 150, false, 'PATLAMA!');
      }
    }
  }

  function damageEnemy(en, dmg, isHeadshot, label = '') {
    en.hp -= dmg;
    if (en.hp <= 0 && en.alive) {
      en.alive = false;
      mission.kills++;
      if (isHeadshot) {
        mission.headshots++;
        window.WarAudio.headshot();
        showAlert('🎯 HEADSHOT! KILL-CAM', '#fde047');
        mission.slowMoTimer = 0.85;
        mission.killCamTarget = { x: en.x, y: en.y - en.h * 0.7 };
      } else {
        window.WarAudio.hit();
        if (label) showAlert(label, '#fb923c');
      }
      // Final kill slow-mo
      if (mission.kills >= mission.totalTargets) {
        mission.slowMoTimer = 1.1;
        mission.killCamTarget = { x: en.x, y: en.y - en.h * 0.6 };
      }
      // Burst particles
      for (let i = 0; i < 14; i++) {
        mission.particles.push({
          x: en.x, y: en.y - en.h * 0.6,
          vx: (Math.random() - 0.5) * 140,
          vy: (Math.random() - 0.8) * 120,
          r: 2.5 + Math.random() * 3,
          color: en.type === 'jeep' || en.type === 'drone' ? '#f59e0b' : '#ef4444',
          life: 0.5 + Math.random() * 0.3,
        });
      }
      addFloatText(en.x, en.y - en.h - 10, isHeadshot ? 'HEADSHOT!' : (label || 'İMHA!'), isHeadshot ? '#fde047' : '#fb923c');
      if (en.type === 'jeep' || en.type === 'drone') addExplosion(en.x, en.y - 14, 95);
    } else if (en.alive) {
      window.WarAudio.hit();
      addFloatText(en.x, en.y - en.h - 8, `-${Math.round(dmg)}`, '#e2e8f0');
    }
  }

  function fireShot() {
    if (!mission.active || mission.reloading > 0) return;
    if (mission.ammo <= 0) {
      startReload();
      return;
    }

    mission.ammo--;
    mission.shotsFired++;
    const isAP = mission.armorPiercingReady;
    mission.armorPiercingReady = false;
    window.WarAudio.shoot(isAP);

    const aimX = mission.mouseX + mission.swayX;
    const aimY = mission.mouseY + mission.swayY;

    // Recoil & tracer
    mission.recoilY = Math.max(12, 26 - state.rifle.stabilityLv * 3);
    mission.shake = Math.max(mission.shake, isAP ? 10 : 5);
    mission.tracers.push({ x1: WORLD_W * 0.52, y1: WORLD_H + 10, x2: aimX, y2: aimY, life: 0.14, color: isAP ? '#38bdf8' : '#fde047' });

    // Check explosive barrels first
    let hitSomething = false;
    for (const bar of mission.barrels) {
      if (!bar.alive) continue;
      if (Math.abs(aimX - bar.x) < 16 && aimY >= bar.y - 28 && aimY <= bar.y + 4) {
        bar.alive = false;
        hitSomething = true;
        mission.shotsHit++;
        addExplosion(bar.x, bar.y - 14, 150);
        break;
      }
    }

    // Check enemies
    if (!hitSomething) {
      const baseDmg = (55 + state.rifle.damageLv * 22) * (isAP ? 2.4 : 1);
      for (const en of mission.enemies) {
        if (!en.alive) continue;
        if (en.type === 'jeep' || en.type === 'drone') {
          if (Math.abs(aimX - en.x) <= en.w / 2 + 6 && aimY >= en.y - en.h - 6 && aimY <= en.y + 6) {
            hitSomething = true;
            mission.shotsHit++;
            damageEnemy(en, baseDmg, false, isAP ? 'ZIRH DELİCİ!' : '');
            break;
          }
        } else {
          // Head hitbox (top 14px) vs body hitbox
          const headY = en.y - en.h + 7;
          const inHead = Math.hypot(aimX - en.x, aimY - headY) <= 11;
          const inBody = Math.abs(aimX - en.x) <= 14 && aimY >= en.y - en.h && aimY <= en.y;
          if (inHead || inBody) {
            hitSomething = true;
            mission.shotsHit++;
            let dmg = inHead ? baseDmg * 2.2 : baseDmg;
            if (en.type === 'heavy' && !isAP && !inHead) dmg *= 0.65;
            damageEnemy(en, dmg, inHead, isAP ? 'ZIRH DELİCİ!' : '');
            break;
          }
        }
      }
    }

    if (!hitSomething) {
      // Spark impact
      for (let i = 0; i < 5; i++) {
        mission.particles.push({
          x: aimX, y: aimY,
          vx: (Math.random() - 0.5) * 60,
          vy: (Math.random() - 0.5) * 60,
          r: 2, color: '#cbd5e1', life: 0.25,
        });
      }
    }

    if (mission.ammo === 0) startReload();
    updateCombatHUD();
  }

  function startReload() {
    if (mission.reloading > 0 || mission.ammo === mission.maxAmmo) return;
    mission.reloading = 1.35;
    window.WarAudio.reload();
    showAlert('ŞARJÖR DEĞİŞTİRİLİYOR...', '#94a3b8');
  }

  // Squad Support Skills
  function triggerDrone() {
    if (!mission.active || mission.cdDrone > 0) return;
    mission.thermalTimer = 6 + state.base.droneLv * 2;
    mission.cdDrone = 16;
    window.WarAudio.drone();
    showAlert('📡 TERMAL DRONE AKTİF!', '#38bdf8');
    updateCombatHUD();
  }

  function triggerAirstrike() {
    if (!mission.active || mission.cdAir > 0) return;
    mission.cdAir = 22;
    window.WarAudio.airstrike();
    showAlert('✈️ HAVA SALDIRISI GELİYOR!', '#fb923c');
    const dmg = 120 + state.base.airstrikeLv * 45;
    setTimeout(() => {
      if (!mission.active) return;
      [260, 640, 1020].forEach((bx, idx) => {
        setTimeout(() => {
          if (!mission.active) return;
          addExplosion(bx, 420 + (idx % 2) * 90, 220);
          for (const en of mission.enemies) {
            if (en.alive && Math.abs(en.x - bx) < 230) {
              damageEnemy(en, dmg, false, 'HAVA SALDIRISI!');
            }
          }
        }, idx * 180);
      });
    }, 360);
    updateCombatHUD();
  }

  function triggerArmorPiercing() {
    if (!mission.active || mission.cdArmor > 0) return;
    mission.armorPiercingReady = true;
    mission.cdArmor = 12;
    window.WarAudio.reload();
    showAlert('💥 ZIRH DELİCİ MERMİ YÜKLENDİ!', '#38bdf8');
    updateCombatHUD();
  }

  function finishMission(victory) {
    mission.active = false;
    mission.scoped = false;
    const d = mission.district;
    const acc = mission.shotsFired ? Math.round((mission.shotsHit / mission.shotsFired) * 100) : 0;

    document.getElementById('debriefTitle').textContent = victory ? '🏆 BÖLGE KURTARILDI!' : '⚠️ OPERASYON BAŞARISIZ';
    document.getElementById('debriefTitle').style.color = victory ? '#84cc16' : '#ef4444';
    document.getElementById('debriefSub').textContent = victory
      ? `${d.name} düşman birliklerinden temizlendi.`
      : 'Ağır ateş altında geri çekildin. Tüfeğini veya üssünü güçlendirip tekrar dene!';

    document.getElementById('debriefStats').innerHTML = `
      <div class="stat-box"><span>İMHA</span><strong>${mission.kills} / ${mission.totalTargets}</strong></div>
      <div class="stat-box"><span>HEADSHOT</span><strong>${mission.headshots}</strong></div>
      <div class="stat-box"><span>İSABET</span><strong>%${acc}</strong></div>
    `;

    let g = 0, s = 0, e = 0;
    if (victory) {
      const hsBonus = mission.headshots * 25;
      g = d.rewards.gold + hsBonus;
      s = d.rewards.steel;
      e = d.rewards.energy;
      if (!state.liberated.includes(d.id)) state.liberated.push(d.id);
    } else {
      g = Math.round(mission.kills * 15);
      s = Math.round(mission.kills * 10);
      e = Math.round(mission.kills * 5);
    }
    state.gold += g;
    state.steel += s;
    state.energy += e;
    saveState();

    document.getElementById('debriefRewards').innerHTML = `
      <span>🪙 +${g} Altın</span>
      <span>⚙️ +${s} Çelik</span>
      <span>⚡ +${e} Enerji</span>
    `;

    const nextBtn = document.getElementById('btnNextMission');
    const hasNext = victory && d.id + 1 < DISTRICTS.length;
    nextBtn.classList.toggle('hidden', !hasNext);
    nextBtn.onclick = () => {
      window.WarAudio.click();
      startMission(d.id + 1);
    };

    debriefModal.classList.remove('hidden');
  }

  function returnToHQ() {
    mission.active = false;
    combatScreen.classList.add('hidden');
    debriefModal.classList.add('hidden');
    hqTopbar.classList.remove('hidden');
    hqScreen.classList.remove('hidden');
    renderHQ();
  }

  function updateCombatHUD() {
    if (!mission.active) return;
    document.getElementById('hudDistrict').textContent = mission.district.name.toUpperCase();
    document.getElementById('hudTargets').textContent = `Hedefler: ${mission.kills} / ${mission.totalTargets}`;
    document.getElementById('hudHpFill').style.width = `${Math.max(0, (mission.hp / mission.maxHp) * 100)}%`;
    document.getElementById('hudAmmo').textContent = mission.reloading > 0 ? 'DOLUYOR' : `${mission.ammo} / ${mission.maxAmmo}`;
    document.getElementById('hudBreath').textContent = mission.armorPiercingReady
      ? '💥 ZIRH DELİCİ HAZIR'
      : `NEFES: %${Math.round(mission.breath)}`;

    const setSkill = (btnId, cdId, cd) => {
      const btn = document.getElementById(btnId);
      const lbl = document.getElementById(cdId);
      btn.disabled = cd > 0;
      lbl.textContent = cd > 0 ? `${Math.ceil(cd)}sn` : 'Hazır';
    };
    setSkill('skillDrone', 'cdDrone', mission.cdDrone);
    setSkill('skillAir', 'cdAir', mission.cdAir);
    setSkill('skillArmor', 'cdArmor', mission.cdArmor);
  }

  // =========================================================================
  // GAME LOOP & RENDERING
  // =========================================================================
  let lastTime = performance.now();

  function resizeCombatCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function loop(now) {
    const rawDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (mission.active) {
      // Time scale (Kill-cam or breath slow-mo)
      let timeScale = 1;
      if (mission.slowMoTimer > 0) {
        mission.slowMoTimer -= rawDt;
        timeScale = 0.24;
      } else if (mission.holdingBreath && mission.scoped && mission.breath > 2) {
        timeScale = 0.45;
      }
      const dt = rawDt * timeScale;

      // Cooldowns & timers
      if (mission.cdDrone > 0) mission.cdDrone = Math.max(0, mission.cdDrone - rawDt);
      if (mission.cdAir > 0) mission.cdAir = Math.max(0, mission.cdAir - rawDt);
      if (mission.cdArmor > 0) mission.cdArmor = Math.max(0, mission.cdArmor - rawDt);
      if (mission.thermalTimer > 0) mission.thermalTimer = Math.max(0, mission.thermalTimer - rawDt);
      if (mission.damageFlash > 0) mission.damageFlash = Math.max(0, mission.damageFlash - rawDt * 2.5);
      if (mission.shake > 0) mission.shake = Math.max(0, mission.shake - rawDt * 28);
      if (mission.recoilY > 0) mission.recoilY = Math.max(0, mission.recoilY - rawDt * 55);

      if (mission.reloading > 0) {
        mission.reloading -= rawDt;
        if (mission.reloading <= 0) {
          mission.reloading = 0;
          mission.ammo = mission.maxAmmo;
        }
      }

      // Breath & Scope Sway
      if (mission.holdingBreath && mission.scoped) {
        mission.breath = Math.max(0, mission.breath - rawDt * 34);
      } else {
        mission.breath = Math.min(100, mission.breath + rawDt * 22);
      }
      const stabFactor = Math.max(0.25, 1 - state.rifle.stabilityLv * 0.14);
      const swayAmp = (mission.holdingBreath && mission.breath > 2 ? 2.5 : 14) * stabFactor;
      const tSec = now / 1000;
      mission.swayX = Math.sin(tSec * 1.9) * swayAmp;
      mission.swayY = Math.cos(tSec * 1.4) * swayAmp * 0.85 - mission.recoilY;

      // Spawn reinforcements
      const aliveCount = mission.enemies.filter(e => e.alive).length;
      if (mission.spawnQueue.length > 0 && aliveCount < 5) {
        mission.spawnTimer -= dt;
        if (mission.spawnTimer <= 0) {
          mission.enemies.push(spawnEnemy(mission.spawnQueue.shift()));
          mission.spawnTimer = 1.6;
        }
      }

      // Update enemies
      for (const en of mission.enemies) {
        if (!en.alive) continue;
        if (en.type === 'jeep') {
          en.x += en.vx * dt;
          if (en.x < -90) en.vx = Math.abs(en.vx);
          if (en.x > WORLD_W + 90) en.vx = -Math.abs(en.vx);
        } else if (en.type === 'drone') {
          en.x += en.vx * dt;
          en.y += Math.sin(tSec * 3 + en.x * 0.02) * 18 * dt;
          if (en.x < 90 || en.x > WORLD_W - 90) en.vx *= -1;
        } else if (en.type === 'infantry') {
          en.x += en.vx * dt;
          if (Math.abs(en.x - en.baseX) > 45) en.vx *= -1;
        }

        // Enemy firing cycle
        en.fireCd -= dt;
        if (en.fireCd <= 0.9 && en.fireCd > 0) {
          en.aiming = 1; // warning glint!
        } else if (en.fireCd <= 0) {
          en.aiming = 0;
          en.fireCd = (en.type === 'sniper' ? 4.2 : 4.8) + Math.random() * 2.5;
          const dmg = en.type === 'sniper' ? 16 : en.type === 'heavy' ? 12 : 8;
          mission.hp -= dmg;
          mission.damageFlash = 1;
          mission.shake = Math.max(mission.shake, 7);
          window.WarAudio.playerHit();
          if (mission.hp <= 0) {
            mission.hp = 0;
            finishMission(false);
            break;
          }
        }
      }

      // Check victory
      if (mission.active && mission.kills >= mission.totalTargets && mission.slowMoTimer <= 0) {
        finishMission(true);
      }

      // Particles, tracers, float texts
      for (let i = mission.particles.length - 1; i >= 0; i--) {
        const p = mission.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life -= dt;
        if (p.life <= 0) mission.particles.splice(i, 1);
      }
      for (let i = mission.tracers.length - 1; i >= 0; i--) {
        mission.tracers[i].life -= rawDt;
        if (mission.tracers[i].life <= 0) mission.tracers.splice(i, 1);
      }
      for (let i = mission.floatTexts.length - 1; i >= 0; i--) {
        const f = mission.floatTexts[i];
        f.y -= 28 * rawDt;
        f.life -= rawDt;
        if (f.life <= 0) mission.floatTexts.splice(i, 1);
      }

      updateCombatHUD();
      renderCombat(now / 1000);
    }

    requestAnimationFrame(loop);
  }

  function renderCombat(t) {
    const cw = canvas.width;
    const ch = canvas.height;
    const baseScale = Math.max(cw / WORLD_W, ch / WORLD_H);

    // Camera zoom (Scope or Kill-Cam)
    let zoom = 1;
    let focusX = WORLD_W / 2;
    let focusY = WORLD_H / 2;

    if (mission.slowMoTimer > 0 && mission.killCamTarget) {
      zoom = 2.6;
      focusX = mission.killCamTarget.x;
      focusY = mission.killCamTarget.y;
    } else if (mission.scoped) {
      zoom = 2.0 + state.rifle.zoomLv * 0.45;
      focusX = mission.mouseX + mission.swayX;
      focusY = mission.mouseY + mission.swayY;
    }

    const shakeX = (Math.random() - 0.5) * mission.shake;
    const shakeY = (Math.random() - 0.5) * mission.shake;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05070a';
    ctx.fillRect(0, 0, cw, ch);

    ctx.save();
    ctx.translate(cw / 2 + shakeX, ch / 2 + shakeY);
    ctx.scale(baseScale * zoom, baseScale * zoom);
    ctx.translate(-focusX, -focusY);

    // Sky gradient
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    grad.addColorStop(0, mission.district.sky[0]);
    grad.addColorStop(1, mission.district.sky[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Back skyline
    for (const b of mission.buildings) {
      if (b.layer !== 0) continue;
      ctx.fillStyle = 'rgba(10, 16, 26, 0.72)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }

    // Street / ground
    ctx.fillStyle = '#18202c';
    ctx.fillRect(0, 540, WORLD_W, 180);
    ctx.fillStyle = '#253244';
    ctx.fillRect(0, 576, WORLD_W, 4);
    ctx.fillStyle = '#475569';
    for (let x = 20; x < WORLD_W; x += 90) ctx.fillRect(x, 608, 44, 4);

    // Midground tactical buildings
    for (const b of mission.buildings) {
      if (b.layer !== 1) continue;
      ctx.fillStyle = '#151e2b';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = '#243247';
      ctx.fillRect(b.x, b.y, b.w, 8); // roof parapet
      // Windows
      for (let wy = b.y + 24; wy < b.y + b.h - 30; wy += 34) {
        for (let wx = b.x + 18; wx < b.x + b.w - 26; wx += 32) {
          ctx.fillStyle = ((wx + wy) % 5 === 0) ? 'rgba(251,191,36,0.28)' : 'rgba(15,23,42,0.85)';
          ctx.fillRect(wx, wy, 16, 20);
        }
      }
    }

    // Explosive Barrels
    for (const bar of mission.barrels) {
      if (!bar.alive) continue;
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(bar.x - 10, bar.y - 26, 20, 26);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(bar.x - 10, bar.y - 16, 20, 5);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(bar.x - 10, bar.y - 26, 20, 3);
    }

    // Enemies
    const thermal = mission.thermalTimer > 0;
    for (const en of mission.enemies) {
      if (!en.alive) continue;

      if (thermal) {
        ctx.save();
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 14;
      }

      if (en.type === 'jeep') {
        // Armored Patrol Jeep
        ctx.fillStyle = thermal ? '#f97316' : '#3f4d3a';
        ctx.fillRect(en.x - 42, en.y - 26, 84, 20);
        ctx.fillStyle = thermal ? '#fde047' : '#2d372a';
        ctx.fillRect(en.x - 24, en.y - 38, 42, 14);
        // Wheels
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(en.x - 24, en.y - 4, 9, 0, Math.PI * 2);
        ctx.arc(en.x + 24, en.y - 4, 9, 0, Math.PI * 2);
        ctx.fill();
      } else if (en.type === 'drone') {
        ctx.fillStyle = thermal ? '#fde047' : '#475569';
        ctx.fillRect(en.x - 18, en.y - 12, 36, 10);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(en.x - 3, en.y - 9, 6, 4);
      } else {
        // Humanoid soldier (infantry / sniper / heavy)
        const bodyCol = thermal ? '#f97316' : en.type === 'heavy' ? '#475569' : en.type === 'sniper' ? '#365314' : '#334155';
        const headCol = thermal ? '#fef08a' : en.type === 'heavy' ? '#94a3b8' : '#e2b899';
        // Legs
        ctx.fillStyle = thermal ? '#ea580c' : '#1e293b';
        ctx.fillRect(en.x - 7, en.y - 18, 5, 18);
        ctx.fillRect(en.x + 2, en.y - 18, 5, 18);
        // Torso
        ctx.fillStyle = bodyCol;
        ctx.fillRect(en.x - 9, en.y - 35, 18, 19);
        // Rifle
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(en.x - 14, en.y - 29, 28, 3);
        // Head
        ctx.fillStyle = headCol;
        ctx.beginPath();
        ctx.arc(en.x, en.y - 40, 7, 0, Math.PI * 2);
        ctx.fill();
        // Helmet / Sniper Hood
        ctx.fillStyle = thermal ? '#ef4444' : en.type === 'heavy' ? '#1e293b' : '#1f2937';
        ctx.fillRect(en.x - 7, en.y - 47, 14, 5);
      }

      if (thermal) ctx.restore();

      // Enemy aiming laser / glint warning!
      if (en.aiming > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 24);
        ctx.fillStyle = `rgba(239, 68, 68, ${0.5 + pulse * 0.5})`;
        ctx.beginPath();
        ctx.arc(en.x, en.y - en.h + 10, 6 + pulse * 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // HP bar if damaged
      if (en.hp < en.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(en.x - 16, en.y - en.h - 10, 32, 4);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(en.x - 16, en.y - en.h - 10, 32 * Math.max(0, en.hp / en.maxHp), 4);
      }
    }

    // Bullet Tracers
    for (const tr of mission.tracers) {
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = tr.life / 0.14;
      ctx.beginPath();
      ctx.moveTo(tr.x1, tr.y1);
      ctx.lineTo(tr.x2, tr.y2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Particles
    for (const p of mission.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating combat text
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    for (const f of mission.floatTexts) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    ctx.restore();

    // SCREEN-SPACE OVERLAYS (Scope Vignette / Crosshair / Damage Flash)
    if (mission.scoped && mission.slowMoTimer <= 0) {
      const r = Math.min(cw, ch) * 0.42;
      const cx = cw / 2;
      const cy = ch / 2;

      // Dark outer mask
      ctx.fillStyle = '#030508';
      ctx.beginPath();
      ctx.rect(0, 0, cw, ch);
      ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
      ctx.fill();

      // Scope lens ring
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Mil-dot Crosshair
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
      ctx.stroke();

      // Mil-dots
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      for (let d = 28; d < r - 20; d += 28) {
        ctx.fillRect(cx + d - 1, cy - 4, 2, 8);
        ctx.fillRect(cx - d - 1, cy - 4, 2, 8);
        ctx.fillRect(cx - 4, cy + d - 1, 8, 2);
        ctx.fillRect(cx - 4, cy - d - 1, 8, 2);
      }
    } else if (mission.slowMoTimer <= 0) {
      // Hip-fire minimal crosshair at mouse
      const sx = (mission.mouseX - WORLD_W / 2) * baseScale + cw / 2;
      const sy = (mission.mouseY - WORLD_H / 2) * baseScale + ch / 2;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy); ctx.lineTo(sx - 4, sy);
      ctx.moveTo(sx + 4, sy); ctx.lineTo(sx + 12, sy);
      ctx.moveTo(sx, sy - 12); ctx.lineTo(sx, sy - 4);
      ctx.moveTo(sx, sy + 4); ctx.lineTo(sx, sy + 12);
      ctx.stroke();
    }

    // Kill-cam letterbox bars
    if (mission.slowMoTimer > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillRect(0, 0, cw, 54);
      ctx.fillRect(0, ch - 54, cw, 54);
    }

    // Incoming damage red vignette
    if (mission.damageFlash > 0) {
      ctx.fillStyle = `rgba(239, 68, 68, ${mission.damageFlash * 0.35})`;
      ctx.fillRect(0, 0, cw, ch);
    }
  }

  // Input Handlers
  canvas.addEventListener('mousemove', (e) => {
    if (!mission.active) return;
    const rect = canvas.getBoundingClientRect();
    const baseScale = Math.max(canvas.width / WORLD_W, canvas.height / WORLD_H);
    const dx = (e.clientX - rect.left) - canvas.width / 2;
    const dy = (e.clientY - rect.top) - canvas.height / 2;
    mission.mouseX = Math.max(0, Math.min(WORLD_W, WORLD_W / 2 + dx / baseScale));
    mission.mouseY = Math.max(0, Math.min(WORLD_H, WORLD_H / 2 + dy / baseScale));
  });

  canvas.addEventListener('mousedown', (e) => {
    if (!mission.active) return;
    if (e.button === 0) fireShot();
    if (e.button === 2) {
      mission.scoped = !mission.scoped;
      window.WarAudio.click();
    }
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (!mission.active) return;
    const k = e.key.toLowerCase();
    if (k === 'e' || k === ' ') {
      e.preventDefault();
      mission.scoped = !mission.scoped;
      window.WarAudio.click();
    } else if (k === 'shift') {
      mission.holdingBreath = true;
    } else if (k === 'r') {
      startReload();
    } else if (k === '1') {
      triggerDrone();
    } else if (k === '2') {
      triggerAirstrike();
    } else if (k === '3') {
      triggerArmorPiercing();
    } else if (k === 'escape') {
      returnToHQ();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() === 'shift') mission.holdingBreath = false;
  });

  window.addEventListener('resize', () => {
    if (mission.active) resizeCombatCanvas();
  });

  // UI Buttons
  document.getElementById('skillDrone').onclick = triggerDrone;
  document.getElementById('skillAir').onclick = triggerAirstrike;
  document.getElementById('skillArmor').onclick = triggerArmorPiercing;
  document.getElementById('btnAbort').onclick = () => { window.WarAudio.click(); returnToHQ(); };
  document.getElementById('btnBackHQ').onclick = () => { window.WarAudio.click(); returnToHQ(); };

  const soundBtn = document.getElementById('btnSound');
  soundBtn.onclick = () => {
    const next = !window.WarAudio.isEnabled();
    window.WarAudio.setEnabled(next);
    soundBtn.textContent = next ? '🔊 Ses: Açık' : '🔇 Ses: Kapalı';
  };

  document.getElementById('btnReset').onclick = () => {
    if (confirm('Tüm ilerleme ve üs yükseltmeleri sıfırlansın mı?')) {
      state = structuredClone(DEFAULT_STATE);
      saveState();
      renderHQ();
    }
  };

  renderHQ();
  requestAnimationFrame(loop);
})();
