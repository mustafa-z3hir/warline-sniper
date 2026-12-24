// WARLINE: SNIPER SQUAD — Unified State, Buildings Catalog, Troops, Tech & Districts

window.WarState = (() => {
  const SAVE_KEY = 'warline_3d_coc_v2';

  const GRID_SIZE = 12;

  const BUILDING_DEFS = {
    hub: {
      type: 'hub', name: 'Komuta Merkezi', icon: '🏛️', size: 2, maxCount: 1,
      desc: 'Üssün kalbi. Yükselttikçe diğer binaların maksimum seviyesi ve yeni binalar açılır.',
      cost: { gold: 0, steel: 0, energy: 0 },
      upCost: lv => ({ gold: 180 * lv, steel: 150 * lv, energy: 60 * lv }),
      buildSec: lv => 6 + lv * 4,
      color: '#3b82f6', roof: '#1d4ed8',
    },
    steel_plant: {
      type: 'steel_plant', name: 'Mühendislik Fabrikası', icon: '🏭', size: 2, maxCount: 3,
      desc: 'Zamanla Çelik üretir. Üzerindeki balona tıklayarak topla.',
      produces: 'steel', rate: lv => 18 * lv, cap: lv => 120 * lv,
      cost: { gold: 100, steel: 40, energy: 20 },
      upCost: lv => ({ gold: 120 * lv, steel: 60 * lv, energy: 30 * lv }),
      buildSec: lv => 5 + lv * 3,
      color: '#64748b', roof: '#475569',
    },
    depot: {
      type: 'depot', name: 'İkmal İstasyonu', icon: '📦', size: 2, maxCount: 3,
      desc: 'Zamanla Altın üretir. Stratejik konvoy ikmali sağlar.',
      produces: 'gold', rate: lv => 22 * lv, cap: lv => 150 * lv,
      cost: { gold: 80, steel: 90, energy: 20 },
      upCost: lv => ({ gold: 90 * lv, steel: 110 * lv, energy: 30 * lv }),
      buildSec: lv => 5 + lv * 3,
      color: '#d97706', roof: '#b45309',
    },
    power: {
      type: 'power', name: 'Enerji Santrali', icon: '⚡', size: 1, maxCount: 3,
      desc: 'Drone, radar ve araştırmalar için Enerji üretir.',
      produces: 'energy', rate: lv => 14 * lv, cap: lv => 90 * lv,
      cost: { gold: 90, steel: 80, energy: 0 },
      upCost: lv => ({ gold: 110 * lv, steel: 90 * lv, energy: 20 * lv }),
      buildSec: lv => 4 + lv * 3,
      color: '#0284c7', roof: '#38bdf8',
    },
    barracks: {
      type: 'barracks', name: 'Kışla', icon: '🪖', size: 2, maxCount: 2,
      desc: 'Piyade birlikleri eğitir ve manga kapasitesini artırır.',
      cost: { gold: 140, steel: 110, energy: 30 },
      upCost: lv => ({ gold: 160 * lv, steel: 130 * lv, energy: 45 * lv }),
      buildSec: lv => 6 + lv * 3,
      color: '#4d7c0f', roof: '#365314',
    },
    tank_factory: {
      type: 'tank_factory', name: 'Tank Fabrikası', icon: '🛡️', size: 2, maxCount: 1,
      desc: 'Ön hat için ağır Ana Muharebe Tankları üretir.',
      cost: { gold: 220, steel: 200, energy: 60 },
      upCost: lv => ({ gold: 240 * lv, steel: 220 * lv, energy: 75 * lv }),
      buildSec: lv => 8 + lv * 4,
      color: '#3f6212', roof: '#1a2e05',
    },
    artillery: {
      type: 'artillery', name: 'Topçu Bataryası', icon: '🚀', size: 2, maxCount: 1,
      desc: 'Tanklara karşı etkili arka hat Topçu birimleri eğitir.',
      cost: { gold: 240, steel: 190, energy: 80 },
      upCost: lv => ({ gold: 250 * lv, steel: 210 * lv, energy: 90 * lv }),
      buildSec: lv => 8 + lv * 4,
      color: '#9a3412', roof: '#7c2d12',
    },
    air_cmd: {
      type: 'air_cmd', name: 'Hava & Füze Komutanlığı', icon: '📡', size: 2, maxCount: 1,
      desc: '3D Sniper görevlerinde Termal Drone ve Hava Saldırısını güçlendirir.',
      cost: { gold: 200, steel: 160, energy: 90 },
      upCost: lv => ({ gold: 220 * lv, steel: 180 * lv, energy: 100 * lv }),
      buildSec: lv => 7 + lv * 4,
      color: '#0f766e', roof: '#115e59',
    },
    turret: {
      type: 'turret', name: 'Savunma Tareti', icon: '🔫', size: 1, maxCount: 6,
      desc: 'Üs baskınlarında yaklaşan düşmanlara otomatik ateş eder.',
      cost: { gold: 90, steel: 110, energy: 35 },
      upCost: lv => ({ gold: 110 * lv, steel: 120 * lv, energy: 40 * lv }),
      buildSec: lv => 4 + lv * 2,
      color: '#b91c1c', roof: '#7f1d1d',
    },
    wall: {
      type: 'wall', name: 'Tahkimat Duvarı', icon: '🧱', size: 1, maxCount: 24,
      desc: 'Üs etrafını sarar, baskın yapan düşmanları yavaşlatır ve durdurur.',
      cost: { gold: 25, steel: 35, energy: 0 },
      upCost: lv => ({ gold: 40 * lv, steel: 55 * lv, energy: 0 }),
      buildSec: () => 2,
      color: '#52525b', roof: '#71717a',
    },
  };

  const UNIT_DEFS = {
    infantry:  { type: 'infantry',  name: 'Komando Piyade', icon: '🪖', power: 24, hp: 90,  counters: 'artillery', cost: { gold: 40, steel: 20, energy: 5 } },
    tank:      { type: 'tank',      name: 'Muharebe Tankı', icon: '🛡️', power: 36, hp: 190, counters: 'infantry',  cost: { gold: 75, steel: 65, energy: 15 } },
    artillery: { type: 'artillery', name: 'Roket Topçu',    icon: '🚀', power: 44, hp: 70,  counters: 'tank',      cost: { gold: 70, steel: 50, energy: 25 } },
  };

  const TECH_DEFS = [
    { key: 'rifleDmg',   name: '3D Tüfek Namlu & Balistik', desc: '3D Sniper atış hasarını artırır',      cost: lv => ({ gold: 110 * lv, steel: 70 * lv, energy: 40 * lv }) },
    { key: 'rifleZoom',  name: 'Gelişmiş Optik Dürbün',     desc: 'Daha yüksek 3D yakınlaştırma & netlik', cost: lv => ({ gold: 100 * lv, steel: 50 * lv, energy: 60 * lv }) },
    { key: 'rifleStab',  name: 'Susturucu & Dengeleyici',   desc: 'Dürbün sallantısını ve tepmeyi azaltır',cost: lv => ({ gold: 120 * lv, steel: 65 * lv, energy: 45 * lv }) },
    { key: 'squadPower', name: 'Birleşik Silah Doktrini',   desc: 'Tank, Piyade ve Topçu savaş gücü +%18', cost: lv => ({ gold: 140 * lv, steel: 110 * lv, energy: 70 * lv }) },
    { key: 'prodBoost',  name: 'Otomatik Lojistik Ağı',     desc: 'Tüm üs kaynak üretimi +%20 hızlanır',   cost: lv => ({ gold: 120 * lv, steel: 100 * lv, energy: 60 * lv }) },
  ];

  const DISTRICTS = [
    {
      id: 0, name: 'Bölge 1: Liman Kapısı', modeLabel: 'Gündüz • Çatı Nişancıları',
      desc: 'İşgal altındaki liman binalarındaki gözcüleri ve keskin nişancıları 3D operasyonda indir.',
      sky: 'day', enemyPower: 120, enemyComp: ['infantry', 'infantry', 'infantry', 'artillery', 'infantry'],
      sniperTargets: ['infantry', 'infantry', 'sniper', 'infantry', 'sniper', 'heavy'],
      rewards: { gold: 240, steel: 180, energy: 90 },
    },
    {
      id: 1, name: 'Bölge 2: Otoyol Konvoyu', modeLabel: 'Gün Batımı • Zırhlı Cipler',
      desc: 'Otoyoldan geçen 3D zırhlı devriye ciplerini ve köprü hattındaki düşmanları imha et.',
      sky: 'sunset', enemyPower: 220, enemyComp: ['tank', 'tank', 'infantry', 'infantry', 'artillery'],
      sniperTargets: ['infantry', 'jeep', 'sniper', 'heavy', 'jeep', 'sniper', 'infantry', 'heavy'],
      rewards: { gold: 380, steel: 290, energy: 140 },
    },
    {
      id: 2, name: 'Bölge 3: Gece Komuta Kulesi', modeLabel: 'Gece • Lazer Nişancılar & Dronelar',
      desc: 'Gece karanlığında 3D gözcü droneları ve lazer nişangahlı düşman keskin nişancılarını avla.',
      sky: 'night', enemyPower: 340, enemyComp: ['tank', 'infantry', 'artillery', 'artillery', 'infantry'],
      sniperTargets: ['sniper', 'drone', 'infantry', 'sniper', 'heavy', 'drone', 'jeep', 'sniper', 'heavy'],
      rewards: { gold: 520, steel: 400, energy: 210 },
    },
    {
      id: 3, name: 'Bölge 4: Helikopter Kuşatması', modeLabel: 'Fırtına • 3D Saldırı Helikopteri',
      desc: 'Şehir semalarındaki 3D saldırı helikopterini düşür ve ağır zırhlı birliği dağıt.',
      sky: 'dusk', enemyPower: 480, enemyComp: ['tank', 'tank', 'tank', 'artillery', 'artillery'],
      sniperTargets: ['chopper', 'heavy', 'sniper', 'jeep', 'drone', 'heavy', 'sniper', 'chopper', 'jeep', 'heavy'],
      rewards: { gold: 720, steel: 550, energy: 300 },
    },
    {
      id: 4, name: 'Bölge 5: Kızıl Karargâh', modeLabel: 'Final • Elit Kuşatma',
      desc: 'Düşman ana karargâhına nihai taarruz! Tüm elit birimleri ve hava desteğini yok et.',
      sky: 'night', enemyPower: 680, enemyComp: ['tank', 'tank', 'tank', 'artillery', 'artillery'],
      sniperTargets: ['chopper', 'sniper', 'heavy', 'jeep', 'drone', 'sniper', 'heavy', 'chopper', 'jeep', 'heavy', 'sniper', 'drone'],
      rewards: { gold: 1100, steel: 850, energy: 480 },
    },
  ];

  function createDefaultState() {
    return {
      gold: 380,
      steel: 320,
      energy: 150,
      speedups: 5,
      liberated: [],
      buildings: [
        { id: 'b_hub',   type: 'hub',          gx: 5, gy: 5, level: 1, upgradingUntil: 0, stored: 0 },
        { id: 'b_steel', type: 'steel_plant',  gx: 2, gy: 4, level: 1, upgradingUntil: 0, stored: 35 },
        { id: 'b_depot', type: 'depot',        gx: 8, gy: 4, level: 1, upgradingUntil: 0, stored: 45 },
        { id: 'b_pow',   type: 'power',        gx: 5, gy: 8, level: 1, upgradingUntil: 0, stored: 20 },
        { id: 'b_bar',   type: 'barracks',     gx: 2, gy: 7, level: 1, upgradingUntil: 0, stored: 0 },
        { id: 'b_air',   type: 'air_cmd',      gx: 8, gy: 7, level: 1, upgradingUntil: 0, stored: 0 },
        { id: 'b_t1',    type: 'turret',       gx: 4, gy: 3, level: 1, upgradingUntil: 0, stored: 0 },
        { id: 'b_t2',    type: 'turret',       gx: 7, gy: 3, level: 1, upgradingUntil: 0, stored: 0 },
        { id: 'b_w1',    type: 'wall',         gx: 5, gy: 3, level: 1, upgradingUntil: 0, stored: 0 },
        { id: 'b_w2',    type: 'wall',         gx: 6, gy: 3, level: 1, upgradingUntil: 0, stored: 0 },
      ],
      troops: { infantry: 6, tank: 2, artillery: 1 },
      // 2 Front Row (0,1) + 3 Back Row (2,3,4)
      squad: ['tank', 'tank', 'infantry', 'infantry', 'artillery'],
      tech: { rifleDmg: 1, rifleZoom: 1, rifleStab: 1, squadPower: 1, prodBoost: 1 },
    };
  }

  let state = (() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultState();
      const p = JSON.parse(raw);
      return { ...createDefaultState(), ...p, tech: { ...createDefaultState().tech, ...(p.tech || {}) }, troops: { ...createDefaultState().troops, ...(p.troops || {}) } };
    } catch {
      return createDefaultState();
    }
  })();

  const listeners = new Set();
  function emit() { listeners.forEach(fn => fn(state)); }
  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
    emit();
  }

  function getHubLevel() {
    const h = state.buildings.find(b => b.type === 'hub');
    return h ? h.level : 1;
  }

  function getBuildingLevel(type) {
    return state.buildings.filter(b => b.type === type).reduce((m, b) => Math.max(m, b.level), 0);
  }

  function canAfford(cost) {
    return state.gold >= (cost.gold || 0) && state.steel >= (cost.steel || 0) && state.energy >= (cost.energy || 0);
  }

  function spend(cost) {
    if (!canAfford(cost)) return false;
    state.gold -= (cost.gold || 0);
    state.steel -= (cost.steel || 0);
    state.energy -= (cost.energy || 0);
    save();
    return true;
  }

  function isTileOccupied(gx, gy, size = 1, ignoreId = null) {
    if (gx < 0 || gy < 0 || gx + size > GRID_SIZE || gy + size > GRID_SIZE) return true;
    for (const b of state.buildings) {
      if (b.id === ignoreId) continue;
      const def = BUILDING_DEFS[b.type];
      const bs = def ? def.size : 1;
      const overlap = !(gx + size <= b.gx || gx >= b.gx + bs || gy + size <= b.gy || gy >= b.gy + bs);
      if (overlap) return true;
    }
    return false;
  }

  function tickEconomy(dt) {
    const now = Date.now();
    const mult = 1 + (state.tech.prodBoost - 1) * 0.2;
    let changed = false;
    for (const b of state.buildings) {
      if (b.upgradingUntil && now >= b.upgradingUntil) {
        b.upgradingUntil = 0;
        b.level++;
        changed = true;
      }
      const def = BUILDING_DEFS[b.type];
      if (def && def.produces && !b.upgradingUntil) {
        const cap = def.cap(b.level);
        const inc = (def.rate(b.level) / 60) * dt * mult * 3.2; // crisp responsive rate
        if (b.stored < cap) {
          b.stored = Math.min(cap, b.stored + inc);
        }
      }
    }
    if (changed) save();
  }

  return {
    GRID_SIZE,
    BUILDING_DEFS,
    UNIT_DEFS,
    TECH_DEFS,
    DISTRICTS,
    get: () => state,
    save,
    subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    reset: () => { state = createDefaultState(); save(); },
    getHubLevel,
    getBuildingLevel,
    canAfford,
    spend,
    isTileOccupied,
    tickEconomy,
  };
})();
