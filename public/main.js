// WARLINE: SNIPER SQUAD — Main Controller (2.5D Base + 3D Sniper + 5-Slot Squad + Tech)

(() => {
  const WS = window.WarState;
  const { BUILDING_DEFS, UNIT_DEFS, TECH_DEFS, DISTRICTS } = WS;

  let activeTab = 'base';
  let in3D = false;

  // Toast helper
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }
  window.addEventListener('warline:toast', (e) => showToast(e.detail));

  // Tab switching
  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll('#navTabs .tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${tab}`));
    window.Base25D.setActive(tab === 'base' && !in3D);
    if (tab === 'base') window.Base25D.resize();
    renderAll();
  }

  document.querySelectorAll('#navTabs .tab').forEach(btn => {
    btn.onclick = () => { window.WarAudio.click(); switchTab(btn.dataset.tab); };
  });

  function renderTopResources() {
    const st = WS.get();
    document.getElementById('rGold').textContent = Math.floor(st.gold);
    document.getElementById('rSteel').textContent = Math.floor(st.steel);
    document.getElementById('rEnergy').textContent = Math.floor(st.energy);
    document.getElementById('rSpeed').textContent = st.speedups;
  }

  // 1. 2.5D BASE BUILD DOCK & INSPECTOR
  function renderBuildDock() {
    const st = WS.get();
    const dock = document.getElementById('buildDock');
    dock.innerHTML = Object.values(BUILDING_DEFS)
      .filter(d => d.type !== 'hub')
      .map(d => {
        const count = st.buildings.filter(b => b.type === d.type).length;
        const maxReached = count >= d.maxCount;
        const can = !maxReached && WS.canAfford(d.cost);
        return `
          <button class="dock-btn" data-build="${d.type}" ${!can ? 'disabled' : ''}>
            <strong>${d.icon} ${d.name} (${count}/${d.maxCount})</strong>
            <small>🪙${d.cost.gold} ⚙️${d.cost.steel} ⚡${d.cost.energy}</small>
          </button>
        `;
      }).join('');

    dock.querySelectorAll('[data-build]').forEach(btn => {
      btn.onclick = () => {
        const t = btn.dataset.build;
        window.WarAudio.click();
        window.Base25D.setBuildMode(t);
        const lbl = document.getElementById('baseModeLabel');
        lbl.textContent = `YERLEŞTİR: ${BUILDING_DEFS[t].name} (Haritada boş kareye tıkla)`;
        lbl.classList.remove('hidden');
      };
    });
  }

  function renderBuildingInspector(id) {
    const box = document.getElementById('bInspector');
    const st = WS.get();
    const b = id ? st.buildings.find(x => x.id === id) : null;
    if (!b) {
      box.classList.add('hidden');
      return;
    }
    const def = BUILDING_DEFS[b.type];
    const now = Date.now();
    const isUpgrading = b.upgradingUntil && b.upgradingUntil > now;
    const hubLv = WS.getHubLevel();
    const maxLv = b.type === 'hub' ? 5 : Math.min(5, hubLv);
    const upCost = def.upCost(b.level);

    box.classList.remove('hidden');
    document.getElementById('biTitle').textContent = `${def.icon} ${def.name}`;
    document.getElementById('biSub').textContent = `Seviye ${b.level} / 5` + (def.produces ? ` • Depo: ${Math.floor(b.stored)}/${def.cap(b.level)}` : '');
    document.getElementById('biDesc').textContent = def.desc;

    const actions = document.getElementById('biActions');
    let html = '';
    if (isUpgrading) {
      const rem = Math.ceil((b.upgradingUntil - now) / 1000);
      html += `<button class="btn btn-amber" id="biSpeedup" ${st.speedups <= 0 ? 'disabled' : ''}>⏩ Hızlandır (${rem}sn kaldı • ${st.speedups} hak)</button>`;
    } else if (b.level < maxLv) {
      const can = WS.canAfford(upCost);
      html += `<button class="btn btn-green" id="biUpgrade" ${!can ? 'disabled' : ''}>⬆️ Yükselt Lv.${b.level + 1} (🪙${upCost.gold} ⚙️${upCost.steel} ⚡${upCost.energy})</button>`;
    } else if (b.level >= 5) {
      html += `<button class="btn" disabled>✅ Maksimum Seviye</button>`;
    } else {
      html += `<button class="btn" disabled>🔒 Önce Komuta Merkezini Lv.${hubLv + 1} yap</button>`;
    }

    if (def.produces && b.stored >= 5) {
      html += `<button class="btn btn-cyan" id="biCollect">📥 Kaynak Topla (+${Math.floor(b.stored)})</button>`;
    }
    html += `<button class="btn" id="biMove">✋ Binayı Taşı (Grid)</button>`;
    actions.innerHTML = html;

    const upBtn = document.getElementById('biUpgrade');
    if (upBtn) {
      upBtn.onclick = () => {
        if (WS.spend(upCost)) {
          b.upgradingUntil = Date.now() + def.buildSec(b.level) * 1000;
          window.WarAudio.click();
          WS.save();
          showToast(`🔨 ${def.name} Lv.${b.level + 1} inşaatı başladı!`);
          renderBuildingInspector(b.id);
        }
      };
    }
    const spBtn = document.getElementById('biSpeedup');
    if (spBtn) {
      spBtn.onclick = () => {
        if (st.speedups > 0) {
          st.speedups--;
          b.upgradingUntil = 0;
          b.level++;
          window.WarAudio.headshot();
          WS.save();
          showToast(`⚡ ${def.name} anında Lv.${b.level} oldu!`);
          renderBuildingInspector(b.id);
        }
      };
    }
    const colBtn = document.getElementById('biCollect');
    if (colBtn) {
      colBtn.onclick = () => {
        const amt = Math.floor(b.stored);
        st[def.produces] += amt;
        b.stored -= amt;
        window.WarAudio.headshot();
        WS.save();
        renderBuildingInspector(b.id);
      };
    }
    document.getElementById('biMove').onclick = () => {
      window.Base25D.startMove(b.id);
      const lbl = document.getElementById('baseModeLabel');
      lbl.textContent = `TAŞI: ${def.name} için haritada yeni kareye tıkla`;
      lbl.classList.remove('hidden');
      box.classList.add('hidden');
    };
  }

  window.addEventListener('warline:baseSelect', (e) => {
    document.getElementById('baseModeLabel').classList.add('hidden');
    renderBuildingInspector(e.detail);
  });
  document.getElementById('biClose').onclick = () => document.getElementById('bInspector').classList.add('hidden');

  // 2. CAMPAIGN VIEW (3D Sniper + 5-Slot Squad Assault)
  function renderCampaign() {
    const st = WS.get();
    document.getElementById('campProgress').textContent = `${st.liberated.length} / ${DISTRICTS.length} Bölge Kurtarıldı`;
    const list = document.getElementById('districtList');
    list.innerHTML = DISTRICTS.map((d, idx) => {
      const lib = st.liberated.includes(d.id);
      const unlocked = idx === 0 || st.liberated.includes(idx - 1) || lib;
      return `
        <div class="dist-card ${lib ? 'liberated' : ''} ${!unlocked ? 'locked' : ''}">
          <div>
            <div class="dist-title">${d.name} <span class="dist-mode">• ${d.modeLabel}</span></div>
            <div class="dist-desc">${d.desc}</div>
            <div class="dist-meta">
              <span>🎯 ${d.sniperTargets.length} 3D Hedef</span>
              <span>⚔️ Garnizon Gücü: ${d.enemyPower}</span>
              <span>🪙 +${d.rewards.gold} ⚙️ +${d.rewards.steel} ⚡ +${d.rewards.energy}</span>
            </div>
          </div>
          <div class="dist-btns">
            <button class="btn btn-amber" data-sniper="${d.id}" ${!unlocked ? 'disabled' : ''}>🎯 3D Sniper Gir</button>
            <button class="btn btn-cyan" data-squad="${d.id}" ${!unlocked ? 'disabled' : ''}>🪖 Manga Taarruzu</button>
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('[data-sniper]').forEach(btn => {
      btn.onclick = () => launch3DSniper(Number(btn.dataset.sniper));
    });
    list.querySelectorAll('[data-squad]').forEach(btn => {
      btn.onclick = () => runSquadAssault(Number(btn.dataset.squad));
    });
  }

  // 3. SQUAD (2 FRONT + 3 BACK) & TRAINING
  function computeSquadPower(enemyComp = null) {
    const st = WS.get();
    const techMult = 1 + (st.tech.squadPower - 1) * 0.18;
    const counts = { infantry: 0, tank: 0, artillery: 0 };
    let total = 0;

    st.squad.forEach((uType, idx) => {
      counts[uType] = (counts[uType] || 0) + 1;
      const def = UNIT_DEFS[uType];
      let p = def.power * techMult;
      // Front-row Tank bonus & Back-row Artillery bonus
      if (idx < 2 && uType === 'tank') p *= 1.2;
      if (idx >= 2 && uType === 'artillery') p *= 1.15;
      // Counter bonus against enemy comp
      if (enemyComp) {
        const countered = enemyComp.filter(e => def.counters === e).length;
        p *= (1 + countered * 0.08);
      }
      total += p;
    });

    const sameTypeSynergy = Object.values(counts).some(c => c === 5);
    if (sameTypeSynergy) total *= 1.2;
    return { total: Math.round(total), sameTypeSynergy };
  }

  function renderSquad() {
    const st = WS.get();
    const cycle = ['tank', 'infantry', 'artillery'];

    const makeSlot = (idx) => {
      const u = UNIT_DEFS[st.squad[idx]];
      return `
        <div class="slot-card" data-slot="${idx}" title="Tıkla ve birlik türünü değiştir">
          <div class="slot-icon">${u.icon}</div>
          <div class="slot-name">${u.name}</div>
          <div class="slot-hint">Güç: ${u.power} • Değiştir ↻</div>
        </div>
      `;
    };

    document.getElementById('frontSlots').innerHTML = [0, 1].map(makeSlot).join('');
    document.getElementById('backSlots').innerHTML = [2, 3, 4].map(makeSlot).join('');

    document.querySelectorAll('[data-slot]').forEach(el => {
      el.onclick = () => {
        const i = Number(el.dataset.slot);
        const cur = cycle.indexOf(st.squad[i]);
        st.squad[i] = cycle[(cur + 1) % cycle.length];
        window.WarAudio.click();
        WS.save();
        renderSquad();
      };
    });

    const { total, sameTypeSynergy } = computeSquadPower();
    document.getElementById('squadSummary').innerHTML = `
      <span>Toplam Manga Gücü: <strong style="color:#fbbf24">${total}</strong></span>
      <span>${sameTypeSynergy ? '<strong style="color:#84cc16">✨ +%20 Aynı Tür Sinerjisi Aktif!</strong>' : '5 aynı tür = +%20 Sinerji'}</span>
    `;

    // Training list
    const trainEl = document.getElementById('trainList');
    const reqBuilding = { infantry: 'barracks', tank: 'tank_factory', artillery: 'artillery' };
    trainEl.innerHTML = Object.values(UNIT_DEFS).map(u => {
      const hasB = WS.getBuildingLevel(reqBuilding[u.type]) > 0;
      const can = hasB && WS.canAfford(u.cost);
      return `
        <div class="train-row">
          <div>
            <strong>${u.icon} ${u.name} (Mevcut: ${st.troops[u.type] || 0})</strong>
            <div style="font-size:11px;color:#8b9cb5">Güç: ${u.power} • Can: ${u.hp} • Üstün: ${UNIT_DEFS[u.counters].name}</div>
          </div>
          <button class="btn btn-green" data-train="${u.type}" ${!can ? 'disabled' : ''}>
            ${hasB ? `+1 Eğit (🪙${u.cost.gold} ⚙️${u.cost.steel})` : `🔒 ${BUILDING_DEFS[reqBuilding[u.type]].name} kur`}
          </button>
        </div>
      `;
    }).join('');

    trainEl.querySelectorAll('[data-train]').forEach(btn => {
      btn.onclick = () => {
        const u = UNIT_DEFS[btn.dataset.train];
        if (WS.spend(u.cost)) {
          st.troops[u.type] = (st.troops[u.type] || 0) + 1;
          window.WarAudio.reload();
          WS.save();
          showToast(`🪖 +1 ${u.name} üsse katıldı!`);
          renderSquad();
        }
      };
    });
  }

  // 4. TECH LAB
  function renderTech() {
    const st = WS.get();
    const grid = document.getElementById('techGrid');
    grid.innerHTML = TECH_DEFS.map(t => {
      const lv = st.tech[t.key] || 1;
      const cost = t.cost(lv);
      const can = lv < 5 && WS.canAfford(cost);
      return `
        <div class="tech-card">
          <div>
            <strong style="font-size:13.5px">${t.name} <span style="color:#38bdf8">Sv.${lv}/5</span></strong>
            <div style="font-size:11.5px;color:#8b9cb5;margin-top:3px">${t.desc}</div>
          </div>
          <button class="btn btn-cyan" data-tech="${t.key}" ${!can ? 'disabled' : ''}>
            ${lv >= 5 ? 'MAX' : `🪙${cost.gold} ⚙️${cost.steel} ⚡${cost.energy}`}
          </button>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-tech]').forEach(btn => {
      btn.onclick = () => {
        const t = TECH_DEFS.find(x => x.key === btn.dataset.tech);
        const lv = st.tech[t.key] || 1;
        if (WS.spend(t.cost(lv))) {
          st.tech[t.key] = lv + 1;
          window.WarAudio.headshot();
          WS.save();
          showToast(`🔬 ${t.name} Sv.${lv + 1} tamamlandı!`);
          renderTech();
        }
      };
    });
  }

  // 5. LAUNCH 3D SNIPER MISSION
  function launch3DSniper(districtId) {
    const d = DISTRICTS[districtId];
    in3D = true;
    window.Base25D.setActive(false);
    document.getElementById('mainTopbar').classList.add('hidden');
    document.getElementById('combat3dScreen').classList.remove('hidden');

    window.Sniper3D.init(document.getElementById('combat3dScreen'), document.getElementById('overlay3d'));
    window.Sniper3D.start(d, (res) => {
      in3D = false;
      document.getElementById('combat3dScreen').classList.add('hidden');
      document.getElementById('mainTopbar').classList.remove('hidden');

      const st = WS.get();
      let g = res.victory ? d.rewards.gold + res.headshots * 30 : res.kills * 20;
      let s = res.victory ? d.rewards.steel : res.kills * 15;
      let e = res.victory ? d.rewards.energy : res.kills * 8;
      st.gold += g; st.steel += s; st.energy += e;
      if (res.victory) {
        st.speedups++;
        if (!st.liberated.includes(d.id)) st.liberated.push(d.id);
      }
      WS.save();

      showResultModal(
        res.victory ? '🏆 3D OPERASYON BAŞARILI!' : '⚠️ GERİ ÇEKİLDİN',
        res.victory ? `${d.name} kurtarıldı! (+1 ⏩ Hızlandırıcı kazandın)` : 'Tüfeğini Araştırma sekmesinden güçlendirip tekrar dene.',
        [
          { k: '3D İMHA', v: `${res.kills}/${res.total}` },
          { k: 'HEADSHOT', v: res.headshots },
          { k: 'İSABET', v: `%${res.accuracy}` },
        ],
        `🪙 +${g} Altın &nbsp;•&nbsp; ⚙️ +${s} Çelik &nbsp;•&nbsp; ⚡ +${e} Enerji`
      );
    });
  }

  // 6. 5-SLOT SQUAD ASSAULT BATTLE
  function runSquadAssault(districtId) {
    const d = DISTRICTS[districtId];
    const st = WS.get();
    const { total, sameTypeSynergy } = computeSquadPower(d.enemyComp);
    const troopBonus = (st.troops.infantry * 3) + (st.troops.tank * 10) + (st.troops.artillery * 9);
    const finalPower = total + troopBonus;
    const victory = finalPower >= d.enemyPower;
    window.WarAudio.airstrike();

    let g = victory ? d.rewards.gold : 45;
    let s = victory ? d.rewards.steel : 35;
    let e = victory ? d.rewards.energy : 20;
    st.gold += g; st.steel += s; st.energy += e;
    if (victory && !st.liberated.includes(d.id)) st.liberated.push(d.id);
    WS.save();

    showResultModal(
      victory ? '⚔️ MANGA TAARRUZU ZAFERİ!' : '🛡️ DÜŞMAN HATTI DAYANDI',
      victory
        ? `${d.name} 5'li mangan tarafından ele geçirildi!`
        : `Manga gücün (${finalPower}) düşman garnizonunu (${d.enemyPower}) aşamadı. Daha fazla Tank/Topçu eğit veya 3D Sniper ile gir!`,
      [
        { k: 'SENİN GÜCÜN', v: finalPower },
        { k: 'DÜŞMAN GÜCÜ', v: d.enemyPower },
        { k: 'SİNERJİ', v: sameTypeSynergy ? '+%20' : 'Karma' },
      ],
      `🪙 +${g} Altın &nbsp;•&nbsp; ⚙️ +${s} Çelik &nbsp;•&nbsp; ⚡ +${e} Enerji`
    );
  }

  function showResultModal(title, sub, stats, lootHtml) {
    document.getElementById('resTitle').textContent = title;
    document.getElementById('resSub').textContent = sub;
    document.getElementById('resStats').innerHTML = stats.map(x => `<div class="stat-b"><span>${x.k}</span><strong>${x.v}</strong></div>`).join('');
    document.getElementById('resLoot').innerHTML = lootHtml;
    document.getElementById('resultModal').classList.remove('hidden');
  }

  document.getElementById('btnModalOk').onclick = () => {
    document.getElementById('resultModal').classList.add('hidden');
    window.Base25D.setActive(activeTab === 'base');
    renderAll();
  };

  // 3D HUD buttons
  document.getElementById('btnAbort3d').onclick = () => {
    window.Sniper3D.stop();
    in3D = false;
    document.getElementById('combat3dScreen').classList.add('hidden');
    document.getElementById('mainTopbar').classList.remove('hidden');
    window.Base25D.setActive(activeTab === 'base');
    renderAll();
  };
  document.getElementById('skillDrone3d').onclick = () => window.Sniper3D.triggerDrone();
  document.getElementById('skillAir3d').onclick = () => window.Sniper3D.triggerAirstrike();
  document.getElementById('skillArmor3d').onclick = () => window.Sniper3D.triggerArmor();

  // Topbar actions
  document.getElementById('btnRaid').onclick = () => {
    if (activeTab !== 'base') switchTab('base');
    window.Base25D.startRaid();
  };
  const sBtn = document.getElementById('btnSound');
  sBtn.onclick = () => {
    const n = !window.WarAudio.isEnabled();
    window.WarAudio.setEnabled(n);
    sBtn.textContent = n ? '🔊' : '🔇';
  };
  document.getElementById('btnReset').onclick = () => {
    if (confirm('Tüm 2.5D üs ve ilerleme sıfırlansın mı?')) {
      WS.reset();
      renderAll();
      showToast('Oyun sıfırlandı.');
    }
  };

  function renderAll() {
    renderTopResources();
    renderBuildDock();
    renderCampaign();
    renderSquad();
    renderTech();
    if (activeTab === 'base') renderBuildingInspector(window.Base25D.getSelectedId());
  }

  // Init 2.5D Base & Main Loop
  window.Base25D.init(document.getElementById('baseCanvas'));
  window.Base25D.resize();
  WS.subscribe(renderTopResources);
  renderAll();

  window.addEventListener('resize', () => {
    window.Base25D.resize();
    window.Sniper3D.resize();
  });

  let lastTs = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    const t = now / 1000;

    WS.tickEconomy(dt);
    if (in3D) {
      window.Sniper3D.update(dt, t);
    } else if (activeTab === 'base') {
      window.Base25D.update(dt);
      window.Base25D.render(t);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
